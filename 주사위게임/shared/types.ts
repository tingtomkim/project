export type Mode = 'toilet' | 'shark';
export type Difficulty = 'easy' | 'normal' | 'hard' | 'extreme';
export type MapType = 'short' | 'medium' | 'long' | 'xlong' | 'obstacles' | 'shortcuts' | 'danger' | 'special';
export type TileKind = 'start' | 'goal' | 'normal'
  | 'sewer' | 'croc' | 'horse' | 'slide' | 'short' | 'ice' | 'trap' | 'bonus' | 'event'   // 육지
  | 'rock' | 'jelly' | 'whirl' | 'boat' | 'dolphin' | 'turtle' | 'drift';                 // 바다
/** x, z 는 격자 좌표(화면 배치용). to 는 지름길 도착 칸 */
export interface Tile { kind: TileKind; x: number; z: number; to?: number }
export interface GameMap { seed: number; mode: Mode; type: MapType; tiles: Tile[] }

export interface Player {
  id: string; name: string; charId: string; stage: number; bot: boolean;
  pos: number; urge: number; stop: number; shield: number; invincible: number; safe: number; diceBonus: number; lucky: number;
  status: 'play' | 'win' | 'out';
}
export interface Shark { pos: number }
export interface GameState {
  mode: Mode; difficulty: Difficulty; map: GameMap; players: Player[];
  current: number; turn: number; round: number; shark: Shark | null;
  over: boolean; winner: string | null;
}
export type MoveHow = 'walk' | 'back' | 'horse' | 'slide' | 'short' | 'ice' | 'fall' | 'swap' | 'run' | 'boat' | 'dolphin' | 'drift' | 'whirl';
export type OutCause = 'urge' | 'shark' | 'leave';
export type GameEvent =
  | { t: 'roll'; p: string; value: number; pair?: [number, number]; bonus: number }
  | { t: 'move'; p: string; from: number; to: number; how: MoveHow }
  | { t: 'tile'; p: string; kind: TileKind; text: string }
  | { t: 'block'; p: string; kind: TileKind }
  | { t: 'urge'; p: string; from: number; to: number }
  | { t: 'stop'; p: string; turns: number }
  | { t: 'skip'; p: string; left: number }
  | { t: 'gain'; p: string; what: 'shield' | 'dice' | 'invincible' | 'safe' }
  | { t: 'shark'; from: number; to: number }
  | { t: 'guard'; p: string }
  | { t: 'out'; p: string; cause: OutCause }
  | { t: 'win'; p: string }
  | { t: 'turn'; p: string };

// ---------------------------------------------------------------- 온라인 통신
export interface RoomPlayer { id: string; name: string; charId: string; stage: number; ready: boolean; online: boolean }
export interface RoomInfo { code: string; host: string; mode: Mode; difficulty: Difficulty; mapType: MapType | 'random'; players: RoomPlayer[]; playing: boolean }
export type ClientMsg =
  | { t: 'create'; name: string; charId: string; stage: number }
  | { t: 'join'; code: string; name: string; charId: string; stage: number }
  | { t: 'resume'; code: string; token: string }
  | { t: 'char'; charId: string; stage: number }
  | { t: 'ready'; ready: boolean }
  | { t: 'options'; mode?: Mode; difficulty?: Difficulty; mapType?: MapType | 'random' }
  | { t: 'start' } | { t: 'lobby' } | { t: 'leave' } | { t: 'ping' }
  | { t: 'roll'; turn: number; lucky: boolean };
export type ServerMsg =
  | { t: 'welcome'; id: string; token: string; room: RoomInfo; game: GameState | null }
  | { t: 'room'; room: RoomInfo }
  | { t: 'game'; game: GameState }
  | { t: 'events'; events: GameEvent[]; game: GameState }
  | { t: 'pong' }
  | { t: 'error'; code: string; text: string };
