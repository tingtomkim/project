import { bgm, sfx } from '../audio/AudioManager';
import { REGIONS, regionOf } from '../data/board';
import { caseById } from '../data/cases';
import { DIFF, EVENTS } from '../data/config';
import { dinoById } from '../data/dinos';
import { ACC, badges, colorHex, traitById, type Suspect } from '../data/traits';
import type { Ev, Found, Game, Status } from '../game/Game';
import { STATUS_ICON, STATUS_NAME, type BoardScene } from '../scenes/BoardScene';
import { persist, save } from '../save/SaveManager';
import { thumb } from './Thumbs';

const wait = (s: number) => new Promise<void>(r => setTimeout(r, s * 1000));
export const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
export const look = (s: Suspect) => ({ ...s.acc, mud: s.mud });
/** 카드 아래 특징 아이콘 */
export function chips(s: Suspect) {
  const d = dinoById(s.dino);
  return `<span class="chip diet ${d.diet}">${d.diet === 'carn' ? '🍖 육식' : '🌿 초식'}</span><span class="chip"><i class="sw" style="background:${colorHex(d.colorName)}"></i>${d.colorName}</span>` +
    badges(s).map(t => `<span class="chip">${t.icon} ${t.name}</span>`).join('');
}
const clueText = (g: Game, k: number) => { const c = g.c.clues[k], t = traitById(c.trait); return { t, yes: c.yes, line: c.yes ? t.yes : t.no }; };

export interface PlayHost { win(g: Game): void; lose(g: Game): void; pause(): void; save(g: Game): void }
/** 친구와 함께하기: 내 차례인지, 행동 보내기, 탐정마다 맡은 친구 이름 */
export interface PlayNet { mine(): boolean; send(m: Record<string, unknown>): void; names: string[] }

