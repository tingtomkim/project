import { CanvasTexture, Group, Mesh, MeshStandardMaterial, SRGBColorSpace, Sprite, SpriteMaterial, type BufferGeometry, type Scene } from 'three';
import type { AssetManager } from '../assets/AssetManager';
import { GeoBuilder } from '../assets/GeoBuilder';
import { CONFIG } from '../config/GameConfig';
import { DinoActor } from '../characters/DinoActor';
import { speciesById, type SpeciesDef, type SpeciesId } from '../characters/SpeciesData';

export type CageState = 'wait' | 'open' | 'free';

export class Cage {
  readonly group = new Group();
  x = 0;
  state: CageState = 'wait';
  t = 0;
  /** 부대에 넘겨준 뒤에는 null */
  baby: DinoActor | null;
  constructor(readonly def: SpeciesDef, baby: DinoActor, readonly parts: { roof: Mesh; front: Mesh; back: Mesh; base: Mesh; help: Sprite }) {
    this.baby = baby;
    this.group.add(parts.base, parts.back, parts.front, parts.roof, parts.help, baby.root);
  }
}

/** 나무 우리에 갇힌 아기 공룡. 플레이어가 닿으면 우리가 부서지며 구출된다 */
export class RescueSystem {
  readonly cages: Cage[] = [];
  private geos: Record<'roof' | 'front' | 'back' | 'base', BufferGeometry>;
  private mat = new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8 });
  private helpTex: CanvasTexture;
  private helpMat: SpriteMaterial;

  constructor(private readonly scene: Scene, private readonly assets: AssetManager) {
    const bars = (front: boolean) => {
      const b = new GeoBuilder();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI + (front ? 0 : Math.PI) + Math.PI / 12;
        b.add('cyl', '#8d6238', [Math.cos(a) * 1.0, 0.1, Math.sin(a) * 0.9], [0.06, 1.65, 0.06], [0, 0, 0], 0.2);
      }
      b.add('torus', '#6d4a2c', [0, 1.0, 0], [1.0, 0.9, 0.5], [Math.PI / 2, 0, 0]);
      if (front) b.add('box', '#ffc928', [0, 0.85, 0.95], [0.3, 0.3, 0.12]);
      return b.build();
    };
    this.geos = {
      base: new GeoBuilder().add('cyl', '#6d4a2c', [0, 0, 0], [1.1, 0.14, 1.0], [0, 0, 0], 0.15).build(),
      roof: new GeoBuilder().add('cone', '#a1673a', [0, 1.7, 0], [1.25, 0.75, 1.15], [0, Math.PI / 8, 0], 0.2).add('sphere', '#ffc928', [0, 2.5, 0], 0.13).build(),
      front: bars(true),
      back: bars(false),
    };
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 96;
    const c = cv.getContext('2d')!;
    c.fillStyle = '#ffffff'; c.strokeStyle = '#e53935'; c.lineWidth = 6;
    c.beginPath(); c.roundRect(6, 6, 244, 70, 30); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(110, 74); c.lineTo(128, 94); c.lineTo(146, 74); c.fill();
    c.fillStyle = '#e53935'; c.font = 'bold 40px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('도와줘!', 128, 43);
    this.helpTex = new CanvasTexture(cv);
    this.helpTex.colorSpace = SRGBColorSpace;
    this.helpMat = new SpriteMaterial({ map: this.helpTex, depthWrite: false, transparent: true });
  }

  spawn(id: SpeciesId, x: number): Cage {
    const def = speciesById(id);
    const baby = new DinoActor(def, this.assets, { scale: CONFIG.squad.babyScale });
    baby.root.traverse(o => { o.castShadow = true; });
    baby.play('Idle', 0);
    const mk = (g: BufferGeometry) => { const m = new Mesh(g, this.mat); m.castShadow = true; return m; };
    const help = new Sprite(this.helpMat);
    help.scale.set(1.9, 0.72, 1);
    help.position.set(0, 3.2, 0);
    const cage = new Cage(def, baby, { roof: mk(this.geos.roof), front: mk(this.geos.front), back: mk(this.geos.back), base: mk(this.geos.base), help });
    cage.x = x;
    cage.group.position.set(x, 0, 0);
    this.scene.add(cage.group);
    this.cages.push(cage);
    return cage;
  }

  /** onRescue: 우리가 열리는 순간, onRelease: 아기를 부대로 넘길 순간 */
  update(dt: number, scroll: number, playerX: number, onRescue: (c: Cage) => void, onHandOver: (c: Cage) => void): void {
    for (let i = this.cages.length - 1; i >= 0; i--) {
      const c = this.cages[i];
      c.x -= scroll;
      c.t += dt;
      c.group.position.x = c.x;
      const p = c.parts;
      if (c.state === 'wait') {
        p.help.position.y = 3.1 + Math.sin(c.t * 5) * 0.12;
        if (c.baby) c.baby.root.position.y = Math.abs(Math.sin(c.t * 6)) * 0.15;
        if (c.x - playerX < 1.6) { c.state = 'open'; c.t = 0; onRescue(c); }
      } else {
        const t = c.t;
        p.help.visible = false;
        p.roof.position.set(-t * 2, t * 6 - t * t * 9, 0);
        p.roof.rotation.z = t * 5;
        p.front.position.z = t * 3; p.front.rotation.x = Math.min(1.5, t * 4); p.front.position.y = -Math.min(0.5, t);
        p.back.position.z = -t * 2; p.back.rotation.x = -Math.min(1.5, t * 4);
        const s = Math.max(0.001, 1 - Math.max(0, t - 0.5) * 1.5);
        p.roof.scale.setScalar(s); p.front.scale.setScalar(s); p.back.scale.setScalar(s); p.base.scale.setScalar(s);
        if (c.baby) {
          // 신나서 빙글 점프
          c.baby.root.position.y = Math.max(0, Math.sin(Math.min(1, t / 0.7) * Math.PI) * 1.6);
          c.baby.root.rotation.y = Math.min(1, t / 0.7) * Math.PI * 2;
          if (c.state === 'open' && t >= 0.7) { c.baby.root.rotation.y = 0; c.baby.root.position.y = 0; onHandOver(c); }
        }
        if (c.state === 'free' && c.baby) c.baby.root.position.y = Math.abs(Math.sin(t * 7)) * 0.5;
      }
      c.baby?.update(dt);
      if (c.x < CONFIG.world.despawnBehind) this.remove(i);
    }
  }

  /** 아기를 우리에서 꺼내 부대(씬)로 옮긴다 */
  takeBaby(c: Cage): DinoActor | null {
    const b = c.baby;
    c.baby = null;
    if (b) { b.root.removeFromParent(); b.root.position.set(0, 0, 0); b.root.rotation.set(0, 0, 0); }
    return b;
  }

  private remove(i: number): void {
    const c = this.cages[i];
    c.baby?.dispose();
    c.group.removeFromParent();
    this.cages.splice(i, 1);
  }

  clear(): void { for (let i = this.cages.length - 1; i >= 0; i--) this.remove(i); }

  dispose(): void {
    this.clear();
    for (const g of Object.values(this.geos)) g.dispose();
    this.mat.dispose(); this.helpTex.dispose(); this.helpMat.dispose();
  }
}
