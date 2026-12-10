import type { Scene } from 'three';
import type { AssetManager } from '../assets/AssetManager';
import type { Sfx } from '../audio/AudioManager';
import { Player } from '../characters/Player';
import { CombatSystem } from '../combat/CombatSystem';
import { CONFIG } from '../config/GameConfig';
import type { Blocker } from '../enemies/EnemyManager';
import { EnemyManager } from '../enemies/EnemyManager';
import type { FloatingText } from '../fx/FloatingText';
import type { Particles } from '../fx/Particles';
import { PickupManager } from '../items/Pickups';
import type { SaveData } from '../save/SaveManager';
import { RescueSystem, type Cage } from '../squad/RescueSystem';
import { Squad } from '../squad/Squad';
import { FinishGate } from '../world/FinishGate';
import { buildLevel, LevelDirector, type SpawnEvent } from '../world/LevelDirector';
import { ObstacleManager } from '../world/Obstacles';
import { createRunStats, type RunStats } from './GameState';
import type { Input } from './Input';

export interface RunHooks {
  toast(text: string, kind?: 'good' | 'bad' | 'info'): void;
  sfx(name: Sfx): void;
  shake(amount: number): void;
  hurtFlash(): void;
}

export interface RunDeps {
  scene: Scene;
  assets: AssetManager;
  input: Input;
  save: SaveData;
  fx: { particles: Particles; text: FloatingText };
  hooks: RunHooks;
  /** 테스트용: 배치표를 직접 넣을 수 있다 */
  events?: SpawnEvent[];
}

export type RunResult = 'none' | 'clear' | 'fail';

/**
 * 한 판(정글 월드 1회 플레이)에 필요한 모든 것을 소유한다.
 * 다시 시작하면 Run 을 dispose() 하고 새로 만든다 → 이전 판의 오브젝트가 남지 않는다.
 */
export class Run {
  readonly stats: RunStats;
  readonly player: Player;
  readonly squad: Squad;
  readonly obstacles: ObstacleManager;
  readonly pickups: PickupManager;
  readonly enemies: EnemyManager;
  readonly rescue: RescueSystem;
  readonly combat: CombatSystem;
  readonly director: LevelDirector;
  readonly fx: RunDeps['fx'];
  readonly hooks: RunHooks;
  readonly upgrades: SaveData['upgrades'];
  finish: FinishGate | null = null;
  result: RunResult = 'none';
  /** 결과 연출이 끝나 결과 화면을 띄울 때 true */
  done = false;
  private endT = 0;
  private combatFactor = 1;
  private scene: Scene;
  private input: Input;
  private blockers: Blocker[] = [];
  readonly length = CONFIG.world.length;

  constructor(d: RunDeps) {
    this.scene = d.scene;
    this.input = d.input;
    this.fx = d.fx;
    this.hooks = d.hooks;
    this.upgrades = { ...d.save.upgrades };
    const maxHp = CONFIG.player.maxHp + 15 * this.upgrades.hp;
    this.stats = createRunStats(maxHp);
    this.player = new Player(d.scene, d.assets, maxHp);
    this.squad = new Squad(d.scene);
    this.obstacles = new ObstacleManager(d.scene);
    this.pickups = new PickupManager(d.scene);
    this.enemies = new EnemyManager(d.scene, d.assets);
    this.rescue = new RescueSystem(d.scene, d.assets);
    this.combat = new CombatSystem(this);
    this.director = new LevelDirector(d.events ?? buildLevel(this.length));
  }

  /** 이번 프레임에 월드가 움직인 거리(scroll)를 돌려준다 */
  update(dt: number): number {
    const W = CONFIG.world, s = this.stats;
    s.time += dt;

    // 속도: 시간 기반 가속 × 전투 감속 × 결말 감속
    const base = Math.min(W.maxSpeed, W.baseSpeed + W.accel * s.time);
    const fighting = this.enemies.anyAliveBetween(this.player.x - 4, this.player.x + 18);
    this.combatFactor += ((fighting ? W.combatSlow : 1) - this.combatFactor) * Math.min(1, dt * 2.5);
    let speed = base * this.combatFactor;
    if (this.result !== 'none') {
      this.endT += dt;
      speed *= Math.max(0, 1 - this.endT / 1.1);
      if (this.endT > (this.result === 'clear' ? 2.6 : 2.0)) this.done = true;
    }
    s.speed = speed;
    const scroll = speed * dt;
    s.distance = Math.min(this.length, s.distance + scroll);
    s.progress = s.distance / this.length;

    this.director.update(s.distance, W.spawnAhead, (e, off) => this.spawn(e, this.player.x + off));

    const playing = this.result === 'none';
    if (playing && this.input.takeAttack()) this.combat.playerAttack();
    const jumpsBefore = this.player.jumps;
    this.player.update(dt, playing ? this.input : null, speed);
    if (this.player.jumps > jumpsBefore) this.hooks.sfx('jump');

    this.obstacles.update(scroll);
    if (playing) {
      const o = this.obstacles.collide(this.player.hitbox());
      if (o) {
        o.hit = true;
        if (this.player.hurt(CONFIG.obstacle.damage)) {
          this.fx.text.spawn(`-${CONFIG.obstacle.damage}`, this.player.x, 3.2, 0, 'hurt');
          this.fx.particles.emit(o.x - o.halfW, 0.8, 0.5, { color: ['#c8a26b', '#8d6e4a'], count: 10, speed: 3, up: 3, life: 0.5, world: true });
          this.hooks.sfx('bump');
          this.onPlayerHurt();
        }
      }
    }

    this.pickups.update(dt, scroll, this.player.hitbox(), p => {
      if (p.kind === 'coin') { s.gold += CONFIG.rewards.coinValue; this.hooks.sfx('coin'); }
      else {
        s.gems += CONFIG.rewards.gemValue;
        this.hooks.sfx('gem');
        this.fx.text.spawn('+1 💎', p.x, p.y + 0.8, 0, 'gem');
      }
      this.fx.particles.emit(p.x, p.y, 0.3, { color: p.kind === 'coin' ? ['#ffe082', '#ffca28'] : ['#80deea', '#e0f7fa'], count: p.kind === 'coin' ? 5 : 16, speed: 2.5, up: 2, life: 0.45, gravity: -3 });
    });

    this.rescue.update(dt, scroll, this.player.x, c => this.onRescue(c), c => this.onHandOver(c));

    this.blockers.length = 0;
    if (playing && this.player.alive) this.blockers.push({ x: this.player.x, z: 0, y: this.player.y, isPlayer: true, ref: this.player });
    this.squad.blockers(this.blockers);
    this.enemies.update(dt, scroll, this.blockers, (e, b) => this.combat.enemyStrike(e, b));
    this.combat.assignTargets(this.squad.allies, this.enemies.list);
    this.squad.update(dt, speed, this.obstacles, this.result === 'clear');
    this.combat.updateAllyAttacks(dt);
    this.combat.update(dt);
    this.finish?.update(scroll);

    s.hp = this.player.hp;
    s.squad = this.squad.size;

    if (playing) {
      if (!this.player.alive) this.end('fail');
      else if (s.distance >= this.length) this.end('clear');
    }
    return scroll;
  }

