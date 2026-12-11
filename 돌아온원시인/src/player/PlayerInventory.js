import { save, persist } from '../core/SaveManager.js';
import { FOODS, foodById } from '../items/Food.js';

/** 모은 음식 (종류별 수량). 저장 데이터와 같이 움직인다 */
export class PlayerInventory {
  get counts() { return save.foods; }
  get total() { let n = 0; for (const f of FOODS) n += save.foods[f.id] ?? 0; return n; }
  /** 가족에게 가져갈 식량 점수 (고기 3, 황금 열매 5 …) */
  get familyScore() { let n = 0; for (const f of FOODS) n += (save.foods[f.id] ?? 0) * f.family; return n; }
  count(id) { return save.foods[id] ?? 0; }
  add(id, n = 1) { save.foods[id] = (save.foods[id] ?? 0) + n; save.bestFoodRun = Math.max(save.bestFoodRun ?? 0, this.total); }
  remove(id, n = 1) { save.foods[id] = Math.max(0, (save.foods[id] ?? 0) - n); }
  /** 가진 음식 중에서 무작위로 n개 꺼낸다 (많이 가진 종류가 더 잘 나간다) */
  takeRandom(n) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const total = this.total; if (!total) break;
      let r = Math.random() * total;
      for (const f of FOODS) { r -= save.foods[f.id] ?? 0; if (r < 0) { this.remove(f.id); out.push(f.id); break; } }
    }
    return out;
  }
  /** 가족에게 전달할 음식 목록 (풀은 공룡 먹이라 제외) */
  familyList() { return FOODS.filter((f) => f.family > 0).flatMap((f) => Array(this.count(f.id)).fill(f.id)); }
  save() { persist(); }
  info(id) { return foodById(id); }
}
