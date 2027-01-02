import { foeMul } from './Themes';
import { SPECIES } from '../characters/DinosaurData';

/** 전투력(CP): 공격 쪽 × 버티는 쪽의 기하 평균. 맵의 "권장 전투력"과 비교한다 */
export interface Fighter { hp: number; atk: number; def: number; crit: number }
export const cpOf = (s: Fighter, wPow: number, petAtk = 0) =>
  Math.round(2 * Math.sqrt((s.atk + wPow) * (1 + s.crit) * (1 + petAtk) * s.hp * (1 + s.def / 25)));
export interface Base { hp: number; atk: number; def: number; spd: number; crit: number }
export type Pct = { hp: number; atk: number; def: number; crit: number; spd: number };
/** 이동·공격 속도 성장: Lv.1 은 75%, Lv.60 에 100% (지금은 공룡 능력치로만 빨라진다 · 옛 기준값) */
export const growth = (level: number) => 0.75 + 0.25 * Math.min(1, (level - 1) / 59);
// ───────── 공룡 특기: 몹과 비교한 장점 하나 + 그만큼 약한 곳 ─────────
const DINOS = SPECIES.filter(x => !x.unit);
const avgOf = (k: 'spd' | 'aspd' | 'hp' | 'atk') => DINOS.reduce((a, x) => a + x[k], 0) / DINOS.length;
export const AVG = { spd: avgOf('spd'), aspd: avgOf('aspd'), hp: avgOf('hp'), atk: avgOf('atk') };
export type Trait = 'run' | 'aspd' | 'hp' | 'atk';
export const TRAIT_NAME: Record<Trait, string> = { run: '👟 달리기', aspd: '⚡ 공격 속도', hp: '❤️ 체력', atk: '⚔️ 공격력' };
export const TRAIT_NOTE: Record<Trait, string> = { run: '몹보다 빨리 달려요 · 체력·공격력은 조금 약해요', aspd: '몹보다 빨리 때려요 · 공격력·체력은 조금 약해요', hp: '체력이 아주 많아요 · 이동·공격 속도는 조금 느려요', atk: '한 방이 세요 · 이동·공격 속도는 조금 느려요' };
/** 특기마다 배율: 장점 하나는 확실히, 나머지는 조금 손해 */
const TRAIT_K: Record<Trait, { spd: number; aspd: number; hp: number; atk: number }> = {
  run: { spd: 1.3, aspd: 1, hp: 0.9, atk: 0.92 }, aspd: { spd: 1, aspd: 1.35, hp: 0.95, atk: 0.9 },
  hp: { spd: 0.92, aspd: 0.92, hp: 1.25, atk: 1 }, atk: { spd: 0.95, aspd: 0.9, hp: 1, atk: 1.15 },
};
/** 그 공룡의 기본치가 평균보다 가장 많이 높은 것이 특기 */
export function traitOf(s: Base & { aspd: number }): Trait {
  const r: [Trait, number][] = [['run', s.spd / AVG.spd], ['aspd', s.aspd / AVG.aspd], ['hp', s.hp / AVG.hp], ['atk', s.atk / AVG.atk]];
  return r.reduce((a, b) => b[1] > a[1] ? b : a)[0];
}
/** 몹 기준: 쫓아올 때 달리기 = 몹 속도 × 0.82 · 한 번 무는 동작 1.05초 */
export const MOB_RUN = AVG.spd * 0.82, RUN_K = 1.45, SLASH_DUR = 0.38;
/** 처음엔 몹보다 느리게 달린다 (특기 없으면 몹의 85%) · 이동 속도 10단계면 몹보다 조금 빠름 */
export const walkOf = (s: Base, pts: number, t: Trait) => MOB_RUN * 0.85 / RUN_K * Math.pow(s.spd / AVG.spd, 0.3) * TRAIT_K[t].spd * (1 + 0.03 * pts);
/** 처음엔 몹과 같은 빠르기로 때린다 (한 번에 약 1.05초) · 공격 속도 20단계면 두 배 */
export const swingOf = (s: { aspd: number }, pts: number, t: Trait) => SLASH_DUR / 1.05 * Math.pow(s.aspd / AVG.aspd, 0.3) * TRAIT_K[t].aspd * (1 + 0.05 * pts);
/** 공룡 기본치 + 맵 성장 + 공룡 능력치 + 장비 + 별(k) + 버프형 펫(%) → 실제 능력치 */
/** level: 맵 진행에 따른 성장 (헌터 레벨 대신). st: 그 공룡의 능력치 단계 */
export function heroStats(s: Base & { aspd: number }, level: number, st: Pct & { aspd?: number }, gear: { def: number; hp: number }, k: number, pb: Pct) {
  const L = level - 1, pc = (n: number) => 1 + n / 100, t = traitOf(s), T = TRAIT_K[t];
  return {
    trait: t,
    /** 공격 속도 배율 (Player 에서 공룡 aspd 를 다시 곱하므로 나눠 둔다) */
    aspd: swingOf(s, st.aspd ?? 0, t) / s.aspd * pc(pb.spd * 0.5),
    hp: Math.round((s.hp + L * 15 + st.hp * 22 + gear.hp) * T.hp * k * pc(pb.hp)), atk: s.atk * (1 + L * 0.063 + st.atk * 0.07) * T.atk * k * pc(pb.atk),
    def: (s.def + L * 1.05 + st.def * 2 + gear.def) * pc(pb.def), spd: walkOf(s, st.spd, t) * pc(pb.spd * 0.5), crit: Math.min(0.6, (s.crit + st.crit * 0.025) * pc(pb.crit * 2)),
  };
}
/** 적의 세기: Monster 의 레벨 성장(체력 +16%/Lv, 공격 +10%/Lv) × 지역·테마 배율 */
export function threat(lv: number, region: number, theme: number) {
  const m = foeMul(region, theme);
  return Math.sqrt((1 + 0.16 * (lv - 1)) * (1 + 0.1 * (lv - 1)) * m.hp * m.atk);
}
/**
 * 권장 전투력 = REC_K × 적의 세기.
 * REC_K 는 "레벨만 오른 맨몸 헌터"가 빙하까지는 컨트롤로 버티고(권장의 85% 이상),
 * 화산부터는 공룡·무기·장비·펫을 키워야 하도록(85% 미만) tests/meta.ts 에서 맞췄다.
 */
export const REC_K = 92;
export const recCP = (p: { lv: number; region: number; theme: number }) => Math.round(REC_K * threat(p.lv, p.region, p.theme));
/** ok: 넉넉 · hard: 컨트롤이 필요 · danger: 키우고 오세요 */
export const powerTag = (cp: number, rec: number): 'ok' | 'hard' | 'danger' => cp >= rec ? 'ok' : cp >= rec * 0.85 ? 'hard' : 'danger';
export const POWER_TEXT = { ok: '넉넉해요', hard: '컨트롤이 필요해요', danger: '더 키우고 와요!' };