  private spawn(e: SpawnEvent, x: number): void {
    switch (e.kind) {
      case 'obstacle': this.obstacles.spawn(e.obstacle, x); break;
      case 'coin': this.pickups.spawn('coin', x, e.y); break;
      case 'gem': this.pickups.spawn('gem', x, e.y); break;
      case 'baby': this.rescue.spawn(e.species, x); break;
      case 'wave': this.enemies.spawnWave(x, e.count, e.hp); break;
      case 'finish':
        this.finish = new FinishGate();
        this.finish.x = x;
        this.finish.group.position.x = x;
        this.scene.add(this.finish.group);
        break;
    }
  }

  private onRescue(c: Cage): void {
    const s = this.stats;
    s.rescued.push(c.def.id);
    this.fx.particles.emit(c.x, 1.2, 0.3, { color: ['#fff59d', '#ffffff', '#80deea', '#f48fb1'], count: 40, speed: 5, up: 4, life: 1.1, gravity: -3, world: true });
    this.hooks.sfx('rescue');
  }

  private onHandOver(c: Cage): void {
    const s = this.stats;
    c.state = 'free';
    this.fx.particles.emit(c.x, 1, 0, { color: ['#fff59d', '#ffffff'], count: 18, speed: 3, up: 3, life: 0.8, world: true });
    if (this.squad.full) {
      s.gold += CONFIG.rewards.fullSquadGold;
      this.hooks.toast(`부대가 가득 찼어요! ${c.def.name} 대신 보너스 +${CONFIG.rewards.fullSquadGold} 골드`, 'info');
      this.fx.text.spawn(`+${CONFIG.rewards.fullSquadGold} G`, c.x, 2.4, 0, 'gold', 1.2);
      return;
    }
    const baby = this.rescue.takeBaby(c);
    if (!baby) return;
    this.squad.add(c.def, baby, c.x, 0);
    this.hooks.toast(`아기 ${c.def.name} 구출! 부대 합류 (${this.squad.size}/${CONFIG.squad.max})`, 'good');
  }

  onPlayerHurt(): void {
    this.hooks.sfx('hurt');
    this.hooks.shake(0.35);
    this.hooks.hurtFlash();
    this.fx.particles.emit(this.player.x + 0.5, 1.8, 0.4, { color: ['#ff5252', '#ffffff'], count: 10, speed: 4, up: 2, life: 0.4 });
  }

  private end(result: RunResult): void {
    this.result = result;
    this.endT = 0;
    this.stats.cleared = result === 'clear';
    this.stats.over = true;
    if (result === 'clear') {
      this.stats.gems += CONFIG.rewards.clearGems;
      this.hooks.sfx('clear');
      this.hooks.toast('정글 월드 클리어!', 'good');
      for (let i = 0; i < 5; i++) this.fx.particles.emit(-4 + i * 3, 4, 0, { color: ['#ff5c8a', '#ffd23f', '#4dd0e1', '#69f0ae'], count: 24, speed: 6, up: 6, life: 1.4, gravity: -6 });
    } else this.hooks.sfx('fail');
  }

  /** 디버그/테스트 정보 */
  debug(): Record<string, number> {
    return {
      obstacles: this.obstacles.count, obstaclesCreated: this.obstacles.created,
      enemies: this.enemies.list.length, enemiesCreated: this.enemies.created,
      pickups: this.pickups.count, cages: this.rescue.cages.length, allies: this.squad.size,
      particles: this.fx.particles.alive,
    };
  }

  dispose(): void {
    this.player.dispose();
    this.squad.dispose();
    this.obstacles.dispose();
    this.pickups.dispose();
    this.enemies.dispose();
    this.rescue.dispose();
    this.finish?.dispose();
    this.finish = null;
    this.fx.particles.clear();
    this.fx.text.clear();
  }
}
