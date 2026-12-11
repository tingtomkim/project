import { FoodItem, Crate, Chest, Pedestal, StoneItem } from './Item.js';
import { foodById } from './Food.js';
import { weaponById } from '../weapons/WeaponConfig.js';
import { save, persist } from '../core/SaveManager.js';
import { sfx } from '../audio/SoundManager.js';
import { pick, randInt } from '../core/util.js';

/** 맵의 음식·상자·보물·무기·돌멩이를 배치하고, 줍기와 부수기를 처리한다 */
export class ItemManager {
  constructor(game) { this.game = game; this.items = []; this.taken = new Set(); }
  build(data) {
    const s = this.game.scene, w = this.game.world;
    let id = 0; const key = () => 'i' + id++;
    for (const [food, x0, x1, y, n, h] of data.foodLines) for (let i = 0; i < n; i++) {
      const k = n === 1 ? 0.5 : i / (n - 1), x = x0 + (x1 - x0) * k;
      this.add(new FoodItem(s, food, x, y + Math.sin(k * Math.PI) * h), key());
    }
    for (const [food, x, y] of data.foods) this.add(new FoodItem(s, food, x, y), key());
    for (const [x, y, c] of data.crates) this.add(new Crate(s, x, y, c), key());
    for (const [x, y, c] of data.chests) this.add(new Chest(s, x, y, c), key());
    for (const [x, y, c] of data.pedestals) this.add(new Pedestal(s, x, y, c), key());
    for (const [x, y] of data.stonePiles) this.add(new StoneItem(s, x, y, 5), key());
    void w;
  }
  add(it, key) { it.key = key; this.items.push(it); if (key && this.taken.has(key)) this.consume(it, true); return it; }
  /** 체크포인트에서 다시 시작해도 이미 먹은 것·연 것은 그대로 */
  consume(it, silent) {
    if (it.key) this.taken.add(it.key);
    if (it.kind === 'chest') { it.open = true; it.openT = silent ? 1 : 0; return; }
    if (it.kind === 'pedestal' && it.base) { it.w.visible = false; it.alive = false; return; }
    it.remove(this.game.scene);
  }
  spawnStone(x, y) { const g = this.game.world.groundBelow(x, y); if (g > -50) this.add(new StoneItem(this.game.scene, x, g, 1)); }

