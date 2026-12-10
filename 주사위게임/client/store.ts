import { useSyncExternalStore } from 'react';
import type { Difficulty, GameState, MapType, Mode, RoomInfo } from '../shared/types.ts';
import type { Reward } from './characters/progress';

export type Screen = 'title' | 'setup' | 'char' | 'dex' | 'skins' | 'friends' | 'lobby' | 'settings' | 'game';
export interface Result { win: boolean; title: string; text: string; reward: Reward | null; canWatch: boolean; final: boolean }
export interface ChatLine { key: string; u: string; name: string; text: string; at: number }
export interface UI {
  screen: Screen; mode: Mode; difficulty: Difficulty; mapType: MapType | 'random'; bots: number;
  view: GameState | null;      // 화면에 보이는(연출이 반영된) 상태
  me: string; canRoll: boolean; rolling: string | null; overview: boolean;
  banner: string | null; result: Result | null; online: boolean;
  room: RoomInfo | null; net: 'off' | 'connecting' | 'on' | 'lost'; error: string | null; charBack: Screen;
  thumbs: Record<string, string>; rev: number;
  chat: ChatLine[]; unread: number;
}
let ui: UI = { screen: 'title', mode: 'toilet', difficulty: 'easy', mapType: 'random', bots: 1, view: null, me: 'me', canRoll: false, rolling: null, overview: false, banner: null, result: null, online: false, room: null, net: 'off', error: null, charBack: 'setup', thumbs: {}, rev: 0, chat: [], unread: 0 };
const subs = new Set<() => void>();
export const get = () => ui;
export function set(p: Partial<UI>) { ui = { ...ui, ...p }; subs.forEach(f => f()); }
export const useUI = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, get);