/** 게임 화면: 버튼 → 규칙(Game) → 연출(BoardScene) → 화면 갱신 */
export class Play {
  el: HTMLElement; busy = false; private accusing = false; private shown = new Set<string>(); private tense = false;
  private queue: Promise<void> = Promise.resolve();
  constructor(private root: HTMLElement, public g: Game, private sc: BoardScene, private host: PlayHost, private net?: PlayNet) {
    const cs = caseById(g.c.type);
    this.el = document.createElement('div'); this.el.className = 'hud';
    this.el.innerHTML = `
      <header class="bar">
        <button class="ib" data-a="pause" aria-label="일시정지">⏸</button>
        <div class="case"><span>${cs.icon}</span><b>${cs.title}</b><small>${DIFF[g.diff].name}</small></div>
        <div class="turns"><div class="tl">⏳ 남은 턴 <b class="left"></b></div><div class="track"><i></i><span class="th">🦹</span><span class="ex">🎈</span></div></div>
        <button class="clues" data-a="clues">🔎 단서 <b class="cc"></b></button>
      </header>
      <aside class="side"><div class="found"></div><button class="remain" data-a="board">🦕 남은 용의자 <b></b>마리</button></aside>
      <div class="msg"></div>
      <div class="tools"><button class="ib" data-a="view" aria-label="전체 보기">🗺️</button><button class="ib it" data-a="reroll" title="황금 주사위">🎲<small>다시</small></button><button class="ib it" data-a="hint" title="탐정 수첩">📒<small>수첩</small></button></div>
      <footer class="acts">
        <button class="act" data-a="board">📋<span>추리판</span></button>
        <button class="act main" data-a="roll">🎲<span>주사위</span></button>
        <button class="act main gold" data-a="inv" hidden>🔍<span>조사하기</span></button>
        <button class="act" data-a="skip" hidden>⏭<span>지나가기</span></button>
        <button class="act red" data-a="accuse">👉<span>범인 지목</span></button>
      </footer>
      <div class="pop" hidden></div><div class="coach" hidden></div>`;
    root.append(this.el);
    this.el.addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a]'); if (b && !b.hasAttribute('disabled')) { sfx('ui'); this.act(b.dataset.a!, b); } });
    sc.onTap = p => { if (p.tile !== undefined) this.moveTo(p.tile); else if (p.suspect !== undefined && !this.popOpen) this.detail(p.suspect); };
    this.update();
  }
  get popOpen() { return !this.$('.pop').hidden; }
  $<T extends HTMLElement = HTMLElement>(s: string) { return this.el.querySelector<T>(s)!; }
  dispose() { this.el.remove(); this.net = undefined; }
  /** 친구가 한 행동을 내 화면에서도 똑같이 (차례대로) 재생한다 */
  remote(m: Record<string, any>) {
    this.queue = this.queue.then(async () => {
      if (!this.net) return;
      const g = this.g, x = Number(m.x) || 0;
      switch (m.a) {
        case 'roll': await this.roll(!!m.again, x); break;
        case 'move': await this.moveTo(Number(m.tile), true); break;
        case 'inv': await this.investigate(x); break;
        case 'skip': if (g.phase === 'act') { const t = g.turn; g.skip(); await this.after(t); } break;
        case 'accuse': await this.accuse(Number(m.i), true); break;
        case 'hint': this.hint(x); break;
        case 'st': g.setStatus(Number(m.i), m.s as Status); this.update(); break;
        case 'auto': g.auto = !!m.v; if (g.auto) this.sc.cheer(g.applyAuto()); this.update(); break;
      }
    }).catch(e => console.warn(e));
  }
  /** 친구와 함께할 때 내 차례가 아니면 막는다 */
  private notMine() { if (!this.net || this.net.mine()) return false; this.banner(`${this.net.names[this.g.cur] ?? '친구'}의 차례예요. 기다려 주세요!`); return true; }
  private hint(x?: number) {
    const local = x === undefined; if (local) { x = Math.random(); this.net?.send({ a: 'hint', x }); }
    const i = this.g.useHint(() => x!); if (i === undefined) return;
    sfx('event'); this.sc.cheer([i]); this.popup(`<div class="evt"><div class="ei">📒</div><h3>탐정 수첩</h3><img src="${thumb(this.g.c.suspects[i].dino, look(this.g.c.suspects[i]))}" alt=""><p><b>${this.name(i)}</b>는 범인이 아니에요!</p><button class="btn big" data-p="ok">좋아요</button></div>`);
    this.onPop = k => { if (k === 'ok') this.closePop(); };
    this.update(); this.host.save(this.g);
  }

  /** 화면 숫자·버튼 갱신 */
  update() {
    const g = this.g, K = g.c.clues.length, me = g.me;
    this.$('.left').textContent = String(g.left); this.$('.cc').textContent = `${g.found.length}/${K}`;
    this.$('.track i').style.width = (g.turn / g.turnsMax * 100) + '%'; this.$('.th').style.left = `calc(${(g.turn / g.turnsMax * 100).toFixed(1)}% - 14px)`;
    this.$('.turns').classList.toggle('hot', g.left <= 3 && g.phase !== 'over');
    this.$('.remain b').textContent = String(g.status.filter(s => s !== 'not').length);
    this.$('.found').innerHTML = g.found.map(k => { const c = clueText(g, k); return `<div class="fc ${c.yes ? 'y' : 'n'}" title="${esc(c.line)}">${c.t.icon}<b>${c.yes ? '⭕' : '❌'}</b></div>`; }).join('') + Array(K - g.found.length).fill('<div class="fc q">?</div>').join('');
    const act = g.phase === 'act', canRoll = g.phase === 'roll' && !this.busy;
    this.$('[data-a=roll]').hidden = act; this.$('[data-a=inv]').hidden = !act; this.$('[data-a=skip]').hidden = !act;
    this.$('[data-a=roll]').toggleAttribute('disabled', !canRoll);
    this.$('[data-a=reroll]').hidden = !(g.items.reroll && g.phase === 'move' && !this.busy);
    this.$('[data-a=hint]').hidden = !g.items.hint || g.phase === 'over';
    this.$('[data-a=accuse]').toggleAttribute('disabled', this.busy || g.phase === 'over');
    this.$('[data-a=view]').classList.toggle('on', this.sc.overview);
    const who = this.net ? (this.net.mine() ? '내' : this.net.names[g.cur] ?? '친구') : g.players.length > 1 ? `탐정 ${g.cur + 1}` : '탐정';
    if (this.net && !this.net.mine() && g.phase !== 'over') { this.msg(`${who}의 차례예요${g.phase === 'move' ? ` · 🎲 ${g.roll}` : ''} — 함께 지켜봐요 👀`); this.sc.refresh(); return; }
    this.msg(g.phase === 'roll' ? `${who}의 차례! 🎲 주사위를 굴려요` : g.phase === 'move' ? `🎲 ${g.roll}! 반짝이는 칸을 눌러 이동해요` : act ? `${REGIONS[regionOf(me.tile)].icon} ${REGIONS[regionOf(me.tile)].name}의 조사 지점이에요!` : '');
    this.sc.refresh();
  }
  msg(s: string) { const m = this.$('.msg'); m.textContent = s; m.hidden = !s; }

  private act(a: string, b: HTMLElement) {
    if (a === 'pause') return this.host.pause();
    if (a === 'board') return this.boardPanel(false);
    if (a === 'clues') return this.cluePanel();
    if (a === 'view') { this.sc.overview = !this.sc.overview; this.sc.focusPlayer(); return this.update(); }
    if (this.busy) return;
    if (['roll', 'reroll', 'inv', 'skip', 'accuse', 'hint'].includes(a) && this.notMine()) return;
    if (['roll', 'inv', 'skip', 'accuse'].includes(a)) this.hideCoach();
    if (a === 'roll') return this.roll();
    if (a === 'reroll') return this.roll(true);
    if (a === 'inv') return this.investigate();
    if (a === 'skip') { const t = this.g.turn; this.net?.send({ a: 'skip' }); this.g.skip(); return this.after(t); }
    if (a === 'accuse') return this.boardPanel(true);
    if (a === 'hint') this.hint();
    void b;
  }
  name(i: number) { const s = this.g.c.suspects[i]; return `${s.nick}(${dinoById(s.dino).short})`; }

  async intro() {
    const g = this.g, cs = caseById(g.c.type);
    await this.popupWait(`<div class="intro"><div class="ei big">${cs.icon}</div><small>사건 발생!</small><h2>${cs.title}</h2><p>${cs.intro}</p>
      <p class="rule">범인이 🎈<b>열기구</b>에 닿기 전에 범인을 찾아야 해요!<br>남은 턴 <b>${g.left}</b> · 찾아야 할 단서 <b>${g.c.clues.length}</b>개 · 용의자 <b>${g.c.suspects.length}</b>마리</p>
      <p class="warn">⚠️ 육식공룡이라고 범인인 건 아니에요. 단서로만 추리해요!</p><button class="btn big" data-p="ok">수사 시작!</button></div>`);
    sfx('start'); bgm('game'); this.coach('roll', '🎲 <b>주사위</b>를 눌러 굴려 보세요!');
  }
  async resume() { bgm(this.g.left <= 3 ? 'tense' : 'game'); this.update(); if (this.g.phase === 'move') this.sc.showTargets(this.g.options().map(o => o.tile)); }

  private async roll(again = false, x?: number) {
    const g = this.g; this.busy = true; this.update();
    if (x === undefined) { x = Math.random(); this.net?.send({ a: 'roll', again, x }); }
    const r = () => x!, v = again ? g.reroll(r) : g.rollDice(r); if (!v) { this.busy = false; return this.update(); }
    this.sc.showTargets([]); await this.sc.rollDice(v);
    this.busy = false; this.sc.showTargets(g.options().map(o => o.tile)); this.update();
    this.coach('move', '반짝이는 칸(🔻)을 눌러 이동해요.<br>가는 길에 🔍<b>조사 지점</b>이 있으면 거기서 멈출 수도 있어요!');
  }
  private async moveTo(tile: number, remote = false) {
    const g = this.g; if (!remote && (this.busy || g.phase !== 'move' || this.popOpen || (this.net && !this.net.mine()))) return;
    const i = g.cur, t0 = g.turn, path = g.move(tile); if (!path.length) return; this.hideCoach();
    if (!remote) this.net?.send({ a: 'move', tile });
    this.busy = true; this.update(); this.msg('');
    await this.sc.walk(i, path); this.busy = false;
    if ((g.phase as string) === 'act') { this.update(); this.coach('inv', '🔍 <b>조사하기</b>를 누르면 단서 카드를 찾아요!'); this.host.save(g); }
    else await this.after(t0);
  }
  private async investigate(x?: number) {
    const g = this.g, region = regionOf(g.me.tile), t0 = g.turn; this.busy = true; this.update(); this.msg('');
    if (x === undefined) { x = Math.random(); this.net?.send({ a: 'inv', x }); }
    const res = g.investigate(() => x!); if (!res) { this.busy = false; return; }
    await this.sc.investigate(region);
    if (res.kind === 'clue') await this.decoder(res); else await this.event(res);
    this.busy = false; await this.after(t0);
  }
  /** 단서 카드 → 단서 해독기 → 결과 */
  private async decoder(f: Found) {
    const g = this.g, c = clueText(g, f.clue), find = c.yes ? c.t.findYes : c.t.findNo;
    await this.popupWait(`<div class="clue"><small>📍 ${REGIONS[f.region].place}</small><h3>단서 카드 발견!</h3><div class="card"><div class="ti">${c.t.icon}</div><p>${find}</p></div>
      <div class="q">${c.t.q}</div><button class="btn big" data-p="ok">🔎 해독기로 확인!</button></div>`);
    sfx('loupe'); this.popup(`<div class="clue"><div class="decoder"><div class="win"><i class="slide"></i><span class="ti">${c.t.icon}</span></div><div class="lamp">해독 중...</div></div></div>`);
    await wait(1.3); sfx(c.yes ? 'yes' : 'no');
    const n = f.auto.length, auto = g.auto;
    await this.popupWait(`<div class="clue"><div class="decoder done ${c.yes ? 'y' : 'n'}"><div class="win"><span class="ti">${c.t.icon}</span></div><div class="lamp">${c.yes ? '⭕ 있어요' : '❌ 없어요'}</div></div>
      <h3 class="ans">${c.line}</h3>
      <p class="sub">${auto ? (n ? `단서와 맞지 않는 공룡 <b>${n}마리</b>를 뒤집었어요!` : '이번 단서로 뒤집을 공룡은 없었어요.') : '📋 추리판에서 단서와 맞지 않는 공룡을 ❌ <b>범인 아님</b>으로 바꿔 보세요!'}</p>
      ${auto && n ? `<div class="flips">${f.auto.map(i => `<img src="${thumb(g.c.suspects[i].dino, look(g.c.suspects[i]))}" alt="${esc(this.name(i))}" title="${esc(this.name(i))}">`).join('')}</div>` : ''}
      <button class="btn big" data-p="ok">알겠어요</button></div>`);
    if (auto) this.sc.cheer(f.auto);
    this.coach('board', auto ? '📋 <b>추리판</b>에서 남은 용의자를 볼 수 있어요.<br>범인을 알 것 같으면 👉 <b>범인 지목</b>!' : '📋 <b>추리판</b>을 열어 맞지 않는 공룡을 ❌로 바꿔요.<br>범인을 알 것 같으면 👉 <b>범인 지목</b>!');
  }
  private async event(e: Ev) {
    const ev = EVENTS[e.ev], s = e.uid !== undefined ? this.g.c.suspects[e.uid] : null; sfx('event');
    await this.popupWait(`<div class="evt"><small>📍 ${REGIONS[e.region].place}</small><div class="ei">${ev.icon}</div><h3>${ev.title}</h3><p>${ev.text}</p>
      ${s ? `<img src="${thumb(s.dino, look(s))}" alt=""><p><b>${this.name(e.uid!)}</b>는 범인이 아니에요!</p>` : ''}<button class="btn big" data-p="ok">좋아요</button></div>`);
    if (e.uid !== undefined) this.sc.cheer([e.uid]);
  }
  /** 턴이 끝난 뒤: 범인 이동, 남은 턴 경고, 다음 탐정 */
  private async after(t0: number) {
    const g = this.g;
    if (g.turn > t0) { await this.sc.thiefStep(); }
    this.update(); this.host.save(g);
    if (g.phase === 'over') return this.host.lose(g);
    if (g.left <= 3) { if (!this.tense) { this.tense = true; bgm('tense'); } if (g.turn > t0) { sfx('warn'); this.banner(`🦹 범인이 🎈열기구에 가까워져요! 남은 턴 ${g.left}`); } }
    else if (this.tense) { this.tense = false; bgm('game'); }
    if (this.net) this.banner(this.net.mine() ? '내 차례예요! 🎲' : `${this.net.names[g.cur] ?? '친구'}의 차례!`, 'blue');
    else if (g.players.length > 1) this.banner(`탐정 ${g.cur + 1}의 차례!`, 'blue');
    this.sc.focusPlayer();
  }
  banner(s: string, cls = '') { const b = document.createElement('div'); b.className = 'banner ' + cls; b.textContent = s; this.el.append(b); setTimeout(() => b.remove(), 2300); }

  // ── 팝업 ──
  hideCoach() { this.$('.coach').hidden = true; }
  private popup(html: string) { this.hideCoach(); const p = this.$('.pop'); p.innerHTML = `<div class="pbox">${html}</div>`; p.hidden = false; p.onclick = e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-p]'); if (b) { sfx('ui'); this.onPop?.(b.dataset.p!, b); } }; return p; }
  private onPop: ((k: string, b: HTMLElement) => void) | null = null;
  private popupWait(html: string) { return new Promise<void>(res => { this.popup(html); this.onPop = k => { if (k === 'ok') { this.closePop(); res(); } }; }); }
  closePop() { this.$('.pop').hidden = true; this.onPop = null; }

  /** 추리판: 용의자 카드 목록. accuse=true 면 범인 지목 모드 */
  boardPanel(accuse: boolean) {
    const g = this.g; this.accusing = accuse; if (accuse && g.phase === 'over') return;
    const draw = () => {
      const cards = g.c.suspects.map((s, i) => { const st = g.status[i];
        return `<button class="scard ${st}" data-p="sus" data-i="${i}"><img src="${thumb(s.dino, look(s))}" alt=""><span class="st">${STATUS_ICON[st]} ${STATUS_NAME[st]}</span><b>${s.nick}</b><small>${dinoById(s.dino).name}</small><div class="chips">${chips(s)}</div></button>`; }).join('');
      this.popup(`<div class="board ${accuse ? 'acc' : ''}"><div class="ph"><h3>${accuse ? '👉 누가 범인일까요? 한 마리를 골라요' : '📋 추리판'}</h3>
        ${accuse ? '' : `<label class="tg"><input type="checkbox" data-p="auto" ${g.auto ? 'checked' : ''}> 자동 제외</label>`}<button class="btn small" data-p="close">닫기</button></div>
        <div class="foundrow">${g.found.length ? g.found.map(k => { const c = clueText(g, k); return `<span class="fcl ${c.yes ? 'y' : 'n'}">${c.t.icon} ${c.yes ? '⭕' : '❌'} ${c.t.name}</span>`; }).join('') : '<span class="fcl">아직 찾은 단서가 없어요. 🔍 조사 지점을 찾아가요!</span>'}</div>
        <div class="grid">${cards}</div></div>`);
    };
    draw();
    this.onPop = (k, b) => {
      if (k === 'close') { this.closePop(); this.update(); }
      if (k === 'auto') { g.auto = (b as HTMLInputElement).checked; this.net?.send({ a: 'auto', v: g.auto }); if (g.auto) { const ids = g.applyAuto(); this.sc.cheer(ids); } this.host.save(g); this.update(); draw(); }
      if (k === 'sus') this.detail(+b.dataset.i!, () => this.boardPanel(accuse));
    };
  }
  /** 용의자 상세: 특징과 찾은 단서 비교, 상태 바꾸기, 범인 지목 */
  detail(i: number, back?: () => void) {
    const g = this.g, s = g.c.suspects[i], d = dinoById(s.dino), cmp = g.compare(i), accuse = this.accusing && !!back;
    const traits = [['🍖', d.diet === 'carn' ? '육식공룡' : '초식공룡'], ['🎨', `몸 색: ${d.colorName}`], ['🧠', `머리: ${d.head}`], ['🦄', d.horn ? '뿔이 있어요' : '뿔이 없어요'], ['🪁', d.back === 'plates' ? '등에 판이 있어요' : d.back === 'sail' ? '등에 돛이 있어요' : '등 장식이 없어요'],
      ['🦒', d.longNeck ? '목이 아주 길어요' : '목이 길지 않아요'], ['〰️', { normal: '보통 꼬리', long: '아주 긴 꼬리', club: '곤봉 꼬리', spikes: '가시 꼬리' }[d.tail]], ['🐾', `${d.foot === 'big' ? '큰' : '작은'} 발자국 · ${d.toes === 3 ? '발가락 3개' : '둥근 발'}`],
      ['⚡', d.fast ? '아주 빨라요' : '느긋하게 걸어요'], ['💧', d.water ? '물을 좋아해요' : '물은 별로예요'], ['🌙', s.night ? '밤에 돌아다녀요' : '밤에는 잠을 자요'], ['🟤', s.mud ? '발에 진흙이 묻었어요' : '발이 깨끗해요'],
      ...ACC.map(a => [a.icon, s.acc[a.id] ? `${a.name} 있음` : `${a.name} 없음`])];
    this.popup(`<div class="detail"><div class="dh"><img src="${thumb(s.dino, look(s), 260)}" alt=""><div><h3>${s.nick}</h3><p>${d.name} · ${d.desc}</p><p class="dsub">${d.anim}</p></div></div>
      <div class="cols"><ul class="tr">${traits.map(([a, b]) => `<li>${a} ${b}</li>`).join('')}</ul>
      <div class="cmp"><h4>찾은 단서와 비교</h4>${g.found.length ? g.found.map((k, j) => { const c = clueText(g, k); return `<div class="cm ${cmp[j] ? 'ok' : 'no'}">${c.t.icon} ${c.line}<b>${cmp[j] ? '✔ 맞아요' : '✖ 달라요'}</b></div>`; }).join('') : '<p class="dsub">아직 단서가 없어요</p>'}</div></div>
      ${accuse ? `<div class="sts"><button class="btn small" data-p="back">← 다시 고르기</button><button class="btn big red" data-p="pick">👉 ${s.nick}가 범인이에요!</button></div>`
        : `<div class="sts">${(['unknown', 'suspect', 'not', 'final'] as Status[]).map(st => `<button class="btn small ${g.status[i] === st ? 'on' : ''}" data-p="st" data-s="${st}">${STATUS_ICON[st]} ${STATUS_NAME[st]}</button>`).join('')}</div>
           <button class="btn small" data-p="back">← ${back ? '추리판으로' : '닫기'}</button>`}</div>`);
    this.onPop = (k, b) => {
      if (k === 'back') { if (back) back(); else { this.closePop(); this.update(); } }
      if (k === 'st') { g.setStatus(i, b.dataset.s as Status); this.net?.send({ a: 'st', i, s: b.dataset.s }); sfx('flip'); this.host.save(g); this.update(); this.detail(i, back); }
      if (k === 'pick') { if (!this.notMine()) void this.accuse(i); }
      if (back && k !== 'st' && k !== 'pick' && k !== 'back') { /* 추리판 핸들러로 */ }
    };
  }
  private async accuse(i: number, remote = false) {
    const g = this.g; this.closePop(); this.busy = true; this.update(); this.msg('');
    if (!remote) this.net?.send({ a: 'accuse', i });
    const ok = g.accuse(i); await this.sc.accuse(i, ok); this.busy = false;
    if (ok) { sfx('correct'); return this.host.win(g); }
    sfx('wrong'); this.popup(`<div class="evt"><div class="ei">🙅</div><h3>"나는 범인이 아니에요~"</h3><p><b>${this.name(i)}</b>는 범인이 아니었어요.<br>단서를 더 찾아볼까요? (남은 턴 −1)</p><button class="btn big" data-p="ok">다시 수사!</button></div>`);
    this.update();
    await new Promise<void>(res => { this.onPop = k => { if (k === 'ok') { this.closePop(); res(); } }; });
    await this.after(g.turn - 1);
  }
  cluePanel() {
    const g = this.g;
    this.popup(`<div class="cluelist"><div class="ph"><h3>🔎 찾은 단서 ${g.found.length}/${g.c.clues.length}</h3><button class="btn small" data-p="ok">닫기</button></div>
      ${g.found.length ? g.found.map(k => { const c = clueText(g, k); return `<div class="cl ${c.yes ? 'y' : 'n'}"><span class="ti">${c.t.icon}</span><div><b>${c.yes ? '⭕ 있어요' : '❌ 없어요'}</b><p>${c.line}</p></div></div>`; }).join('') : '<p class="dsub">🔍 조사 지점(노란 칸)에 가서 조사하면 단서를 찾을 수 있어요.</p>'}
      <p class="dsub">단서를 <b>${g.c.clues.length}</b>개 모두 모으면 범인이 딱 한 마리만 남아요!</p></div>`);
    this.onPop = k => { if (k === 'ok') this.closePop(); };
  }
  /** 첫 판 안내 말풍선 */
  coach(key: string, html: string) {
    if (save.tutorial || this.shown.has(key)) return; this.shown.add(key);
    const c = this.$('.coach'); c.innerHTML = `<p>${html}</p><button class="btn small">알겠어요</button>`; c.hidden = false; c.dataset.k = key;
    c.querySelector('button')!.onclick = () => { c.hidden = true; sfx('ui'); if (key === 'board') { save.tutorial = true; persist(); } };
  }
}
