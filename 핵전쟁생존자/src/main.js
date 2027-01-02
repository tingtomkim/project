import './style.css';
import * as T from 'three';
import { DIFFS, ITEMS, ESSENTIAL } from './data.js';
import { makeWorld, SIZE } from './world.js';
import { CityView } from './cityView.js';
import { City } from './city.js';
import { BunkerView } from './bunkerView.js';
import { BunkerUI } from './bunkerUI.js';
import { newShelter } from './shelter.js';
import { dispose } from './geo.js';
import { el, Input } from './dom.js';
import { sfx, unlock, toggleMute, isMuted } from './sound.js';

const SAVE = 'last-bunker-save', BEST = 'last-bunker-best';
const mem = {}, get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return mem[k] || null; } }, set = (k, v) => { mem[k] = v; try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const ui = document.getElementById('ui'), canvas = document.getElementById('gl'), low = matchMedia('(pointer:coarse)').matches;
const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.1;
const scene = new T.Scene(), camera = new T.PerspectiveCamera(45, 1, 0.5, 600), input = new Input(canvas);
const hemi = new T.HemisphereLight(0xe6e4f2, 0x6a6262, 1.9), sun = new T.DirectionalLight(0xffd6a8, 2.7); sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 1024 : 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28, near: 1, far: 110 }); scene.add(hemi, sun, sun.target);
const SKY = new T.Color(0xc9784e), HOT = new T.Color(0x9c2f1f); scene.background = SKY.clone(); scene.fog = new T.Fog(SKY.clone(), 45, 130);

let mode = 'title', world, view, city, bv, bui, blast, paused = false, clock = 0, diffId = get('last-bunker-diff') || 'normal';

function resize() {
  const W = innerWidth, H = innerHeight; let w = W, h = H;
  if (mode === 'bunker') { if (W >= 820 || W > H) w = W - Math.min(420, W * 0.5); else h = Math.round(H * 0.4); }
  gl.setPixelRatio(Math.min(devicePixelRatio, low ? 1.5 : 2)); gl.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); document.body.dataset.mode = mode;
}
addEventListener('resize', resize);
function setMode(m) { mode = m; input.on = m === 'city'; input.q.clear(); resize(); }
function clear() {
  city?.dispose(); view?.dispose(); bv?.dispose(); bui?.dispose(); if (blast) { dispose(blast.o); blast.o.removeFromParent(); } city = view = bv = bui = blast = null; ui.replaceChildren(); paused = false;
  scene.background.copy(SKY); scene.fog.color.copy(SKY); scene.fog.near = 45; scene.fog.far = 130; hemi.intensity = 1.9; sun.intensity = 2.7;
}
const newCity = d => { world = makeWorld(d); view = new CityView(world); scene.add(view.root); };

// ---------- 첫 화면 ----------
function title() {
  clear(); newCity(DIFFS[1]); setMode('title'); const save = get(SAVE), best = get(BEST) || {};
  const s = el(`<section class="title"><div class="logo"><p>핵전쟁 생존자</p><h1>LAST<br>BUNKER</h1><p class="sub">경보가 울렸어요. 물품을 챙겨 지하 벙커로 대피하고, 100일 동안 살아남으세요.</p></div>
    <div class="menu"><div class="diffs" role="radiogroup" aria-label="난이도">${DIFFS.map(d => `<button role="radio" data-d="${d.id}"><b>${d.name}</b><em>${d.min}분</em><small>${d.desc}</small>${best[d.id] ? `<u>최고 ${best[d.id]}일</u>` : ''}</button>`).join('')}</div>
    <div class="row">${save ? `<button class="btn ghost" data-a="load">이어하기 · ${save.day}일째</button>` : ''}<button class="btn" data-a="start">대피 시작</button></div>
    <div class="row sm"><button data-a="how">게임 방법</button><button data-a="mute"></button><button data-a="exit">공룡 놀이터로</button></div></div></section>`);
  const paint = () => { for (const b of s.querySelectorAll('[data-d]')) { b.classList.toggle('on', b.dataset.d === diffId); b.setAttribute('aria-checked', b.dataset.d === diffId); } s.querySelector('[data-a=mute]').textContent = isMuted() ? '소리 켜기' : '소리 끄기'; }; paint();
  s.onclick = e => {
    const b = e.target.closest('button'); if (!b) return; unlock(); sfx.tap();
    if (b.dataset.d) { diffId = b.dataset.d; set('last-bunker-diff', diffId); }
    const a = b.dataset.a; if (a === 'start') return play(); if (a === 'load') return shelter(save); if (a === 'how') how(); if (a === 'mute') toggleMute(); if (a === 'exit') location.href = new URL('../../index.html', location.href); paint();
  };
  ui.append(s);
}
function how(then) {
  const m = el(`<div class="modal"><div class="sheet how"><h2>게임 방법</h2>
    <ol><li><b>건물에 들어가</b> 노란 표시가 있는 곳을 뒤져 물품을 챙겨요.</li><li><b>배낭은 20칸</b>이에요. 노란 화살표를 따라 벙커에 짐을 내려놓고 또 다녀와요.</li><li><b>시간이 끝나기 전에</b> 벙커의 노란 원 안으로 들어가요.</li><li><b>문이 닫히면</b> 벙커 생활이 시작돼요. 30일, 60일, 100일에 도전하세요!</li></ol>
    <table><tr><th>이동</th><td>WASD·방향키</td><td>화면 누른 채 밀기</td></tr><tr><th>달리기</th><td>Shift</td><td>끝까지 밀기</td></tr><tr><th>뒤지기·담기</th><td>E</td><td>노란 버튼</td></tr><tr><th>약탈자 밀치기</th><td>스페이스</td><td>✋ 버튼</td></tr><tr><th>배낭</th><td>B</td><td>🎒 버튼</td></tr></table>
    <p>꼭 모을 물품: ${ESSENTIAL.map(k => `${ITEMS[k].icon} ${ITEMS[k].name}`).join(' · ')}</p><button class="btn">알겠어요</button></div></div>`);
  m.querySelector('.btn').onclick = () => { m.remove(); sfx.tap(); then?.(); }; ui.append(m);
}

