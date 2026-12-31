import { decode, encode, migrate, newProfile, type Profile } from '../meta/Profile';

const OLD = 'dino-survival-arena-v1', KEY = 'dino-survival-arena-v2', BAK = KEY + '-backup', coarse = matchMedia('(pointer:coarse)').matches;
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
/** 정상본 → 정상 백업 → 검사값이 틀린 원본에서 살릴 수 있는 만큼 → 예전 버전 → 새로 시작 */
function load(): Profile {
  let old: unknown = null; try { old = JSON.parse(get(OLD) || 'null'); } catch { /* 예전 저장이 깨짐 */ }
  return decode(get(KEY), true, coarse) ?? decode(get(BAK), true, coarse) ?? decode(get(KEY), false, coarse) ?? decode(get(BAK), false, coarse) ?? migrate(old, coarse) ?? newProfile(Math.random, undefined, coarse);
}
export const save = load();
export const isTouch = coarse;
export function persist() {
  try { const cur = get(KEY); if (cur && decode(cur, true)) localStorage.setItem(BAK, cur); localStorage.setItem(KEY, encode(save)); } catch { /* 저장이 막힌 브라우저에서는 메모리로만 */ }
}
