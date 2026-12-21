// 화면(HTML) 담당. 게임 로직은 Game의 함수만 부르고, 여기서는 그리기와 버튼만 다룹니다.
import { CONFIG } from '../data/config.js';
import { GROUPS, SPECIES, speciesById } from '../data/species.js';
import { STAGES } from '../data/levels.js';
import { PREY, ENEMIES } from '../data/fauna.js';
import { BOARD1, BOARD2 } from '../data/boards.js';
import { createSpecies, createFauna } from '../creatures/factory.js';
import { needsAd } from '../services/ads.js';

const $ = (s, r = document) => r.querySelector(s), el = (h) => { const d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstElementChild; };
const time = s => `${Math.floor(s / 60)}분 ${String(Math.floor(s % 60)).padStart(2, '0')}초`, nf = n => Math.floor(n).toLocaleString('ko-KR');
export const stageName = (sp, st) => `${STAGES[st].title} ${sp.name}`;
const ICON = {
  heart: '<svg viewBox="0 0 24 24"><path fill="#ff6f7d" d="M12 21C5 15.5 2 12 2 8a5.200 5.200 0 0 1 10-2 5.200 5.200 0 0 1 10 2c0 4-3 7.500-10 13z"/><path fill="#fff" opacity=".7" d="M6 6.500c.8-1 2-1.300 3-.8-1.500.3-2.600 1.300-3 3-.5-.6-.5-1.500 0-2.200z"/></svg>',
  air: '<svg viewBox="0 0 24 24"><g fill="none" stroke="#8ff0ff" stroke-width="2"><circle cx="9" cy="14" r="6.500"/><circle cx="18" cy="6.500" r="3.500"/></g><circle cx="7" cy="11.500" r="1.600" fill="#fff"/></svg>',
  fish: '<svg viewBox="0 0 24 24"><path fill="#ffd257" d="M2 12c4-6 11-7 16-1l4-4v10l-4-4c-5 6-12 5-16-1z"/><circle cx="7.500" cy="11" r="1.300" fill="#22384a"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><g fill="none" stroke="#bfe9ff" stroke-width="2.400" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.500 2"/></g></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="#fff"><rect x="5" y="4" width="5" height="16" rx="2"/><rect x="14" y="4" width="5" height="16" rx="2"/></svg>',
  bite: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M2 5h20c0 4-2 6-4 6l-2-3-2 3-2-3-2 3-2-3-2 3C4 11 2 9 2 5zM3 19h18c0-3-2-5-3.500-5l-2 2.500-2-2.500-1.500 2.500L10.500 14l-2 2.500-2-2.500C5 14 3 16 3 19z"/></svg>',
  dash: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5l7 7-7 7M13 5l7 7-7 7"/></svg>',
};