// ---------- 1부 ----------
function play() {
  const d = DIFFS.find(q => q.id === diffId); clear(); newCity(d);
  city = new City({ world, view, diff: d, scene, camera, input, onEnd: endCity }); setMode('city');
  const b = el('<button class="pausebtn" aria-label="잠시 멈춤">Ⅱ</button>'); b.onclick = pause; ui.append(b); sfx.siren();
  if (!get('last-bunker-seen')) { paused = true; how(() => { paused = false; set('last-bunker-seen', 1); }); }
}
function pause() {
  if (paused || (mode !== 'city' && mode !== 'bunker') || ui.querySelector('.modal')) return; paused = true; input.end();
  const m = el(`<div class="modal"><div class="sheet"><h2>잠시 멈춤</h2>${mode === 'bunker' ? '<p>벙커 생활은 자동으로 저장돼요.</p>' : '<p>처음 화면으로 나가면 모은 물품이 사라져요.</p>'}<div class="col"><button class="btn" data-a="go">계속하기</button><button class="btn ghost" data-a="mute">${isMuted() ? '소리 켜기' : '소리 끄기'}</button><button class="btn ghost" data-a="out">처음 화면으로</button></div></div></div>`);
  m.onclick = e => { const a = e.target.dataset.a; if (!a) return; sfx.tap(); if (a === 'mute') { toggleMute(); e.target.textContent = isMuted() ? '소리 켜기' : '소리 끄기'; return; } m.remove(); paused = false; if (a === 'out') title(); }; ui.append(m);
}
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'city') pause(); });

