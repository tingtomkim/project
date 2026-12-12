/*
 * 게임 시작점 (Boot)
 * URL 옵션 (개발/테스트용)
 *   ?debug=1     물건 터치 영역 표시
 *   ?unlock=1    모든 챕터 열기
 *   ?play=ch2    해당 챕터 바로 시작
 *   ?seed=123    물건 배치 고정
 *   ?reset=1     저장 데이터 초기화
 */
window.CG = window.CG || {};

document.addEventListener('DOMContentLoaded', () => {
  const q = new URLSearchParams(location.search);
  CG.debug = q.get('debug') === '1';
  CG.forcedSeed = q.has('seed') ? Number(q.get('seed')) : undefined;

  CG.Save.load();
  if (q.get('reset') === '1') CG.Save.reset();
  if (q.get('unlock') === '1') CG.Data.chapters.forEach(c => CG.Save.unlock(c.id));

  CG.Game.init();
  CG.UI.init();

  const play = q.get('play');
  if (play && CG.Data.getChapter(play)) CG.UI.startGame(CG.Data.getChapter(play));

  // 오프라인 실행 지원 (http(s)로 열었을 때만 서비스워커 등록)
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
});
