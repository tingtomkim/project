// 개발 서버(npm run dev)에서 콘솔에 붙여 실행:  (await import('/tests/smoke.js')).run()
// 실제 게임 코드를 고정 프레임(1/60초)으로 돌려 STEP 10 항목을 확인한다. 끝나면 저장 데이터를 원래대로 되돌린다.
import { SaveManager, migrate, SAVE_VERSION } from '/src/save/SaveManager.ts';

export async function run() {
  const G = window.__dino;
  const res = [];
  const ok = (name, cond, info = '') => res.push(`${cond ? 'PASS' : 'FAIL'} ${name}${info !== '' ? ' — ' + info : ''}`);
  const guard = (name, f) => { try { f(); } catch (e) { ok(name, false, e.stack.split('\n').slice(0, 3).join(' | ')); } };
  const backup = localStorage.getItem('dino-squad-save');
  G.renderer.setAnimationLoop(null);
  const step = (sec, each) => { for (let i = 0; i < Math.round(sec * 60); i++) { G.step(1 / 60); each?.(); } };
  const actors = () => { let n = 0; G.scene.traverse(o => { if (o.name.startsWith('actor_')) n++; }); return n; };

  guard('게임 시작·달리기', () => {
    G.startRun([]);
    const r = G.run;
    step(1);
    ok('게임 시작', G.state.phase === 'playing' && !document.getElementById('hud').hidden);
    ok('자동 달리기 (시간 기반 속도)', r.stats.distance > 11 && r.stats.distance < 13.5, r.stats.distance.toFixed(2) + ' m/1s');
    ok('달리기 애니메이션 재생', r.player.actor.state === 'Run' && r.player.actor.mixer.time > 0.9);
    ok('플레이어는 화면 가로 위치 고정', r.player.actor.root.position.x === 0);
    // dt 가 달라도 같은 거리
    G.startRun([]); for (let i = 0; i < 30; i++) G.step(1 / 30);
    const a = G.run.stats.distance;
    G.startRun([]); for (let i = 0; i < 120; i++) G.step(1 / 120);
    ok('Delta Time: 30fps/120fps 이동 거리 동일', Math.abs(a - G.run.stats.distance) < 0.05, `${a.toFixed(3)} / ${G.run.stats.distance.toFixed(3)}`);
  });

  guard('점프', () => {
    G.startRun([]);
    const p = G.run.player;
    const moves = new Set();
    G.input.pressJump();
    let maxY = 0, vyAfterSecond = 0;
    step(0.2, () => { moves.add(p.move); maxY = Math.max(maxY, p.y); });
    const vyBefore = p.vy;
    G.input.pressJump(); G.step(1 / 60); vyAfterSecond = p.vy; // 공중 추가 점프 시도
    step(1.5, () => { moves.add(p.move); maxY = Math.max(maxY, p.y); });
    ok('점프 (Space/W)', maxY > 2, 'maxY ' + maxY.toFixed(2));
    ok('공중 추가 점프 제한', vyAfterSecond < vyBefore && p.jumps === 1, `jumps ${p.jumps}`);
    ok('중력·착지 판정', p.grounded && p.y === 0);
    ok('점프/낙하/착지 애니메이션', moves.has('jump') && moves.has('fall') && moves.has('land'), [...moves].join(','));
    // 키보드 이벤트로도 점프되는지
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' })); G.step(1 / 60);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
    ok('W 키 점프', p.y > 0);
    step(1.5);
    // 모바일 터치
    G.renderer.domElement.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 7, bubbles: true, cancelable: true }));
    G.step(1 / 60);
    window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 7 }));
    ok('모바일 터치 점프', p.y > 0);
  });

  guard('장애물', () => {
    for (const kind of ['rock', 'log', 'thorns']) {
      G.startRun([{ at: 14, kind: 'obstacle', obstacle: kind }]);
      const r = G.run;
      step(2.5);
      ok(`장애물 충돌 → 체력 감소 (${kind})`, r.stats.hp === r.stats.maxHp - 20, `${r.stats.hp}/${r.stats.maxHp}`);
    }
    G.startRun([{ at: 14, kind: 'obstacle', obstacle: 'rock' }]);
    const p = G.run.player;
    step(2.5, () => { const o = [...G.run.obstacles.active()][0]; if (o && p.grounded && o.x - p.x < 3.2 && o.x - p.x > 2) G.input.pressJump(); });
    ok('점프로 장애물 회피', G.run.stats.hp === G.run.stats.maxHp);
  });

  guard('구출·대형', () => {
    const ev = Array.from({ length: 11 }, (_, i) => ({ at: 12 + i * 4, kind: 'baby', species: ['trike', 'stego', 'bronto', 'ankylo', 'pachy', 'para'][i % 6] }));
    ev.push({ at: 150, kind: 'wave', count: 3, hp: 120 });
    G.startRun(ev);
    const r = G.run;
    let toast = 0;
    const tb = document.getElementById('toasts');
    step(1.6, () => { toast = Math.max(toast, tb.children.length); });
    ok('아기 공룡 구출 + 합류 + 메시지', r.squad.size >= 1 && r.stats.rescued.length >= 1 && toast > 0, `부대 ${r.squad.size}`);
    step(5);
    ok('최대 10마리 동행', r.squad.size === 10 && r.stats.rescued.length === 11, `부대 ${r.squad.size}, 구출 ${r.stats.rescued.length}`);
    ok('가득 차면 보너스 골드', r.stats.gold >= 50, r.stats.gold);
    const A = r.squad.allies;
    let minD = 99, slotErr = 0;
    for (let i = 0; i < A.length; i++) {
      for (let j = i + 1; j < A.length; j++) minD = Math.min(minD, Math.hypot(A[i].x - A[j].x, A[i].z - A[j].z));
      const s = r.squad.formation.slot(A[i].slot); slotErr = Math.max(slotErr, Math.hypot(s.x - A[i].x, s.z - A[i].z));
    }
    ok('동료 대형: 겹치지 않음', minD >= 1.0, 'min ' + minD.toFixed(2));
    ok('동료가 주인공을 따라 자리 유지', slotErr < 0.8 && A.every(a => a.x < r.player.x), 'max err ' + slotErr.toFixed(2));

    // 자동 전투
    const gold0 = r.stats.gold;
    let engaged = 0, slowed = false, attacked = false;
    step(14, () => {
      engaged = Math.max(engaged, A.filter(a => a.target).length);
      slowed ||= r.stats.speed < 9;
      attacked ||= A.some(a => a.windup >= 0);
    });
    ok('적 탐지·대상 선택', engaged >= 3, `동시에 ${engaged}마리 교전`);
    ok('전투 중 부대 감속', slowed);
    ok('공격 거리 판정·공격 모션', attacked && A.reduce((n, a) => n + a.hits, 0) > 0, 'hits ' + A.reduce((n, a) => n + a.hits, 0));
    ok('적 사망 + 전투 보상(골드)', r.stats.kills === 3 && r.stats.gold > gold0, `kills ${r.stats.kills}, +${r.stats.gold - gold0}G`);
    ok('플레이어 무피해 (동료가 막음)', r.stats.hp === r.stats.maxHp, r.stats.hp);
  });

  guard('플레이어 공격', () => {
    G.startRun([{ at: 40, kind: 'wave', count: 1, hp: 60 }]);
    const r = G.run;
    let bit = false;
    step(6, () => { const e = r.enemies.list[0]; if (e?.alive && e.x - r.player.x < 2.8 && r.player.attackCd <= 0) { G.input.pressAttack(); bit = true; } });
    ok('물기(J/🦷)로 적 처치', bit && r.stats.kills === 1, `kills ${r.stats.kills}, hp ${r.stats.hp}`);
    G.startRun([{ at: 40, kind: 'wave', count: 1, hp: 50 }]);
    const r2 = G.run;
    step(6, () => { const e = r2.enemies.list[0]; if (e?.alive && r2.player.grounded && e.x - r2.player.x < 2.6 && e.x - r2.player.x > 1.5) G.input.pressJump(); });
    ok('머리 밟기 공격', r2.stats.kills === 1, `kills ${r2.stats.kills}`);
  });

  guard('게임오버·결과·재시작', () => {
    G.startRun([{ at: 14, kind: 'obstacle', obstacle: 'thorns' }]);
    G.run.player.hp = 10;
    const gold0 = G.save.data.gold;
    G.run.stats.gold = 77;
    step(5);
    ok('게임 오버 → 결과 화면', G.state.phase === 'result' && !G.run.stats.cleared && document.getElementById('result').classList.contains('show'));
    ok('획득 골드 저장', G.save.data.gold === gold0 + 77, `${gold0} → ${G.save.data.gold}`);
    const loaded = new SaveManager().load();
    ok('저장 → 불러오기 일치', loaded.gold === G.save.data.gold && loaded.version === SAVE_VERSION && loaded.best.runs === G.save.data.best.runs);
    ok('구버전 저장 마이그레이션', migrate({ version: 1, gold: 5, bestDistance: 321 }).best.distance === 321);
    ok('깨진 저장 데이터 방어', migrate('garbage').gold === 0 && migrate({ gold: -5, upgrades: { hp: 99 } }).upgrades.hp === 5);

    G.startRun([{ at: 20, kind: 'baby', species: 'trike' }, { at: 30, kind: 'wave', count: 2, hp: 80 }]);
    step(3);
    const before = { actors: actors(), children: G.scene.children.length };
    G.startRun([]);
    step(0.1);
    ok('재시작 시 이전 오브젝트 제거', actors() === 1 && G.run.debug().enemies === 0 && G.run.debug().cages === 0, `actor ${before.actors}→${actors()}, scene ${before.children}→${G.scene.children.length}`);
    const ch = G.scene.children.length;
    for (let i = 0; i < 3; i++) { G.startRun([]); step(0.05); }
    ok('반복 재시작해도 씬 크기 일정', G.scene.children.length === ch, `${ch} → ${G.scene.children.length}`);
  });

  guard('클리어', () => {
    G.startRun([]);
    G.run.stats.distance = G.run.length - 5;
    step(4);
    ok('결승 → 클리어 결과', G.state.phase === 'result' && G.run.stats.cleared && document.getElementById('result-title').textContent.includes('클리어'));
  });

  guard('일시정지', () => {
    G.startRun([]);
    step(0.5);
    G.pause();
    const d = G.run.stats.distance;
    G.frame(performance.now()); G.frame(performance.now() + 500);
    ok('일시정지 중 업데이트 중단', G.state.phase === 'paused' && G.run.stats.distance === d);
    G.resume();
    step(0.2);
    ok('계속하기', G.state.phase === 'playing' && G.run.stats.distance > d);
  });

  guard('풀링', () => {
    G.startRun();
    step(60);
    const dbg = G.run.debug();
    ok('오브젝트 풀링 (장애물 재사용)', dbg.obstaclesCreated <= 8, JSON.stringify(dbg));
  });

  guard('리사이즈', () => {
    G.resize();
    const c = G.renderer.domElement, st = c.parentElement;
    ok('캔버스 = 스테이지 크기', Math.abs(c.clientWidth - st.clientWidth) < 2 && Math.abs(c.width / G.renderer.getPixelRatio() - st.clientWidth) < 2, `${c.width}x${c.height}`);
  });

  G.toMenu();
  if (backup === null) localStorage.removeItem('dino-squad-save'); else localStorage.setItem('dino-squad-save', backup);
  G.save.data = G.save.load();
  G.ui.refreshMenu(G.save.data);
  G.renderer.setAnimationLoop(G.frame);
  const fails = res.filter(l => l.startsWith('FAIL')).length;
  return `${res.length - fails}/${res.length} PASS\n` + res.join('\n');
}
