import type { Difficulty, MapType, Mode, TileKind } from './types.ts';
/**
 * 게임 밸런스 설정. 이 파일의 숫자만 바꾸면 난이도가 바뀐다.
 * 바꾼 뒤 `npm run balance` 로 난이도별 승률을 확인할 수 있다.
 */
export const BALANCE = {
  /** 급함 게이지 (0~100, 100이면 실패) */
  urge: {
    dice: { 1: 18, 2: 15, 3: 12, 4: 9, 5: 6, 6: 3 } as Record<number, number>, // 주사위 숫자별 증가량
    stopped: 7,        // 못 움직이는 턴마다
    sewer: 8,          // 하수구에 빠졌을 때 추가
    trap: 5,           // 함정을 밟았을 때 추가
    relief: 18,        // 보너스 칸에서 줄어드는 양
    arriveWins: true,  // true: 100이 되는 턴이라도 화장실에 도착했으면 승리
  },
  croc: { stop: 2 },                   // 악어에게 물려 쉬는 턴
  sewer: { to: 0 },                    // 하수구에 빠지면 가는 칸 (0 = 시작 지점)
  horse: { move: 5 },                  // 말이 태워 주는 칸 수
  ice: { move: [1, 2] },               // 미끄러지는 칸 수 (최소, 최대)
  trap: { back: 3, stop: 1 },
  link: { slide: [3, 5], short: [4, 7], drift: [3, 5] },  // 미끄럼틀·지름길·부유물이 건너뛰는 칸 수
  bonus: { move: 3, dice: 2, sharkBack: 2 },
  event: { push: 3, stop: 1, invincible: 2, move: 2 },
  sea: { jellyStop: 1, whirlBack: 3, boat: 3, dolphin: 5, turtleSafe: 2, guardKnockback: 4 },
  luckyPerGame: 1,                     // 행운 주사위(두 개 굴려 큰 수) 사용 횟수

  /** 난이도 */
  difficulty: {
    easy:    { urgeMul: .8,   density: .4,  maps: ['short'],                          shark: { gap: 7, speed: 2.7, accel: .08, max: 3.6 } },
    normal:  { urgeMul: 1,    density: .5,  maps: ['medium', 'shortcuts'],            shark: { gap: 6, speed: 3, accel: .12, max: 4.4 } },
    hard:    { urgeMul: 1.1,  density: .6,  maps: ['long', 'obstacles', 'danger'],    shark: { gap: 6, speed: 3.3, accel: .14, max: 4.8 } },
    extreme: { urgeMul: 1.3,  density: .7,  maps: ['xlong', 'danger', 'special'],     shark: { gap: 6, speed: 3.8, accel: .16, max: 5.4 } },
  } as Record<Difficulty, { urgeMul: number; density: number; maps: MapType[]; shark: { gap: number; speed: number; accel: number; max: number } }>,

  /** 맵 종류: 길이, 장애물 배율, 칸 종류별 가중치 배율, 하수구 최대 개수 */
  maps: {
    short:     { len: [19, 23], density: 1,   bad: 1,   good: 1,   event: 1, maxSewer: 1 },
    medium:    { len: [25, 29], density: 1,   bad: 1,   good: 1,   event: 1, maxSewer: 1 },
    long:      { len: [29, 33], density: 1,   bad: 1,   good: 1.2, event: 1, maxSewer: 2 },
    xlong:     { len: [38, 43], density: 1,   bad: .8,  good: 1.8, event: 1.4, maxSewer: 2 },
    obstacles: { len: [25, 29], density: 1.3, bad: 1.4, good: 1,   event: 1, maxSewer: 2 },
    shortcuts: { len: [31, 36], density: 1.2, bad: .7,  good: 2,   event: 1, maxSewer: 1 },
    danger:    { len: [25, 29], density: 1.1, bad: 1.8, good: 1,   event: 1, maxSewer: 3 },
    special:   { len: [30, 34], density: 1.1, bad: .9,  good: 1.2, event: 4, maxSewer: 2 },
  } as Record<MapType, { len: [number, number]; density: number; bad: number; good: number; event: number; maxSewer: number }>,

  /** 칸이 나올 가중치 (0이면 안 나옴) */
  weights: {
    toilet: { sewer: 1, croc: 2, trap: 2, ice: 1.5, horse: 1.6, slide: 1.4, short: 1, bonus: 3, event: 1.6 },
    shark: { rock: 1.5, jelly: 2, whirl: 2, boat: 1.6, dolphin: 1.4, turtle: 1.5, drift: 1.4, bonus: 1.5, event: 1.2 },
  } as Record<Mode, Partial<Record<TileKind, number>>>,
  /** 맵마다 반드시 하나씩 나오는 칸 */
  always: { toilet: ['sewer', 'croc', 'horse', 'slide', 'bonus'], shark: ['jelly', 'whirl', 'dolphin', 'turtle', 'drift'] } as Record<Mode, TileKind[]>,

  /** 화면 연출 속도: 1보다 크면 빨라진다 */
  anim: { speed: 1, stepMs: 330 },
  /** 성장: 단계가 열리는 경험치, 판당 경험치 */
  growth: { stageXp: [0, 40, 110, 220, 380], play: 10, win: 25, diffMul: { easy: 1, normal: 1.4, hard: 2, extreme: 3 } as Record<Difficulty, number> },
  /** 온라인: 한 턴 제한, 접속 끊긴 사람 자동 진행, 한 판 제한, 빈 방 삭제 (초) */
  online: { turnSec: 40, awaySec: 6, gameSec: 1800, emptyRoomSec: 600, lobbyGraceSec: 60 },
};
export const DIFFS: Record<Difficulty, string> = { easy: '쉬움', normal: '보통', hard: '어려움', extreme: '극한' };
export const MAPS: Record<MapType, string> = { short: '짧은 맵', medium: '중간 맵', long: '긴 맵', xlong: '매우 긴 맵', obstacles: '장애물 천국', shortcuts: '지름길 천국', danger: '위험한 맵', special: '특별 이벤트 맵' };
export const MODES: Record<Mode, string> = { toilet: '화장실을 찾아라!', shark: '상어를 피해라!' };
export const BAD: TileKind[] = ['sewer', 'croc', 'trap', 'rock', 'jelly', 'whirl'];
export const GOOD: TileKind[] = ['horse', 'slide', 'short', 'bonus', 'boat', 'dolphin', 'turtle', 'drift'];
/** 캐릭터 20종 id (서버 검증용) */
export const CHAR_IDS = ['trex', 'raptor', 'trice', 'stego', 'brachio', 'spino', 'ankylo', 'ptera', 'kaiju', 'ape', 'dragon', 'mammoth', 'saber', 'wolf', 'croc', 'turtle', 'fire', 'ice', 'volt', 'mutant'];
/** GitHub Pages 등 정적 호스팅에서 쓸 게임 서버 주소 (예: 'wss://poop-dash.onrender.com'). 비우면 같은 주소로 접속 */
export const ONLINE_SERVER = '';
