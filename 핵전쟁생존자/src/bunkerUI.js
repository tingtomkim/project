// 2부 벙커 생활 화면
import { ITEMS, ROLES, BUILDS, PLACES, RAD_MASK, RAD_FREE, GOALS, DIFFS } from './data.js';
import * as S from './shelter.js';
import { el, toast } from './dom.js';
import { sfx } from './sound.js';

const sign = v => (v > 0 ? '+' : '') + Math.round(v * 10) / 10;
export class BunkerUI {
  constructor(s, view, { onSave, onOver, onMenu }) {
    Object.assign(this, { s, view, onSave, onOver, onMenu }); this.tab = 'people';
    this.root = el(`<div class="bk"><div class="top"></div><div class="panel"><nav></nav><div class="body"></div><footer></footer></div><div class="pop"></div></div>`); this.q = k => this.root.querySelector(k);
    document.getElementById('ui').append(this.root); this.root.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) this.do(b.dataset.do, b.dataset); }); this.draw();
  }
  do(a, d) {
    const s = this.s, p = s.people.find(q => q.role === d.p);
    if (a === 'tab') { this.tab = d.v; sfx.tap(); }
    else if (a === 'menu') return this.onMenu();
    else if (a === 'job') { p.job = d.v; sfx.tap(); }
    else if (a === 'ration') { s.ration = s.ration === 'full' ? 'half' : 'full'; sfx.tap(); }
    else if (a === 'treat') S.treat(s, p, d.v) ? sfx.take() : sfx.no();
    else if (a === 'up') { if (S.upgrade(s, d.v)) { sfx.drop(); toast(`${BUILDS[d.v].name} ${s.build[d.v]}단계 완성!`, 'good'); } else sfx.no(); }
    else if (a === 'who') { this.place = d.v; sfx.tap(); }
    else if (a === 'go') { if (S.explore(s, p, this.place)) { sfx.door(); toast(`${p.name}: 다녀올게요!`, 'good'); this.place = null; } else sfx.no(); }
    else if (a === 'day') this.pass(1); else if (a === 'skip') this.pass(5);
    else if (a === 'pick') { const m = S.choose(s, +d.v); if (m === null) return sfx.no(); sfx.take(); if (m) toast(m, 'good'); }
    this.onSave(s); this.draw(); if (s.over) this.onOver(s);
  }
  pass(n) {
    const s = this.s, from = s.log.length ? s.log[0] : null; let k = 0, bad = false;
    while (k++ < n && !s.event && !s.over) { const top = s.log[0]; S.nextDay(s); const fresh = s.log.slice(0, top ? s.log.indexOf(top) : s.log.length); if (fresh.some(l => l.bad)) { bad = true; break; } }
    const news = s.log.slice(0, from ? Math.max(0, s.log.indexOf(from)) : 0).slice(0, 3).reverse(); for (const l of news) toast(l.text, l.bad ? 'bad' : '');
    bad ? sfx.bad() : sfx.day(); const c = document.createElement('div'); c.className = 'night'; c.textContent = `${s.day}일째`; this.root.append(c); setTimeout(() => c.remove(), 900);
  }
  draw() {
    const s = this.s, f = S.forecast(s), R = s.res, rad = S.radiation(s), goal = GOALS.find(g => g > s.day) || 100, n = S.home(s).length;
    this.view.sync(s);
    const left = (v, use) => use > 0 ? `${Math.floor(v / use)}일치` : '넉넉해요';
    this.q('.top').innerHTML = `<div class="day"><b>${s.day}일째</b><small>목표 ${goal}일 · ${DIFFS.find(d => d.id === s.diff).name}</small></div>
      <div class="rs"><span class="${R.water < n * 3 ? 'low' : ''}"><i>💧</i><b>${R.water}</b><small>${left(R.water, f.eat - f.water)}</small></span><span class="${R.food < n * 3 ? 'low' : ''}"><i>🥫</i><b>${R.food}</b><small>${left(R.food, f.eat - f.food)}</small></span>
      <span class="${R.power + f.power <= 0 ? 'low' : ''}"><i>🔋</i><b>${R.power}</b><small>하루 ${sign(f.power)}</small></span><span><i>⚙️</i><b>${R.parts}</b><small>부품</small></span><span><i>☢️</i><b>${rad}%</b><small>방사능</small></span></div><button class="mn" data-do="menu" aria-label="메뉴">☰</button>`;
    this.q('nav').innerHTML = [['people', '생존자'], ['build', '시설'], ['explore', '탐험'], ['log', '일지']].map(([k, t]) => `<button data-do="tab" data-v="${k}" class="${this.tab === k ? 'on' : ''}">${t}</button>`).join('');
    const body = this.q('.body'), y = this.last === this.tab ? body.scrollTop : 0; this.last = this.tab; body.innerHTML = this[this.tab](s, rad); body.scrollTop = y;
    this.q('footer').innerHTML = `<button class="ration" data-do="ration"><small>배급</small>${s.ration === 'full' ? '넉넉히' : '절반만'}</button><button class="btn ghost" data-do="skip">5일 보내기</button><button class="btn" data-do="day">하루 보내기</button>`;
    const e = s.event, E = e && S.EVENTS[e.id]; this.q('.pop').innerHTML = E && !s.over ? `<div class="modal"><div class="sheet"><div class="ico">${E.icon}</div><h2>${E.title}</h2><p>${E.text(s, e)}</p><div class="col">${E.choices.map((c, i) => `<button class="btn ${i ? 'ghost' : ''}" data-do="pick" data-v="${i}" ${c.need && !c.need(s) ? 'disabled' : ''}>${c.label}</button>`).join('')}</div></div></div>` : '';
  }
  people(s) {
    const bar = (k, t, v) => `<div class="mini ${k} ${v < 30 ? 'low' : ''}"><em>${t}</em><span><u style="width:${v}%"></u></span><b>${Math.round(v)}</b></div>`;
    const kit = `<p class="inv">${['medkit', 'meds', 'mask', 'light', 'blanket', 'radio'].map(k => `<span class="${s.res[k] ? '' : 'no'}">${ITEMS[k].icon} ${ITEMS[k].name} ${s.res[k]}</span>`).join('')}</p>`;
    return s.people.map(p => `<article><h3>${p.name}<small>${ROLES[p.role].job}</small>${p.sick ? '<mark>병</mark>' : ''}${p.hurt ? '<mark>부상</mark>' : ''}</h3>${ROLES[p.role].perk ? `<p class="perk">${ROLES[p.role].perk}</p>` : ''}
      <div class="bars">${bar('hp', '체력', p.hp)}${bar('fd', '배부름', p.food)}${bar('wt', '수분', p.water)}${bar('md', '마음', p.mind)}</div>
      ${p.away ? `<p class="away">${PLACES[p.away.place].icon} ${PLACES[p.away.place].name} 탐험 중 · ${p.away.left}일 뒤 돌아와요</p>` : `<div class="jobs">${Object.entries(S.JOBS).map(([k, t]) => `<button data-do="job" data-p="${p.role}" data-v="${k}" class="${p.job === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      ${p.sick ? `<button class="use" data-do="treat" data-p="${p.role}" data-v="meds" ${s.res.meds < 1 ? 'disabled' : ''}>💊 의약품 쓰기</button>` : ''}${p.hurt || p.hp <= 60 ? `<button class="use" data-do="treat" data-p="${p.role}" data-v="medkit" ${s.res.medkit < 1 ? 'disabled' : ''}>🧰 구급상자 쓰기</button>` : ''}`}</article>`).join('') + kit;
  }
  build(s) {
    return Object.entries(BUILDS).map(([k, b]) => { const l = s.build[k], c = b.cost[l]; return `<article class="fac"><i>${b.icon}</i><div><h3>${b.name}<small>${l}단계</small>${s.broken[k] ? '<mark>고장</mark>' : ''}</h3><p>${b.desc[l]}</p>${c === undefined ? '<p class="ok">최고 단계예요</p>' : `<p class="nx">다음: ${b.desc[l + 1]}</p>`}</div>${c === undefined ? '' : `<button class="use" data-do="up" data-v="${k}" ${s.res.parts < c ? 'disabled' : ''}>⚙️ ${c}</button>`}</article>`; }).join('') + '<p class="tip">수리를 맡은 사람은 고장 난 시설을 고치고, 고장이 없으면 고물을 분해해 부품을 얻어요. 농장을 맡으면 수확이 늘고, 발전을 맡으면 전력이 2 늘어요.</p>';
  }
  explore(s, rad) {
    const open = rad <= RAD_FREE ? '방사능이 많이 줄어 방독면 없이도 나갈 수 있어요.' : rad <= RAD_MASK ? `방독면이 있으면 나갈 수 있어요. 지금 방독면 ${s.res.mask}개.` : `아직 너무 위험해요. 방사능이 ${RAD_MASK}%까지 내려가면 방독면을 쓰고 나갈 수 있어요.`;
    return `<p class="tip">지상 방사능 <b>${rad}%</b>. ${open}${s.tip ? ' 📻 보급품 위치를 알고 있어요!' : ''}</p>` + Object.entries(PLACES).map(([k, p]) => `<article class="fac"><i>${p.icon}</i><div><h3>${p.name}<small>${p.days}일</small></h3><p>${p.loot.map(l => ITEMS[l[0]].name).join(', ')} · 위험 ${p.risk > 0.3 ? '높음' : p.risk > 0.18 ? '보통' : '낮음'}</p></div><button class="use" data-do="who" data-v="${k}" ${rad > RAD_MASK ? 'disabled' : ''}>보내기</button></article>${this.place === k ? `<div class="who">${s.people.map(q => { const no = S.canExplore(s, q); return `<button data-do="go" data-p="${q.role}" ${no ? 'disabled' : ''}>${q.name}<small>${no || `체력 ${Math.round(q.hp)}`}</small></button>`; }).join('')}</div>` : ''}`).join('');
  }
  log(s) { return `<ol class="log">${s.log.map(l => `<li class="${l.bad ? 'bad' : ''}"><b>${l.day}일</b>${l.text}</li>`).join('')}</ol>`; }
  dispose() { this.root.remove(); }
}
