import { CFG, bodyR } from '../game/GameConfig';
import { TAU, pick, rand } from '../core/util';
import type { Dino } from '../game/GameState';
import type { World } from '../game/World';
import type { Fx } from '../skills/SkillData';

export type ItemId = 'speed' | 'stamina' | 'shield' | 'camo' | 'sense' | 'trap' | 'zone';
/** 아이템전 아이템. 모두 도망·방어·이동용이고 피해를 주지 않는다 */
export const ITEMS: Record<ItemId, { name: string; icon: string; color: number; desc: string; fx: Fx[] }> = {
  speed: { name: '순간 가속', icon: '⚡', color: 0xffd23a, desc: '3초 동안 빨라져요', fx: [['haste', 3, 1.22]] },
  stamina: { name: '스테미나 주스', icon: '🧃', color: 0x6fe06a, desc: '스테미나를 가득 채워요', fx: [['rest', 200], ['tireless', 2]] },
  shield: { name: '방울 보호막', icon: '🫧', color: 0x6fd0ff, desc: '6초 안에 충돌을 한 번 막아요', fx: [['guard', 'all', 6]] },
  camo: { name: '나뭇잎 망토', icon: '🍃', color: 0x4fae34, desc: '3.5초 동안 상대가 못 봐요', fx: [['stealth', 3.5]] },
  sense: { name: '부엉이 안경', icon: '🦉', color: 0xc78fff, desc: '강한 공룡의 위치가 보여요', fx: [['sense', 12]] },
  trap: { name: '끈끈이 젤리', icon: '🍮', color: 0xff8f4a, desc: '뒤쪽 바닥을 미끄럽게 만들어요', fx: [['slick', 4, 8]] },
  zone: { name: '안전 나침반', icon: '🧭', color: 0x35d6ff, desc: '잠시 빨간 선을 넘어도 괜찮고 안쪽으로 빨라져요', fx: [['ward', 8], ['homing', 8]] },
};
const IDS = Object.keys(ITEMS) as ItemId[];
export interface Drop { id: ItemId; x: number; z: number; gone: boolean }

/** 맵에 아이템을 띄우고, 한 개씩 들고 다니다 쓴다 */
export class ItemSystem {
  list: Drop[] = []; private t = 0;
  constructor(private w: World, private on: boolean) { if (on) for (let i = 0; i < 9; i++) this.spawn(); }
  private spawn() {
    const R = Math.max(3, this.w.zone.r - 3);
    for (let k = 0; k < 12; k++) { const a = rand(0, TAU), l = Math.sqrt(Math.random()) * R, x = Math.sin(a) * l, z = Math.cos(a) * l; if (!this.w.map.blocked(x, z, 1.2) && !this.w.map.inWater(x, z, 0.5)) { this.list.push({ id: pick(IDS), x, z, gone: false }); return; } }
  }
  use(d: Dino) { if (!d.item || d.stunT > 0) return; const id = d.item; d.item = null; d.itemUsed++; for (const f of ITEMS[id].fx) this.w.skills.apply(d, f); this.w.emit({ t: 'item', d, id, use: true }); }
  update(dt: number) {
    for (const d of this.w.alive) if (d.wantItem) { d.wantItem = false; this.use(d); }
    if (!this.on) return;
    for (const d of this.w.alive) if (!d.item && d.y < 1) for (const i of this.list) if (!i.gone && Math.hypot(i.x - d.x, i.z - d.z) < bodyR(d.level) + 0.8) { i.gone = true; d.item = i.id; this.w.emit({ t: 'item', d, id: i.id, use: false }); break; }
    this.list = this.list.filter(i => !i.gone && (this.w.zone.inside(i.x, i.z, -3) || this.w.zone.r > CFG.mapR * 0.95));
    if ((this.t -= dt) <= 0) { this.t = 5; if (this.list.length < Math.max(3, 10 * this.w.zone.r / CFG.mapR)) this.spawn(); }
  }
}
