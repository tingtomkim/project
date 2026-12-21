// 실제 Chrome으로 처음부터 끝까지 눌러 보는 검사: npm run test:browser
// 다른 주소를 검사하려면 URL=http://... , 사진을 남기려면 SHOTS=폴더
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { launch } from './cdp.mjs';

let server, base = process.env.URL; const S = process.env.SHOTS;
if (!base) { server = await createServer({ server: { port: 5188, host: '127.0.0.1' }, logLevel: 'error' }); await server.listen(); base = 'http://127.0.0.1:5188/'; }
const b = await launch({ width: 1280, height: 720 }); const shot = n => (S ? b.shot(`${S}/${n}.jpg`) : 0), ok = m => console.log('✔ ' + m);
const st = s => b.until(`game.state==='${s}'`), open = async () => { await b.open(base + '?debug'); await b.until('!!window.game', 30000); };
const P = e => b.ev('game.player.' + e), sleep = ms => new Promise(r => setTimeout(r, ms)), sim = s => b.ev(`for(let i=0;i<${Math.round(s * 30)};i++)game.step(1/30);1`);
try {
  await open(); await b.ev('localStorage.clear()'); await open();
  await b.click('[data-do=enter]'); await st('intro'); ok('첫 실행: 인트로 재생'); await b.click('[data-do=skip]'); await st('title'); ok('건너뛰기 → 시작 화면');
  await b.click('[data-do=start]'); await st('board1'); assert.match(await b.ev("document.querySelector('.notice').textContent"), /모두 공룡이 아닙니다.*서로 다른 계통/); assert.equal(await b.ev("document.querySelectorAll('.trio article canvas').length"), 3); ok('안내판 1: 세 그룹 그림과 문구');
  await b.click('[data-do=board2]'); await st('board2'); assert.equal(await b.ev("document.querySelectorAll('thead canvas').length"), 4); ok('안내판 2: 네 분류 비교표'); await b.click('[data-do=select]'); await st('select');
  for (const g of ['plesiosaur', 'mosasaur', 'other', 'mollusk', 'ichthyosaur']) { await b.click(`[data-do=group][data-v=${g}]`); assert.equal(await b.ev("document.querySelectorAll('.sp').length"), 15); } ok('생물 고르기: 5분류 15종씩');
  await b.click('[data-v=ophthalmosaurus]'); await b.click('[data-do=go]'); await st('play'); assert.equal(await P('species.id'), 'ophthalmosaurus'); ok('고른 생물로 시작');

  const x0 = await P('pos.x'); await b.key('keyDown', 'ArrowRight'); await b.until(`game.player.pos.x>${x0}+3`); await b.key('keyUp', 'ArrowRight'); await b.key('keyDown', 'KeyS'); await b.until('game.player.pos.y<-8'); await b.key('keyUp', 'KeyS'); ok('방향키·WASD 이동과 잠수');
  await b.key('keyDown', 'Space', ' '); await b.until('game.player.dashCd>0'); await b.key('keyUp', 'Space', ' '); await b.key('keyDown', 'KeyJ', 'j'); await b.until('game.player.biteCd>0'); await b.key('keyUp', 'KeyJ', 'j'); ok('스페이스 대시, J 물기');
  const o = await P('o2'); await sim(1); assert.ok(await P('o2') < o); await b.ev('game.player.o2=20;game.player.pos.y=-.2;game.player.vel.set(0,0,0)'); await sim(1.5); assert.ok(await P('o2') > 60); ok('산소: 물속에서 줄고 수면에서 회복');

  await b.ev(`game.fauna.clear();game.player.pos.set(-60,-6,0);(()=>{const f=game.fauna,v=game.view();for(let i=0;i<50&&!f.prey.some(p=>p.def.eat===1);i++)f.spawnSchool(0,v,true);for(const p of f.prey){const m=game.player.mouth();p.x=m.x+.1;p.y=m.y}})()`); const e0 = await b.ev('game.run.eaten'); await sim(.2); assert.ok(await b.ev('game.run.eaten') > e0); ok('입 앞의 작은 물고기 먹기');
  await b.ev('game.player.level=1;game.player.food=0;game.player.addFood(9)'); assert.equal(await P('level'), 1); await b.ev('game.player.addFood(1)'); assert.equal(await P('level'), 2); ok('먹이 10개에 레벨업');
  await b.ev("game.player.level=9;game.player.food=0;game.player.addFood(90)"); await st('evolve'); await b.until("!!document.querySelector('[data-do=evo]')"); await sleep(700); await shot('evolve'); await b.click('[data-do=evo]'); await st('play'); assert.deepEqual([await P('level'), await P('stage')], [10, 1]); ok('Lv.10 첫 번째 진화');

  await b.key('keyDown', 'Escape'); await b.key('keyUp', 'Escape'); await st('pause'); await shot('pause'); await b.click('[data-do=settings]'); await shot('settings'); await b.click('[data-do=close]'); await b.click('[data-do=dex]'); await sleep(600); await shot('dex'); await b.click('[data-v=sea]'); await sleep(600); await shot('dex-sea'); await b.click('[data-do=close]'); await b.click('[data-do=bonus]'); await st('play'); assert.ok(await b.ev('game.fauna.frenzy>0')); ok('멈춤·설정·도감·보너스 먹이');
  await b.ev('game.player.food=37;game.persist()'); await open(); await b.click('[data-do=enter]'); await st('title'); await shot('title-continue'); await b.click('[data-do=cont]'); await st('play'); assert.deepEqual([await P('level'), await P('species.id')], [10, 'ophthalmosaurus']); assert.ok(await P('food') >= 37 && await P('food') < 90); ok('새로고침 후 진행 복구');

  // 공격 생물: 부딪히면 다치고, 물면 쓰러짐
  await b.ev(`game.fauna.clear();game.player.pos.set(-60,-8,0);game.player.inv=0;game.player.hp=game.player.maxHp;game.fauna.enemyT=0;1`); await b.until('(game.fauna.enemyT=0,game.fauna.enemies.length>0)'); assert.ok(await b.ev(`(()=>{const e=game.fauna.enemies[0],p=game.player,h=p.hp=p.maxHp;p.inv=0;e.x=p.pos.x;e.y=p.pos.y;for(let i=0;i<3;i++)game.step(1/30);return p.hp<h})()`)); ok('공격 생물과 부딪히면 체력 감소');
  const k = await b.ev(`(()=>{const f=game.fauna,e=f.enemies[0],p=game.player;let n=0;while(!e.dead&&n<200){const m=p.mouth();e.x=m.x;e.y=m.y;f.bite(p);n++}return n})()`); assert.ok(k < 200); ok(`물기 ${k}번에 적 쓰러뜨림`);
  await b.ev('game.fauna.clear();game.player.inv=0;game.player.o2=0;game.player.hp=3;game.player.pos.y=-15'); await st('over'); await shot('over'); assert.match(await b.ev("document.querySelector('.over').textContent"), /레벨.*먹은 물고기.*생존 시간.*최고 기록.*다시 시작/s); ok('산소 0 → 체력 감소 → 게임 오버');
  await b.click('[data-do=revive]'); await st('play'); assert.ok(await P('hp') > 50); await b.ev('game.player.inv=0;game.player.hurt(1e9)'); await st('over'); assert.equal(await b.ev("!!document.querySelector('[data-do=revive]')"), false); await b.click('[data-do=retry]'); await st('play'); assert.equal(await P('level'), 10); ok('부활은 한 번, 다시 시작은 진화 단계 첫 레벨');
  await b.ev('game.player.level=99;game.player.setModel(9);game.player.food=0;game.player.addFood(1000)'); await st('evolve'); await b.until("!!document.querySelector('[data-do=evo]')"); assert.match(await b.ev("document.querySelector('.evo').textContent"), /최종 진화/); await b.click('[data-do=evo]'); await st('play'); assert.equal(await P('level'), 100); await b.ev('game.player.addFood(99999)'); assert.equal(await P('level'), 100); ok('Lv.100 최종 진화');

  const mem = async () => { await sleep(60); return b.ev('game.renderer.info.memory.geometries'); }; await b.ev("game.begin({species:'mosasaurus',level:1})"); await sim(1); const g0 = await mem(); for (let i = 0; i < 6; i++) { await b.ev("game.go('select')"); await sleep(150); await b.ev("game.begin({species:'mosasaurus',level:1})"); await sim(.2); } assert.ok(await mem() <= g0 + 8, '메모리 증가'); ok('화면을 오가도 메모리가 쌓이지 않음');

  // 모바일
  await b.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  for (const [w, h, n] of [[844, 390, 'land'], [390, 844, 'port']]) {
    await b.size(w, h, true); await b.ev('game.ui.touch=true;game.resize()');
    for (const s of ['title', 'board1', 'board2', 'select', 'pause', 'over']) { await b.ev(s === 'title' ? 'game.title()' : s === 'pause' || s === 'over' ? `game.begin({species:'elasmosaurus',level:25,food:70});game.go('${s}')` : `game.go('${s}')`); await sleep(250); const btn = { title: '[data-do=start]', board1: '[data-do=board2]', board2: '[data-do=select]', select: '[data-do=go]', pause: '[data-do=resume]', over: '[data-do=retry]' }[s]; const r = await b.ev(`(()=>{const e=document.querySelector('${btn}'),r=e.getBoundingClientRect();return [r.left>=0,r.right<=innerWidth,r.top>=0,r.bottom<=innerHeight,e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))]})()`); await shot(`${n}-${s}`); assert.ok(r.every(Boolean), `${n} ${s} 버튼이 화면 밖: ${r}`); }
    await b.ev("game.begin({species:'elasmosaurus',level:25,food:70})"); await sleep(200); const X = await P('pos.x'), T = (type, pts) => b.send('Input.dispatchTouchEvent', { type, touchPoints: pts }); await T('touchStart', [{ x: 100, y: h - 100, id: 1 }]); await T('touchMove', [{ x: 160, y: h - 100, id: 1 }]); await b.until(`game.player.pos.x>${X}+2`);
    const d = await b.ev("(()=>{const r=document.querySelector('#bDash').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()"); await T('touchStart', [{ x: 160, y: h - 100, id: 1 }, { x: d[0], y: d[1], id: 2 }]); await b.until('game.player.dashCd>0'); await shot(`${n}-play`); await T('touchEnd', []); await b.until('game.input.stick.x===0'); ok(`모바일 ${n === 'land' ? '가로' : '세로'}: 버튼 위치, 조이스틱과 대시 동시 터치`);
  }
  const bad = b.logs.filter(l => /^(EXC|error)/.test(l)); assert.deepEqual(bad, []); ok('콘솔 오류 없음'); console.log('\n모든 검사 통과');
} catch (e) { console.error('\n✘ ' + e.stack + '\n' + b.logs.filter(l => !l.includes('[vite]')).slice(-8).join('\n')); process.exitCode = 1; }
await b.close(); await server?.close();
