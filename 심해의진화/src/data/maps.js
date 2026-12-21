// 맵 목록. 새 맵은 첫 번째 맵처럼 값을 채우고 ready: true 로 바꾸면 됩니다.
// floor: [가로 위치, 바닥 깊이] 점들을 부드럽게 이은 해저 지형
export const MAPS = [
  {
    id: 'beach', name: '현대 열대 해변', ready: true, half: 150,
    water: '#2bb0da', sand: '#f3dca6',
    floor: [[-170, -17], [-120, -19], [-70, -24], [-30, -27], [10, -34], [50, -42], [90, -50], [130, -54], [170, -55]],
    start: [-70, -5], cave: 62,
  },
  // 확장 예정 (데이터 자리만 준비, 게임 화면에는 나오지 않음)
  { id: 'reef', name: '산호초 바다', ready: false },
  { id: 'deep', name: '깊은 바다', ready: false },
  { id: 'cave', name: '심해 동굴', ready: false },
  { id: 'trench', name: '마리아나 해구', ready: false },
  { id: 'ruins', name: '고대 해저 유적', ready: false },
];
export function floorAt(map, x) {
  const f = map.floor; let i = 0;
  while (i < f.length - 2 && x > f[i + 1][0]) i++;
  let t = Math.min(1, Math.max(0, (x - f[i][0]) / (f[i + 1][0] - f[i][0]))); t = t * t * (3 - 2 * t);
  return f[i][1] + (f[i + 1][1] - f[i][1]) * t + Math.sin(x * .21) * .6 + Math.sin(x * .07 + 1) * 1.1;
}
