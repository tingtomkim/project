import type { Scene } from 'three';
import type { AssetManager } from '../assets/AssetManager';
import { CONFIG } from '../config/GameConfig';
import type { Input } from '../core/Input';
import { DinoActor } from './DinoActor';
import { speciesById } from './SpeciesData';

export type PlayerMove = 'run' | 'jump' | 'fall' | 'land' | 'idle' | 'down';

export interface Box { minX: number; maxX: number; minY: number; maxY: number }

/**
 * 주인공 티라노. 화면 가로 위치(x)는 고정이고, 점프(y)만 직접 움직인다.
 * 점프: 땅에서 한 번만 (공중 추가 점프 없음), 코요테 타임·점프 버퍼로 손맛 보정.
 */
export class Player {
  readonly actor: DinoActor;
  readonly x = CONFIG.player.x;
  y = 0;
  vy = 0;
  grounded = true;
  hp: number;
  maxHp: number;
  invuln = 0;
  move: PlayerMove = 'idle';
  attackCd = 0;
  private coyote = 0;
  private buffer = 0;
  private landT = 0;
  private blinkT = 0;
  jumps = 0;

  constructor(scene: Scene, assets: AssetManager, maxHp: number) {
    this.actor = new DinoActor(speciesById('trex'), assets, { scale: CONFIG.player.scale, uniqueMaterial: true });
    this.actor.root.traverse(o => { o.castShadow = true; });
    scene.add(this.actor.root);
    this.hp = this.maxHp = maxHp;
    this.actor.play('Idle', 0);
    this.sync();
  }

  get alive(): boolean { return this.hp > 0; }

  update(dt: number, input: Input | null, runSpeed: number): void {
    const P = CONFIG.player;
    const g = CONFIG.world.gravity;
    this.attackCd = Math.max(0, this.attackCd - dt);
    if (this.invuln > 0) this.invuln -= dt;

    // 입력 (죽었거나 결승 연출 중이면 input = null)
    if (input?.takeJump()) this.buffer = P.jumpBuffer;
    else this.buffer = Math.max(0, this.buffer - dt);
    this.coyote = this.grounded ? P.coyoteTime : Math.max(0, this.coyote - dt);

    if (this.buffer > 0 && this.coyote > 0 && this.alive) {
      this.vy = P.jumpVelocity;
      this.grounded = false;
      this.coyote = this.buffer = 0;
      this.jumps++;
    }

    if (!this.grounded) {
      const held = input?.jumpHeld ?? false;
      const mult = this.vy > 0 && !held ? P.lowJumpGravity : 1;
      this.vy += g * mult * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) {
        this.y = 0;
        this.vy = 0;
        this.grounded = true;
        this.landT = 0.22;
      }
    }

    this.updateAnim(dt, runSpeed);
    this.actor.update(dt);
    if (!this.alive) this.actor.root.rotation.z = Math.max(-1.35, this.actor.root.rotation.z - dt * 3); // 쓰러짐 연출
    this.sync();

    // 무적 깜빡임
    if (this.invuln > 0 && this.alive) {
      this.blinkT += dt;
      this.actor.model.visible = Math.floor(this.blinkT / 0.07) % 2 === 0;
    } else this.actor.model.visible = true;
  }

  private updateAnim(dt: number, runSpeed: number): void {
    if (!this.alive) { this.setMove('down'); return; }
    if (!this.grounded) this.setMove(this.vy > 0 ? 'jump' : 'fall');
    else if (this.landT > 0) { this.landT -= dt; this.setMove('land'); }
    else this.setMove(runSpeed > 0.5 ? 'run' : 'idle');
    if (this.move === 'run') this.actor.setSpeed(Math.min(1.7, Math.max(0.45, runSpeed / 13)));
  }

  private setMove(m: PlayerMove): void {
    if (this.move === m) return;
    this.move = m;
    const map = { run: 'Run', jump: 'Jump', fall: 'Fall', land: 'Land', idle: 'Idle', down: 'Idle' } as const;
    this.actor.play(map[m], m === 'land' ? 0.06 : 0.12);
  }

  /** 공격 시작 (쿨타임 중이면 false) */
  startAttack(): boolean {
    if (this.attackCd > 0 || !this.alive) return false;
    this.attackCd = CONFIG.player.attackCooldown;
    this.actor.trigger('Attack');
    return true;
  }

  /** 피해를 받으면 true (무적 중이면 false) */
  hurt(amount: number): boolean {
    if (this.invuln > 0 || !this.alive) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.invuln = CONFIG.player.invulnTime;
    this.blinkT = 0;
    this.actor.trigger('Hit');
    this.actor.flash(1);
    return true;
  }

  bounce(v = 11): void { this.vy = v; this.grounded = false; }

  hitbox(): Box {
    const P = CONFIG.player;
    return { minX: this.x - P.hitHalfWidth, maxX: this.x + P.hitHalfWidth, minY: this.y, maxY: this.y + P.hitHeight };
  }

  private sync(): void {
    this.actor.root.position.set(this.x, this.y, 0);
  }

  /** 메뉴 화면용: 제자리 대기 */
  resetPose(): void {
    this.y = 0; this.vy = 0; this.grounded = true; this.invuln = 0;
    this.actor.root.rotation.set(0, 0, 0);
    this.actor.model.visible = true;
    this.setMove('idle');
  }

  dispose(): void { this.actor.dispose(); }
}
