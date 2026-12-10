import { Group, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import type { AssetManager } from '../assets/AssetManager';
import { DinoActor } from '../characters/DinoActor';
import { speciesById } from '../characters/SpeciesData';

export type EnemyState = 'walk' | 'attack' | 'dead';

/** 체력바용 공유 자원 */
export class HpBarKit {
  readonly geo = new PlaneGeometry(1, 0.14);
  readonly bg = new MeshBasicMaterial({ color: '#2b1b2e', transparent: true, opacity: 0.75, depthWrite: false });
  readonly fill = new MeshBasicMaterial({ color: '#ff4d5e', depthWrite: false });
  dispose(): void { this.geo.dispose(); this.bg.dispose(); this.fill.dispose(); }
}

/** 적 공룡 (악당 랩터). EnemyManager 의 풀에서 재사용된다 */
export class EnemyDino {
  readonly actor: DinoActor;
  readonly bar = new Group();
  private readonly fill: Mesh;
  x = 0;
  z = 0;
  hp = 1;
  maxHp = 1;
  state: EnemyState = 'walk';
  attackCd = 0;
  windup = -1;
  knockV = 0;
  deadT = 0;
  attackers = 0;
  barShowT = 0;

  constructor(assets: AssetManager, kit: HpBarKit) {
    this.actor = new DinoActor(speciesById('raptor'), assets, { scale: 0.72, uniqueMaterial: true });
    this.actor.root.traverse(o => { o.castShadow = true; });
    const bg = new Mesh(kit.geo, kit.bg);
    bg.scale.set(1.3, 1.3, 1);
    this.fill = new Mesh(kit.geo, kit.fill);
    this.fill.position.z = 0.01;
    this.bar.add(bg, this.fill);
    this.bar.renderOrder = 5;
  }

  get alive(): boolean { return this.state !== 'dead'; }
  get height(): number { return this.actor.height; }

  reset(x: number, z: number, hp: number): void {
    this.x = x; this.z = z;
    this.hp = this.maxHp = hp;
    this.state = 'walk';
    this.attackCd = 0.4 + Math.random() * 0.4;
    this.windup = -1;
    this.knockV = 0;
    this.deadT = 0;
    this.barShowT = 0;
    const r = this.actor.root;
    r.rotation.set(0, Math.PI, 0); // 왼쪽(플레이어 쪽)을 본다
    r.position.set(x, 0, z);
    r.scale.setScalar(0.72);
    this.actor.play('Run', 0);
    this.bar.visible = false;
  }

  /** 피해를 주고 죽었으면 true */
  damage(amount: number, knock: number): boolean {
    if (!this.alive) return false;
    this.hp -= amount;
    this.knockV = Math.max(this.knockV, knock);
    this.actor.flash(1);
    this.actor.trigger('Hit');
    this.barShowT = 3;
    this.windup = -1;
    if (this.hp <= 0) {
      this.hp = 0;
      this.state = 'dead';
      return true;
    }
    return false;
  }

  sync(dt: number): void {
    const r = this.actor.root;
    if (this.state === 'dead') {
      this.deadT += dt;
      r.rotation.x = Math.min(Math.PI / 2, this.deadT * 6);
      r.position.y = this.deadT > 0.5 ? -(this.deadT - 0.5) * 1.5 : 0;
      const s = 0.72 * Math.max(0.01, 1 - Math.max(0, this.deadT - 0.6) * 1.6);
      r.scale.setScalar(s);
    } else r.position.y = 0;
    r.position.x = this.x;
    r.position.z = this.z;
    this.bar.visible = this.alive && (this.barShowT > 0 || this.hp < this.maxHp);
    if (this.bar.visible) {
      this.barShowT -= dt;
      this.bar.position.set(this.x, this.height + 0.45, this.z + 0.3);
      const k = this.hp / this.maxHp;
      this.fill.scale.set(1.25 * k, 1, 1);
      this.fill.position.x = -(1.25 * (1 - k)) / 2;
    }
    this.actor.update(dt);
  }

  dispose(): void {
    this.bar.removeFromParent();
    this.actor.dispose();
  }
}
