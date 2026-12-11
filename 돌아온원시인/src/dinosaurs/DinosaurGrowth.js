/**
 * 성장 등급: 유아 → 형 → 어른 → 왕 → 신
 * 등급마다 크기·체력·공격력·속도·외형(색·장식·빛)이 달라진다. 데이터만 바꾸면 확장된다.
 */
export const GRADES = [
  { id: 0, name: '유아', scale: 0.68, hp: 0.6, atk: 0.5, speed: 1.1, tint: 0.08, crown: false, aura: null, abilityPower: 0.8 },
  { id: 1, name: '형', scale: 0.85, hp: 0.8, atk: 1, speed: 1.05, tint: 0.04, crown: false, aura: null, abilityPower: 0.9 },
  { id: 2, name: '어른', scale: 1.0, hp: 1, atk: 1, speed: 1, tint: 0, crown: false, aura: null, abilityPower: 1 },
  { id: 3, name: '왕', scale: 1.55, hp: 1.6, atk: 1.5, speed: 0.95, tint: -0.1, crown: true, aura: 0xffc94d, abilityPower: 1.4 },
  { id: 4, name: '신', scale: 1.9, hp: 2.4, atk: 2, speed: 1.0, tint: 0.15, crown: true, aura: 0xc8f7ff, abilityPower: 2, gold: true },
];
/** 종 기본 능력치 × 등급 배율 */
export function gradeStats(sp, grade) {
  const g = GRADES[grade] ?? GRADES[2];
  const half = (v) => Math.max(0.5, Math.round(v * 2) / 2);
  return {
    grade: g, scale: sp.size * g.scale, maxHp: Math.max(2, Math.round(sp.hp * g.hp)), attack: half(sp.attack * g.atk),
    speed: sp.speed * g.speed, jump: sp.jump, range: sp.attackRange * g.scale, cooldown: sp.cooldown, defense: sp.defense,
  };
}
