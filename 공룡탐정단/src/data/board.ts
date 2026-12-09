/** 보드판: 마을을 한 바퀴 도는 길(칸 32개)과 8개 지역. 칸마다 화면 좌표도 여기서 정한다. */
export const TILES = 32, PER = 4;
export interface Region { id: number; name: string; icon: string; place: string; color: number }
export const REGIONS: Region[] = [
  { id: 0, name: '공룡 마을 광장', icon: '⛲', place: '광장 분수대 옆', color: 0xf3d9a4 },
  { id: 1, name: '울창한 정글', icon: '🌴', place: '정글 덤불 속', color: 0x5fae4a },
  { id: 2, name: '화산 주변', icon: '🌋', place: '화산 바위 틈', color: 0xd9895a },
  { id: 3, name: '바위 협곡', icon: '🪨', place: '협곡 바위 아래', color: 0xc8a982 },
  { id: 4, name: '공룡 연구소', icon: '🔬', place: '연구소 책상 밑', color: 0xbfd8e8 },
  { id: 5, name: '공룡 둥지', icon: '🪺', place: '둥지 나뭇가지 사이', color: 0xe0c38a },
  { id: 6, name: '강과 호수', icon: '🏞️', place: '호숫가 진흙밭', color: 0x7fd3d0 },
  { id: 7, name: '먹이 창고', icon: '🏚️', place: '창고 상자 뒤', color: 0xe8b884 },
];
export const regionOf = (tile: number) => Math.floor(((tile % TILES) + TILES) % TILES / PER);
export const spotTile = (region: number) => region * PER + 2;
export const isSpot = (tile: number) => tile % PER === 2;
export const START = 0;
export const wrap = (t: number) => ((t % TILES) + TILES) % TILES;

/** 칸의 위치: 둥근 사각형 모양의 고리 */
export function tilePos(t: number): [number, number] {
  const a = (wrap(t) / TILES) * Math.PI * 2 + Math.PI / 2 + Math.PI / TILES * 0;
  const c = Math.cos(a), s = Math.sin(a), k = 0.28; // 원과 사각형의 중간
  const sq = (v: number) => Math.sign(v) * Math.abs(v) ** (1 - k);
  return [sq(c) * 17, sq(s) * 15];
}
/** 지역 중심 (길 바깥쪽) */
export function regionPos(r: number): [number, number] {
  const [x, z] = tilePos(spotTile(r)), l = Math.hypot(x, z);
  return [x / l * (l + 8.5), z / l * (l + 7.5)];
}

/** 주사위 n 으로 갈 수 있는 칸: 양쪽 방향의 n 칸째, 그리고 가는 길에 있는 아직 조사 안 한 지점 */
export function targets(from: number, n: number, openSpot: (tile: number) => boolean): { tile: number; dir: 1 | -1; steps: number }[] {
  const out: { tile: number; dir: 1 | -1; steps: number }[] = [];
  for (const dir of [1, -1] as const) for (let k = 1; k <= n; k++) {
    const t = wrap(from + dir * k);
    if (k === n || (isSpot(t) && openSpot(t))) if (!out.some(o => o.tile === t)) out.push({ tile: t, dir, steps: k });
  }
  return out;
}
