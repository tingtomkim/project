import { useSyncExternalStore } from 'react';

export type Screen = 'loading' | 'title' | 'select' | 'map' | 'play';
export interface MissionView { id: number; big: string; rest: string; emoji?: string; count?: number; total?: number; seq?: string[]; at?: number; ok?: boolean }
export interface UIState {
  mission: MissionView | null; rainbow: number; bookOpen: boolean;
  screen: Screen; paused: boolean; settingsOpen: boolean; evolving: boolean; dead: boolean;
  level: number; stage: number; xp: number; need: number; hp: number; maxHp: number; cd: number; combo: number; destroyed: number;
  bossName: string; bossHp: number; gauge: number;
  banner: { id: number; title: string; sub: string; kind: string } | null;
  toast: { id: number; text: string } | null;
  hurtFlash: number; whiteFlash: number; rev: number;
}
let s: UIState = { mission: null, rainbow: 0, bookOpen: false, screen: 'loading', paused: false, settingsOpen: false, evolving: false, dead: false, level: 1, stage: 0, xp: 0, need: 20, hp: 100, maxHp: 100, cd: 0, combo: 0, destroyed: 0, bossName: '', bossHp: 0, gauge: -1, banner: null, toast: null, hurtFlash: 0, whiteFlash: 0, rev: 0 };
const subs = new Set<() => void>();
export const getUI = () => s;
export function setUI(p: Partial<UIState>) {
  let ch = false; for (const k in p) if ((p as any)[k] !== (s as any)[k]) { ch = true; break; }
  if (!ch) return; s = { ...s, ...p }; subs.forEach(f => f());
}
export const useUI = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, getUI);
