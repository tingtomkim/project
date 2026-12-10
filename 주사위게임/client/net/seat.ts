/** 마지막으로 들어갔던 방 (새로고침해도 이어하기) */
const KEY = 'poop-dash-room';
export interface Seat { code: string; token: string; at: number }
export function lastSeat(): Seat | null { try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return s && Date.now() - s.at < 30 * 60e3 ? s : null; } catch { return null; } }
export const keepSeat = (s: Seat | null) => { try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); } catch { /* 저장 불가 */ } };
