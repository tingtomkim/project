import { AnimationAction, AnimationMixer, Group, LoopOnce, LoopRepeat, Mesh, MeshStandardMaterial, Object3D, type AnimationClip, type Material } from 'three';
import type { AssetManager } from '../assets/AssetManager';
import { BASE_CLIPS, matchClipName, type ClipName } from './DinoAnimations';
import { dinoMaterial, getDinoTemplate } from './ProceduralDino';
import type { SpeciesDef } from './SpeciesData';

export interface ActorOptions {
  scale?: number;
  /** 피격 번쩍임을 개별로 주려면 재질을 복제한다 (플레이어·적) */
  uniqueMaterial?: boolean;
}

/**
 * 공룡 하나의 3D 모델 + AnimationMixer.
 * 기본 동작(Idle/Run/Jump/Fall/Land)은 서로 교차 페이드, Attack/Hit 는 그 위에 덧씌운다.
 * GLB 모델이든 직접 만든 모델이든 같은 방식으로 다룬다.
 */
export class DinoActor {
  readonly root = new Group();
  readonly model: Object3D;
  readonly mixer: AnimationMixer;
  readonly height: number;
  readonly procedural: boolean;
  private actions = new Map<ClipName, AnimationAction>();
  private current: ClipName | null = null;
  private ownMaterials: MeshStandardMaterial[] = [];
  private flashT = 0;

  constructor(readonly def: SpeciesDef, assets: AssetManager, opts: ActorOptions = {}) {
    const glb = def.modelId ? assets.instantiateModel(def.modelId) : null;
    let clips: AnimationClip[];
    if (glb) {
      this.model = glb.object;
      clips = glb.clips;
      this.height = 3;
      this.procedural = false;
    } else {
      const t = getDinoTemplate(def);
      this.model = t.root.clone();
      clips = t.clips;
      this.height = t.height;
      this.procedural = true;
    }
    if (opts.uniqueMaterial) this.makeMaterialsUnique();
    this.root.add(this.model);
    const s = opts.scale ?? 1;
    this.root.scale.setScalar(s);
    this.height *= s;
    this.root.name = `actor_${def.id}`;

    this.mixer = new AnimationMixer(this.model);
    for (const clip of clips) {
      const name = this.procedural ? (clip.name as ClipName) : matchClipName(clip.name);
      if (!name || this.actions.has(name)) continue;
      const action = this.mixer.clipAction(clip);
      if (BASE_CLIPS.includes(name)) {
        action.setLoop(name === 'Land' ? LoopOnce : LoopRepeat, Infinity);
        action.clampWhenFinished = name === 'Land';
      } else {
        action.setLoop(LoopOnce, 1);
        action.clampWhenFinished = false;
      }
      this.actions.set(name, action);
    }
  }

  private makeMaterialsUnique(): void {
    const map = new Map<Material, MeshStandardMaterial>();
    this.model.traverse(o => {
      const mesh = o as Mesh;
      if (!mesh.isMesh || Array.isArray(mesh.material)) return;
      const src = mesh.material;
      let m = map.get(src);
      if (!m) {
        m = (src as MeshStandardMaterial).isMeshStandardMaterial ? (src as MeshStandardMaterial).clone() : dinoMaterial().clone();
        map.set(src, m);
        this.ownMaterials.push(m);
      }
      mesh.material = m;
    });
  }

  has(name: ClipName): boolean { return this.actions.has(name); }
  get state(): ClipName | null { return this.current; }

  /** 기본 동작 전환 (같은 동작이면 무시) */
  play(name: ClipName, fade = 0.15): void {
    if (this.current === name) return;
    const next = this.actions.get(name);
    if (!next) return;
    const prev = this.current ? this.actions.get(this.current) : undefined;
    next.reset().setEffectiveWeight(1).fadeIn(fade).play();
    if (prev && prev !== next) prev.fadeOut(fade);
    this.current = name;
  }

  /** 덧씌우는 1회 동작 (Attack/Hit) */
  trigger(name: ClipName): void {
    const a = this.actions.get(name);
    if (!a) return;
    a.reset().setEffectiveWeight(1).fadeIn(0.04).play();
  }

  setSpeed(timeScale: number): void {
    const a = this.current ? this.actions.get(this.current) : undefined;
    if (a) a.timeScale = timeScale;
  }

  flash(amount = 1): void { this.flashT = Math.max(this.flashT, amount); }

  update(dt: number): void {
    this.mixer.update(dt);
    if (this.ownMaterials.length) {
      if (this.flashT > 0) this.flashT = Math.max(0, this.flashT - dt * 5);
      const k = this.flashT;
      for (const m of this.ownMaterials) m.emissive.setRGB(k * 0.9, k * 0.25, k * 0.2);
    }
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.model);
    this.root.removeFromParent();
    for (const m of this.ownMaterials) m.dispose();
    this.ownMaterials.length = 0;
    this.actions.clear();
  }
}