export class UI {
  constructor(root, game) {
    this.g = game; this.root = root; this.live = []; this.queue = []; this.panel = null; this.t = 0; this.cacheHud = {}; this.sel = { group: speciesById(game.save.data.species).group, id: game.save.data.species };
    root.innerHTML = `<div id="fade"></div><div id="hurt"></div><div id="floats"></div><div id="screen"></div>
<div id="hud" hidden>
  <div class="me"><canvas id="face" width="168" height="168"></canvas><b id="lv"></b></div>
  <div class="bars"><div class="nm" id="nm"></div><div class="bar hp">${ICON.heart}<i><u id="hp"></u></i><span id="hpt"></span></div><div class="bar o2" id="o2b">${ICON.air}<i><u id="o2"></u></i><span id="o2t"></span></div></div>
  <div class="stat"><span>${ICON.fish}<b id="eat"></b></span><span>${ICON.clock}<b id="tm"></b></span><button id="pz" aria-label="잠시 멈춤">${ICON.pause}</button></div>
  <div class="xp"><i><u id="xp"></u></i><span id="xpt"></span></div><div id="combo"></div><div id="upward" hidden>▲ 수면</div>
</div>
<div id="pad" hidden><div id="stick"><i></i></div><button id="bBite" aria-label="물기">${ICON.bite}<span>물기</span></button><button id="bDash" aria-label="대시">${ICON.dash}<span>대시</span></button></div>
<div id="toasts"></div><div id="cap"></div><div id="panel"></div>`;
    this.scr = $('#screen'); this.panelEl = $('#panel'); $('#pz').onclick = () => { this.g.sound.click(); this.g.pause(); };
    root.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) { this.g.sound.unlock(); this.g.sound.click(); this.act(b.dataset.do, b); } });
    root.addEventListener('contextmenu', e => e.preventDefault()); this.stick(); this.touch = game.mobile; addEventListener('touchstart', () => { if (!this.touch) { this.touch = true; this.pad(); } }, { passive: true });
  }

  // ── 화면 바꾸기
  show(s) {
    this.state = s; this.clearLive(); this.closePanel(); this.scr.className = s; this.scr.innerHTML = this['html_' + s]?.() || ''; this.opaque = ['board1', 'board2', 'select'].includes(s); $('#hud').hidden = !['play', 'evolve', 'pause'].includes(s); this.pad(); this['init_' + s]?.(); this.scr.scrollTop = 0; $('#hurt').className = '';
    if (s === 'play') { this.cacheHud = {}; this.face(); this.hud(); }
    if (s !== 'intro') this.fade(0);
  }
  pad() { $('#pad').hidden = !(this.touch && this.state === 'play'); }
  act(a, b) {
    const g = this.g, S = g.save.data;
    ({
      enter: () => g.enter(), skip: () => g.skipIntro(), start: () => g.go('board1'), intro: () => g.playIntro(), cont: () => g.resume(), board2: () => g.go('board2'), back1: () => g.go('board1'), select: () => g.go('select'), title: () => { g.persist(); g.title(); },
      group: () => { this.sel.group = b.dataset.v; this.pickFirst(); this.fillGrid(); }, pick: () => this.pick(b.dataset.v), go: () => g.newGame(this.sel.id), resume: () => g.unpause(), evo: () => g.endEvolve(),
      retry: () => g.retry(false), fresh: () => g.retry(true), change: () => { g.persist(); g.hidePlayer(); g.go('select'); }, revive: () => g.revive(), bonus: () => g.bonusFeed(),
      dex: () => this.openDex('mine'), dextab: () => this.openDex(b.dataset.v), settings: () => this.openSettings(), close: () => this.closePanel(), shake: () => { S.settings.shake = !S.settings.shake; g.save.write(); this.openSettings(); }, tags: () => { S.settings.tags = !S.settings.tags; g.save.write(); this.openSettings(); },
      reset: () => { this.sure ? (this.sure = false, g.save.reset(), g.run = null, g.title()) : (this.sure = true, b.textContent = '한 번 더 누르면 모두 지워져요'); },
    })[a]?.();
  }
  key(e) { // 메뉴에서 쓰는 키
    const s = this.state, ok = e.code === 'Enter' || e.code === 'Space'; if (e.repeat) return false;
    if (this.panel) { if (e.code === 'Escape') { this.closePanel(); return true; } return false; }
    if (e.code === 'Escape' || e.code === 'KeyP') { if (s === 'play') { this.g.pause(); return true; } if (s === 'pause') { this.g.unpause(); return true; } if (s === 'intro') { this.g.skipIntro(); return true; } }
    if (ok && document.activeElement?.tagName !== 'BUTTON') { const b = $('.main', this.scr); if (b && !b.disabled && s !== 'play') { b.click(); return true; } } return false;
  }

  // ── 살아 움직이는 생물 그림
  clearLive() { for (const l of this.live) if (!l.shared) l.c.dispose(!!l.keep); this.live = []; this.queue = []; }
  addLive(canvas, c, o = {}) { this.live.push({ canvas, c, ...o }); }
  thumb(canvas, make, o = {}) { this.queue.push({ canvas, make, o }); }
  frame(dt) {
    this.t += dt; for (const l of this.live) { l.c.update(dt, { speed: .45 }); this.g.studio.draw(l.c, l.canvas, { yaw: l.yaw ?? (-.45 + Math.sin(this.t * .7) * .22), zoom: l.zoom || 1 }); }
    const end = performance.now() + 9; // 작은 그림은 화면이 멈추지 않게 조금씩 그림
    while (this.queue.length && performance.now() < end) { const { canvas, make, o } = this.queue.shift(); if (!canvas.isConnected) continue; const c = make(); for (let i = 0; i < 4; i++) c.update(.1, { speed: .5 }); this.g.studio.draw(c, canvas, o); c.dispose(!!o.keep); }
  }

  // ── 첫 화면·인트로·제목
  html_gate() { return `<button class="gatebtn main" data-do="enter"><h1>ABYSS EVOLUTION</h1><p>심해의 진화</p><b>눌러서 시작</b><small>소리를 켜면 더 재미있어요</small></button>`; }
  html_intro() { return '<button class="skip main" data-do="skip">건너뛰기 ▶▶</button>'; }
  html_title() {
    const r = this.g.save.data.run, b = this.g.save.data.best;
    return `<div class="logo"><h1>ABYSS<br>EVOLUTION</h1><p>심해의 진화</p></div><div class="menu">${r ? `<button class="btn gold main" data-do="cont">이어하기<small>${speciesById(r.species).name} Lv.${r.level}</small></button><button class="btn" data-do="start">새로 시작</button>` : '<button class="btn gold main" data-do="start">게임 시작</button>'}<div class="row"><button class="btn sm" data-do="dex">도감</button><button class="btn sm" data-do="settings">설정</button><button class="btn sm" data-do="intro">인트로</button></div><p class="best">최고 기록 Lv.${b.level} · 먹은 물고기 ${nf(b.eaten)}마리</p></div>`;
  }
  caption(t) { const c = $('#cap'); c.classList.remove('on'); void c.offsetWidth; c.textContent = t; if (t) c.classList.add('on'); }
  fade(v) { $('#fade').style.opacity = v; }

  // ── 안내판
  html_board1() { return `<div class="board"><h2>${BOARD1.title}</h2><div class="trio">${BOARD1.groups.map((g, i) => `<article><canvas width="620" height="320" data-i="${i}"></canvas><h3>${g.name}<small>${g.latin}</small></h3><ul>${g.points.map(p => `<li>${p}</li>`).join('')}</ul></article>`).join('')}</div><p class="notice"><b>${BOARD1.notice}</b><span>${BOARD1.notice2}</span></p><button class="btn gold main" data-do="board2">확인</button></div>`; }
  init_board1() { BOARD1.groups.forEach((g, i) => this.addLive($(`canvas[data-i="${i}"]`), createSpecies(g.species, 4))); }
  html_board2() { return `<div class="board"><h2>${BOARD2.title}</h2><div class="tbl"><table><thead><tr><th></th>${BOARD2.cols.map((c, i) => `<th><canvas width="360" height="170" data-i="${i}"></canvas>${c.name}</th>`).join('')}</tr></thead><tbody>${BOARD2.rows.map(([h, ...c]) => `<tr><th>${h}</th>${c.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="foot"><span class="swipe">◀ 표를 옆으로 밀어 보세요 ▶</span>${BOARD2.note}</p><div class="row"><button class="btn" data-do="back1">이전</button><button class="btn gold main" data-do="select">확인</button></div></div>`; }
  init_board2() { BOARD2.cols.forEach((g, i) => this.addLive($(`canvas[data-i="${i}"]`), createSpecies(g.species, 4))); }

  // ── 생물 고르기
  html_select() { return `<div class="pickwrap"><header><button class="btn sm" data-do="title">처음으로</button><h2>함께할 고대 생물을 골라요</h2></header><nav>${Object.entries(GROUPS).map(([k, g]) => `<button data-do="group" data-v="${k}" style="--c:${g.color}">${g.name}</button>`).join('')}</nav><section class="info"><canvas id="big" width="900" height="520"></canvas><div id="sinfo"></div></section><section class="grid" id="grid"></section></div>`; }
  init_select() { this.fillGrid(); }
  pickFirst() { if (speciesById(this.sel.id).group !== this.sel.group) this.sel.id = SPECIES.find(s => s.group === this.sel.group).id; }
  fillGrid() {
    this.queue = []; for (const b of this.scr.querySelectorAll('nav button')) b.classList.toggle('on', b.dataset.v === this.sel.group); const list = SPECIES.filter(s => s.group === this.sel.group), grid = $('#grid');
    grid.style.setProperty('--c', GROUPS[this.sel.group].color); grid.innerHTML = list.map(s => `<button class="sp" data-do="pick" data-v="${s.id}"><canvas width="260" height="160"></canvas><b>${s.name}</b></button>`).join(''); grid.scrollTop = 0;
    list.forEach((s, i) => this.thumb(grid.children[i].firstElementChild, () => createSpecies(s.id, 4))); this.pick(this.sel.id);
  }
  pick(id) {
    this.sel.id = id; const s = speciesById(id), g = GROUPS[s.group], seen = this.g.save.data.dex.stages[id]; for (const l of this.live) l.c.dispose(); this.live = []; for (const b of this.scr.querySelectorAll('.sp')) b.classList.toggle('on', b.dataset.v === id);
    this.addLive($('#big'), createSpecies(id, 0), { zoom: 1.05 });
    $('#sinfo').innerHTML = `<h3>${s.name}</h3><p class="lat">${s.latin} · ${g.name}</p><p>${s.desc}</p><p class="trait" style="--c:${g.color}"><b>${g.trait}</b> ${g.traitDesc}</p><p class="lat">${seen === undefined ? '아직 키워 보지 않았어요' : `최고 진화: ${seen + 1}단계`}</p><button class="btn gold main" data-do="go">이 생물로 시작</button>`;
  }

  // ── 게임 중
  face() { if (this.g.player.creature) this.thumb($('#face'), () => createSpecies(this.g.player.species.id, this.g.player.stage), { zoom: 1.15, yaw: -.7 }); }
  hud() {
    const p = this.g.player, r = this.g.run, c = this.cacheHud, set = (k, v, f) => { if (c[k] !== v) { c[k] = v; f(v); } }, w = (id, v) => set(id, Math.round(v * 200) / 2, x => { $('#' + id).style.width = x + '%'; });
    w('hp', p.hp / p.maxHp); w('o2', p.o2 / p.maxO2); w('xp', p.level >= CONFIG.maxLevel ? 1 : p.food / p.need); set('hpt', Math.max(0, Math.ceil(p.hp)), v => { $('#hpt').textContent = v; }); set('o2t', Math.ceil(p.o2 / p.maxO2 * 100), v => { $('#o2t').textContent = v + '%'; });
    set('lv', p.level, v => { $('#lv').textContent = v; $('#nm').textContent = `Lv.${v} ${p.species.name}`; }); set('eat', r.eaten, v => { $('#eat').textContent = nf(v); }); set('tm', Math.floor(r.time), v => { $('#tm').textContent = `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`; });
    set('xpt', p.level >= CONFIG.maxLevel ? '최고 레벨!' : `먹이 ${Math.floor(p.food)} / ${p.need}`, v => { $('#xpt').textContent = v; }); const low = p.o2 < p.maxO2 * .25; set('low', low, v => { $('#o2b').classList.toggle('low', v); $('#hurt').classList.toggle('air', v); $('#upward').hidden = !v; });
    set('dcd', p.dashCd > 0, v => $('#bDash').classList.toggle('cd', v));
  }
  float(text, x, y, cls) { const f = $('#floats'); if (f.childElementCount > 22) f.firstElementChild.remove(); const [sx, sy] = this.g.toScreen(x, y), e = el(`<b class="${cls || ''}"></b>`); e.textContent = text; e.style.left = sx + 'px'; e.style.top = sy + 'px'; f.append(e); e.addEventListener('animationend', () => e.remove()); }
  toast(t, cls = '', ms = 2600) { const e = el(`<div class="toast ${cls}"></div>`); e.textContent = t; const box = $('#toasts'); while (box.childElementCount > 1) box.firstElementChild.remove(); box.append(e); setTimeout(() => e.remove(), ms); }
  combo(n, k) { const c = $('#combo'); c.innerHTML = `<b>${n} 콤보</b>먹이 ×${k.toFixed(1)}`; c.classList.remove('on'); void c.offsetWidth; c.classList.add('on'); }
  flashHurt() { const h = $('#hurt'); h.classList.remove('hit'); void h.offsetWidth; h.classList.add('hit'); }
  levelUp(lv) { const e = el(`<div class="lvup"><span>레벨 업!</span><b>Lv.${lv}</b></div>`); $('#toasts').append(e); setTimeout(() => e.remove(), 1700); }
  tutorial() {
    const k = !this.touch, list = [[k ? '방향키나 WASD로 헤엄쳐요' : '왼쪽 조이스틱으로 헤엄쳐요', 1], ['작은 물고기에 다가가면 저절로 먹어요', 6], ['산소가 줄면 수면으로 올라가 숨을 쉬어요', 12], [k ? '스페이스바는 대시, J키는 물기 공격!' : '오른쪽 버튼은 대시와 물기 공격!', 18]], run = this.g.run;
    for (const [t, s] of list) setTimeout(() => { if (this.g.state === 'play' && this.g.run === run) this.toast(t, '', 4600); }, s * 1000);
  }
  html_evolve() { return ''; }
  evolved(st, lv) {
    const sp = this.g.player.species, last = lv >= CONFIG.maxLevel; this.scr.innerHTML = `<div class="evo"><p>${last ? '최종 진화 완성!' : `${st + 1}단계 진화!`}</p><h2>${stageName(sp, st)}</h2><small>${last ? '레벨 100, 바다의 전설이 되었어요' : '몸집이 커지고 더 큰 먹이를 먹을 수 있어요'}</small><button class="btn gold main" data-do="evo">계속하기</button></div>`; this.face(); this.hud();
  }
  html_pause() { const cd = Math.ceil(this.g.bonusCd); return `<div class="box"><h2>잠시 멈춤</h2><button class="btn gold main" data-do="resume">계속하기</button><button class="btn" data-do="bonus" ${cd > 0 ? 'disabled' : ''}>${cd > 0 ? `보너스 먹이 (${cd}초 뒤)` : `${needsAd() ? '광고 보고 ' : ''}보너스 먹이 부르기`}</button><div class="row"><button class="btn sm" data-do="dex">도감</button><button class="btn sm" data-do="settings">설정</button></div><button class="btn sm" data-do="title">저장하고 처음으로</button></div>`; }
  html_over() {
    const g = this.g, r = g.run, b = g.save.data.best, again = g.restartRun(r).level;
    return `<div class="box over"><h2>게임 오버</h2><canvas id="oc" width="420" height="220"></canvas><dl><div><dt>레벨</dt><dd>Lv.${r.level}</dd></div><div><dt>먹은 물고기</dt><dd>${nf(r.eaten)}마리</dd></div><div><dt>생존 시간</dt><dd>${time(r.time)}</dd></div><div class="rec"><dt>최고 기록</dt><dd>Lv.${b.level} · ${nf(b.eaten)}마리 · ${time(b.time)}</dd></div></dl>${r.revives < CONFIG.revivePerRun ? `<button class="btn gold" data-do="revive">${needsAd() ? '광고 보고 부활하기' : '부활하기 (한 판에 한 번)'}</button>` : ''}<button class="btn main" data-do="retry">다시 시작${again > 1 ? ` (Lv.${again}부터)` : ''}</button><div class="row">${again > 1 ? '<button class="btn sm" data-do="fresh">Lv.1부터</button>' : ''}<button class="btn sm" data-do="change">생물 바꾸기</button><button class="btn sm" data-do="title">처음으로</button></div></div>`;
  }
  init_over() { this.thumb($('#oc'), () => createSpecies(this.g.run.species, this.g.player.stage)); }

  // ── 도감·설정
  open(name, html) { this.panel = name; this.panelEl.innerHTML = html; this.panelEl.className = 'on'; }
  closePanel() { if (!this.panel) return; this.panel = null; this.sure = false; this.panelEl.className = ''; this.panelEl.innerHTML = ''; this.queue = []; if (this.state === 'play') this.face(); }
  openDex(tab) {
    const D = this.g.save.data.dex, mine = Object.keys(D.stages), n = mine.length; this.queue = [];
    const head = `<header><h2>도감</h2><nav><button data-do="dextab" data-v="mine" class="${tab === 'mine' ? 'on' : ''}">내 고대 생물 ${n}/${SPECIES.length}</button><button data-do="dextab" data-v="sea" class="${tab === 'sea' ? 'on' : ''}">바다 생물</button></nav><button class="btn sm" data-do="close">닫기</button></header>`;
    if (tab === 'sea') {
      const all = [...PREY, ...ENEMIES]; this.open('dex', `<div class="dex">${head}<div class="sea">${all.map(d => { const c = D.fauna[d.id]; return `<article class="${c ? '' : 'no'}"><canvas width="300" height="180"></canvas><b>${c ? d.name : '???'}</b><small>${d.ai ? '공격 생물' : '먹이'} · ${d.eat > 10 ? '물어서 쓰러뜨리기' : `Lv.${Math.max(1, (d.eat - 1) * 10)}부터 먹기`}</small><small>${c ? `${nf(c)}마리 먹음` : '아직 먹지 못했어요'}</small></article>`; }).join('')}</div></div>`);
      all.forEach((d, i) => this.thumb(this.panelEl.querySelectorAll('canvas')[i], () => createFauna(d), { dark: !D.fauna[d.id], keep: true }));
    } else {
      const ids = n ? mine : [this.g.save.data.species]; this.open('dex', `<div class="dex">${head}<div class="mine">${ids.map(id => { const s = speciesById(id), m = D.stages[id] ?? -1; return `<article><h3>${s.name}<small>${s.latin} · ${s.desc}</small></h3><div>${STAGES.map((x, i) => `<figure><canvas width="240" height="150"></canvas>${i <= m ? `${i + 1}단계` : `Lv.${i * 10 || 1}`}</figure>`).join('')}</div></article>`; }).join('')}<p class="foot">키워 본 생물의 10단계 진화가 여기에 모여요. 검은 그림은 아직 만나지 못한 모습이에요.</p></div></div>`);
      const cv = this.panelEl.querySelectorAll('canvas'); let k = 0; for (const id of ids) for (let i = 0; i < 10; i++) { const st = i; this.thumb(cv[k++], () => createSpecies(id, st), { dark: st > (D.stages[id] ?? -1) }); }
    }
  }
  openSettings() {
    const s = this.g.save.data.settings; this.sure = false; const on = v => (v ? '켜짐' : '꺼짐');
    this.open('settings', `<div class="box"><h2>설정</h2><label>배경음악<input type="range" min="0" max="1" step=".05" value="${s.music}" data-k="music"></label><label>효과음<input type="range" min="0" max="1" step=".05" value="${s.sfx}" data-k="sfx"></label><div class="opt">화면 흔들림<button class="btn sm" data-do="shake">${on(s.shake)}</button></div><div class="opt">적 안내 글자<button class="btn sm" data-do="tags">${on(s.tags)}</button></div><p class="foot">PC: 방향키·WASD 이동, 스페이스 대시, J 물기, Esc 멈춤</p>${this.state === 'title' ? '<button class="btn sm red" data-do="reset">저장 기록 지우기</button>' : ''}<button class="btn gold" data-do="close">닫기</button></div>`);
    for (const i of this.panelEl.querySelectorAll('input')) i.oninput = () => { s[i.dataset.k] = +i.value; this.g.sound.apply(); this.g.save.write(); };
  }

  // ── 모바일 조이스틱: 왼쪽 절반 어디를 눌러도 그 자리에 나타남
  stick() {
    const pad = $('#pad'), st = $('#stick'), nub = st.firstElementChild, I = this.g.input, hold = (b, down, up) => { b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); b.classList.add('on'); down(); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => { b.classList.remove('on'); up?.(); }); };
    let id = null, ox = 0, oy = 0; const R = 56, move = e => { let x = e.clientX - ox, y = e.clientY - oy; const l = Math.hypot(x, y), k = l > R ? R / l : 1; nub.style.transform = `translate(${x * k}px,${y * k}px)`; const m = Math.min(1, l / R), a = m < .16 ? 0 : 1; I.stick.x = l ? x / l * m * a : 0; I.stick.y = l ? -y / l * m * a : 0; };
    const end = e => { if (e.pointerId !== id) return; id = null; I.stick.x = I.stick.y = 0; nub.style.transform = ''; st.style.left = st.style.top = ''; st.classList.remove('on'); };
    pad.addEventListener('pointerdown', e => { if (id !== null || e.clientX > innerWidth * .6) return; id = e.pointerId; pad.setPointerCapture(id); ox = e.clientX; oy = e.clientY; st.style.left = ox + 'px'; st.style.top = oy + 'px'; st.classList.add('on'); move(e); });
    pad.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); }); pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);
    hold($('#bDash'), () => { I.dash = true; }); hold($('#bBite'), () => { I.bite = true; I.biteHeld = true; }, () => { I.biteHeld = false; });
  }
}