  update(dt) {
    const g = this.game, p = g.player;
    for (const it of this.items) {
      if (!it.alive && it.kind !== 'chest') continue;
      it.update?.(dt, g.fx);
      if (!p || p.dead || !it.alive) continue;
      const near = Math.abs(p.x - it.x) < it.r + 0.3 && p.y + p.hh > it.y - 0.3 && p.y < it.y + 0.9;
      if (!near) continue;
      if (it.kind === 'food') this.eat(it);
      else if (it.kind === 'stones') { save.stones = Math.min(30, save.stones + it.n); sfx('pickup'); g.hud?.toast(`🪨 돌멩이 +${it.n}`); this.consume(it); g.hud?.refresh(); }
    }
    this.items = this.items.filter((it) => it.alive || it.kind === 'chest' || (it.kind === 'pedestal' && it.base));
  }
  /** 음식을 먹으면: 인벤토리 +1, 음식별 효과 */
  eat(it) {
    const g = this.game, p = g.player, f = foodById(it.food);
    p.inventory.add(it.food, 1); p.applyFood(f);
    g.fx.sparkle(it.x, it.y, 0, it.food === 'fruit' ? 0xffd23f : 0xfff2a8, it.food === 'fruit' ? 14 : 5, 0.4);
    sfx(it.food === 'fruit' ? 'power' : 'pickup'); g.hud?.foodPop(it.food); this.consume(it); g.hud?.refresh();
  }
  /** E 로 상호작용할 수 있는 가장 가까운 물건 */
  interactable(p) {
    let best = null, bd = 1e9;
    for (const it of this.items) {
      if (!it.alive || (it.kind === 'chest' && it.open)) continue;
      if (it.kind !== 'chest' && it.kind !== 'pedestal') continue;
      const d = Math.abs(p.x - it.x); if (d < it.r + 0.6 && Math.abs(p.y - it.y) < 1.6 && d < bd) { best = it; bd = d; }
    }
    return best;
  }
  interact(it) {
    const g = this.game;
    if (it.kind === 'chest') {
      it.open = true; this.taken.add(it.key); sfx('chest'); g.cam.shake(0.15, 0.2);
      g.fx.hit(it.x, it.y + 0.9, 0.2, [0xfff3b0, 0xffd166, 0xffffff], 30, 7);
      if (weaponById(it.content)) g.weapons.gain(it.content);
      g.drops.burst(it.x, it.y + 0.6, ['fruit', 'meat', 'meat', 'apple', 'banana', 'berry']);
      save.chests = (save.chests ?? 0) + 1; persist();
    } else if (it.kind === 'pedestal') {
      g.weapons.gain(it.weapon); g.fx.hit(it.x, it.y + 1, 0, [0xfff3b0, 0xffffff], 18, 5); this.consume(it);
    }
  }
  /** 근접 공격·투사체가 상자나 바위를 때렸는가 */
  hitBreakables(x, y, r, dmg, dir, src) {
    const g = this.game;
    for (const it of this.items) {
      if (it.kind !== 'crate' || !it.alive) continue;
      if (Math.abs(x - it.x) < it.hw + r && y > it.y - r && y < it.y + it.hh + r) {
        it.hp -= src === 'charge' ? 99 : Math.max(1, dmg); it.shake = 0.25; sfx('crate'); g.fx.chips(it.x, it.y + 0.5, 0.3, 0xb07a45, 6, 3);
        if (it.hp <= 0) this.breakCrate(it);
        return true;
      }
    }
    for (const s of g.world.solids) {
      if (!s.alive || s.kind !== 'boulder') continue;
      if (x + r > s.x0 && x - r < s.x1 && y > s.y0 && y < s.y1) {
        s.hp -= src === 'charge' ? 99 : dmg; s.shake = 0.35; sfx('hitStone'); g.fx.chips(x, y, 0.5, 0x8b8178, 8, 4);
        if (s.hp <= 0) this.breakBoulder(s); else if (src !== 'charge') g.hud?.toast('바위가 단단해요! 공룡 돌진이 좋아요');
        return true;
      }
    }
    return false;
  }
  breakCrate(it) {
    const g = this.game; it.alive = false; this.consume(it);
    g.fx.chips(it.x, it.y + 0.5, 0.2, 0xb07a45, 18, 6); g.fx.dust(it.x, it.y + 0.3, 0, 6); sfx('crate');
    const c = it.content;
    if (c === 'food') g.drops.burst(it.x, it.y, Array.from({ length: randInt(3, 5) }, () => pick(['apple', 'banana', 'berry', 'meat', 'apple', 'berry'])));
    else if (c === 'grass') g.drops.burst(it.x, it.y, ['grass', 'grass', 'grass', 'apple']);
    else if (c === 'stones') this.add(new StoneItem(g.scene, it.x, it.y, 5));
    else if (weaponById(c)) { const pd = this.add(new Pedestal(g.scene, it.x, it.y, c, false)); pd.key = undefined; g.hud?.toast(`${weaponById(c).icon} 무기가 나왔어요! E 로 집어요`); }
  }
  breakBoulder(s) {
    const g = this.game; s.alive = false; g.scene.remove(s.mesh);
    g.fx.chips(s.cx, s.y0 + 2, 0.5, 0x8b8178, 40, 9); g.fx.dust(s.cx, s.y0 + 0.5, 0, 20, 0xb5aa9e); sfx('boulder'); g.cam.shake(0.6, 0.5);
    g.hud?.banner('💥 바위를 부쉈어요!', '길이 열렸어요');
    save.boulders = [...(save.boulders ?? []), s.x0]; persist();
  }
  clear() { for (const it of this.items) if (it.m) this.game.scene.remove(it.m); this.items = []; }
}