function endCity(how, loot) {
  ui.replaceChildren(); if (how === 'down') return over(false, '쓰러졌어요', '체력이 다해 벙커까지 가지 못했어요. 불과 포탄을 피하고, 구급상자로 치료하세요.');
  if (how === 'safe') sfx.door(); startBlast(how, loot);
}
// ---------- 핵폭발 ----------
function startBlast(how, loot) {
  setMode('blast'); city.root.visible = false; for (const v of view.b) { v.tall.scale.y = 1; v.roof.visible = true; v.roof.position.y = 0; }
  const o = new T.Group(), ball = (c, x, y, z, r) => { const m = new T.Mesh(new T.SphereGeometry(r, 20, 14), new T.MeshBasicMaterial({ color: c, fog: false })); m.position.set(x, y, z); return m; };
  const cap = new T.Group(), stem = new T.Group(); [[0xffe9a8, 0, 0, 0, 17], [0xff9a3c, -14, -2, 3, 13], [0xff8a30, 14, -2, 3, 13], [0xf2622a, -8, 7, -4, 14], [0xf2622a, 9, 7, -4, 14], [0xffc25a, 0, -4, 9, 12], [0xc9431f, 0, 12, -8, 14]].forEach(a => cap.add(ball(...a)));
  for (let k = 0; k < 9; k++) stem.add(ball([0xffb04a, 0xe8642a, 0xffd27a][k % 3], Math.sin(k * 2) * 2.5, k * 5, Math.cos(k * 2) * 2, 7 - Math.abs(k - 4) * 0.5)); for (let k = 0; k < 12; k++) stem.add(ball(0xb8502a, Math.cos(k / 2) * 17, 2, Math.sin(k / 2) * 9, 7));
  const ring = new T.Mesh(new T.TorusGeometry(1, 0.05, 8, 64), new T.MeshBasicMaterial({ color: 0xffe7c0, transparent: true, fog: false })); ring.rotation.x = Math.PI / 2; ring.position.y = 3; o.add(cap, stem, ring); o.position.set(SIZE / 2, 0, -55); scene.add(o);
  const flash = el('<div class="flash"></div>'); ui.append(flash, el(`<div class="blasttext">${how === 'safe' ? '쿵! 벙커 문이 닫혔어요' : '벙커에 도착하지 못했어요…'}</div>`)); sfx.nuke(); navigator.vibrate?.([300, 80, 600]);
  blast = { o, cap, stem, ring, t: 0, how, loot }; scene.fog.near = 120; scene.fog.far = 420;
}
function tickBlast(dt) {
  const b = blast, t = b.t += dt, g = 1 - Math.exp(-t * 0.75); b.cap.position.y = 8 + g * 44; b.cap.scale.setScalar(0.25 + g * 1.05); b.cap.rotation.y = t * 0.15; b.stem.scale.set(0.5 + g * 0.5, 0.15 + g, 0.5 + g * 0.5);
  b.ring.scale.setScalar(1 + t * 42); b.ring.material.opacity = Math.max(0, 1 - t / 4.5);
  const k = Math.max(0, 1 - Math.abs(t - 2.6) / 1.6) * 1.6; camera.position.set(SIZE / 2 + (Math.random() - 0.5) * k, 30 + (Math.random() - 0.5) * k, SIZE * 0.72); camera.lookAt(SIZE / 2, 27, -55); const hot = Math.min(1, t / 2); scene.background.lerpColors(SKY, HOT, hot); scene.fog.color.copy(scene.background);
  sun.position.set(SIZE / 2, 60, -40); sun.target.position.set(SIZE / 2, 0, SIZE / 2); if (t < 6) return;
  const { how, loot } = b; if (how === 'safe') shelter(newShelter(diffId, loot.stash, loot.saved)); else over(false, '대피 실패', '카운트다운이 끝나기 전에 벙커의 노란 원 안으로 들어가야 해요. 다음에는 1분 전에 출발해 보세요.');
}
// ---------- 2부 ----------
function shelter(s) {
  clear(); setMode('bunker'); scene.background.set(0x8a5a42); scene.fog.near = 200; scene.fog.far = 500; hemi.intensity = 0.9; sun.intensity = 1.1; sun.position.set(-6, 16, 22); sun.target.position.set(0, 3, 0);
  bv = new BunkerView(scene); const best = () => { const b = get(BEST) || {}; if (s.day > (b[s.diff] || 0)) { b[s.diff] = s.day; set(BEST, b); } };
  bui = new BunkerUI(s, bv, { onSave: q => { set(SAVE, q.over ? null : q); best(); }, onMenu: pause, onOver: q => over(q.over.win, q.over.win ? `${q.day}일 생존 성공!` : '생존 실패', q.over.text) }); set(SAVE, s);
}
function over(win, head, text) {
  setMode(mode); win ? sfx.win() : sfx.bad(); paused = false;
  const m = el(`<div class="modal end"><div class="sheet"><div class="ico">${win ? '🌅' : '☢️'}</div><h2>${head}</h2><p>${text}</p><div class="col"><button class="btn" data-a="re">다시 도전하기</button><button class="btn ghost" data-a="home">처음 화면으로</button></div></div></div>`);
  m.onclick = e => { const a = e.target.dataset.a; if (!a) return; sfx.tap(); a === 're' ? play() : title(); }; ui.append(m); if (mode === 'city' || mode === 'blast') mode = 'over';
}

// ---------- 매 프레임 ----------
let prev = performance.now();
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.05, (now - prev) / 1000); prev = now; clock += dt;
  if (input.hit('pause')) pause();
  if (mode === 'title') {
    const a = clock * 0.05 + 0.6, c = SIZE / 2; camera.position.set(c + Math.sin(a) * 58, 30, c + Math.cos(a) * 58); camera.lookAt(c, 6, c); scene.fog.far = 190; light(c, c);
  } else if (mode === 'city') {
    if (!paused && !city.pause) { city.update(dt); if (mode === 'city') { const h = Math.max(0, 1 - city.time / Math.min(180, city.diff.min * 30)); scene.background.lerpColors(SKY, HOT, h * 0.8); scene.fog.color.copy(scene.background); light(city.camPos.x, city.camPos.z); } } else input.q.clear();
  } else if (mode === 'blast') tickBlast(dt);
  else if (mode === 'bunker' && bv) { bv.update(dt); bv.cam(camera); input.q.clear(); }
  gl.render(scene, camera);
}
function light(x, z) { const s = sun.shadow.camera.right / sun.shadow.mapSize.x * 4; x = Math.round(x / s) * s; z = Math.round(z / s) * s; sun.position.set(x - 24, 38, z + 20); sun.target.position.set(x, 0, z); }

if (location.hash === '#debug') window.LB = { get city() { return city; }, get mode() { return mode; }, get bui() { return bui; }, shelter, newShelter, play, title, gl };
document.fonts.load('44px Jua', '벙커 ABC').catch(() => {}).finally(() => { title(); requestAnimationFrame(frame); });
