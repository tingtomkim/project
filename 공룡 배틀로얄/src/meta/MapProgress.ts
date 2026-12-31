import { PER_CYCLE, PER_THEME, placeAt } from '../maps/Themes';
import type { Profile, Track } from './Profile';
import type { MapId } from '../game/GameConfig';
import { REGIONS, rangeOf } from '../game/Regions';

/** 보통·아이템전은 맵 레벨을 함께 쓰고, 쉬운 유아용은 따로 쌓는다 (유아용으로 본편 맵 레벨을 올릴 수 없게) */
export const trackOf = (p: Profile, m: MapId): Track => m === 'kids' ? p.maps.kids : p.maps.main;
/** 테마 10종(100승)을 끝내면 보스를 이길 때까지 맵 레벨이 멈춘다 */
export const bossReady = (t: Track) => t.lv >= (t.boss + 1) * PER_CYCLE;
/** 지금 도전하는 맵 레벨 */
export const nextLevel = (t: Track) => bossReady(t) ? t.lv : t.lv + 1;
export const placeOf = (t: Track) => placeAt(nextLevel(t)); // 이름과 음악용
export const toNextTheme = (t: Track) => bossReady(t) ? 0 : PER_THEME - t.lv % PER_THEME;
/** 승리 1번 = 맵 레벨 +1. 새 테마가 열리면 opened */
export function winMap(t: Track) { if (bossReady(t)) return { up: false, opened: false }; t.lv++; return { up: true, opened: t.lv % PER_THEME === 0 }; }
/** 들어갈 수 있는 가장 높은 지역 */
export const topRegion = (t: Track) => { let r = 0; REGIONS.forEach((q, i) => { if (t.lv >= q.need && t.boss >= q.boss) r = i; }); return r; };
/** 고른 지역 (유아용은 지역이 없다) */
export const regionNow = (p: Profile, m: MapId = p.map) => m === 'kids' ? 0 : Math.min(p.region, topRegion(p.maps.main));
/** 가장 높은 지역에서 이겨야 맵 레벨이 오른다. 아래 지역은 연습과 골드 모으기 */
export const climbing = (p: Profile, m: MapId = p.map) => m === 'kids' || regionNow(p, m) === topRegion(p.maps.main);
export const bossNow = (p: Profile, m: MapId = p.map) => bossReady(trackOf(p, m)) && climbing(p, m);
/** 이번 경기의 맵 레벨 */
export function playLevel(p: Profile, m: MapId = p.map, rnd = Math.random) { if (climbing(p, m)) return nextLevel(trackOf(p, m)); const [a, b] = rangeOf(regionNow(p, m)); return a + Math.floor(rnd() * (b - a + 1)); }
export function winBoss(t: Track) { if (!bossReady(t)) return false; t.boss++; return true; }
