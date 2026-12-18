import { applyVolume, sfx } from '../audio/AudioManager';
import { DETECTIVES, DIFF, HATS, SHOP, THEMES, type Diff } from '../data/config';
import { DINOS, dinoById } from '../data/dinos';
import { traitById } from '../data/traits';
import type { Game } from '../game/Game';
import { persist, save } from '../save/SaveManager';
import { chips, esc, look } from './Play';
import { thumb } from './Thumbs';

export interface App { friends(): void; pause(): void; start(): void; resume(): void; menu(): void; again(): void; quality(): void; theme(): void; unpause(): void; quit(): void }
type Back = () => void;

/** 메뉴·설정·도감·상점·도움말·결과 화면 */
export class Screens {
  private el: HTMLElement | null = null;
  constructor(private root: HTMLElement, private app: App) { }
  close() { this.el?.remove(); this.el = null; }
  private mount(cls: string, html: string, on: Record<string, (b: HTMLElement) => void>) {
    this.close(); const d = document.createElement('div'); d.className = 'screen ' + cls; d.innerHTML = html; this.root.append(d); this.el = d;
    d.addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a]'); if (b && on[b.dataset.a!]) { sfx('ui'); on[b.dataset.a!](b); } });
    return d;
  }
  private head(t: string, right = '') { return `<div class="top"><button class="btn small" data-a="back">← 뒤로</button><h2>${t}</h2><div class="r">${right}</div></div>`; }
  private coins() { return `<span class="coin">🪙 ${save.coins}</span>`; }

  menu() {
    const can = !!save.game;
    this.mount('menu', `<div class="title"><p>사라진 공룡 알의 비밀</p><h1><span>공룡</span><span>탐정단</span></h1><small>Dino Detective</small></div>
      <nav><button class="btn big" data-a="start">🔍 게임 시작</button><button class="btn" data-a="friends">👫 친구와 함께하기</button>${can ? '<button class="btn" data-a="resume">▶ 이어하기</button>' : ''}
      <button class="btn" data-a="dex">📖 도감</button><button class="btn" data-a="shop">🎒 탐정 가게</button><button class="btn" data-a="help">❓ 도움말</button><button class="btn" data-a="set">⚙️ 설정</button></nav>
      <div class="rec">🏅 해결한 사건 ${save.solved} · ⭐ ${save.stars} · ${this.coins()}${save.best > 1 ? ` · 🔥 최고 연속 ${save.best}` : ''}</div>`, {
      start: () => this.setup(), friends: () => this.app.friends(), resume: () => this.app.resume(), dex: () => this.dex(() => this.menu()), shop: () => this.shop(), help: () => this.help(() => this.menu()), set: () => this.settings(() => this.menu()),
    });
  }
  setup() {
    const S = save.set, solved = save.solved;
    const draw = () => this.mount('solid setup', `${this.head('새 사건 준비')}<div class="sbody">
      <h3>난이도</h3><div class="pick3">${(Object.keys(DIFF) as Diff[]).map(k => `<button class="opt ${S.diff === k ? 'on' : ''}" data-a="diff" data-v="${k}"><b>${['🌱', '🌳', '🌋'][Object.keys(DIFF).indexOf(k)]} ${DIFF[k].name}</b><small>${DIFF[k].desc}<br>제한 ${DIFF[k].turns}턴</small></button>`).join('')}</div>
      <h3>탐정 수 <small>(함께 하면 차례대로 움직여요. 턴은 다 같이 써요)</small></h3><div class="pick4">${[1, 2, 3, 4].map(n => `<button class="opt ${S.players === n ? 'on' : ''}" data-a="pl" data-v="${n}"><b>${'🕵️'.repeat(n)}</b><small>${n}명</small></button>`).join('')}</div>
      <h3>자동 제외 <small>(단서와 맞지 않는 공룡을 자동으로 뒤집어요)</small></h3><div class="pick4"><button class="opt ${S.auto ? 'on' : ''}" data-a="auto" data-v="1"><b>✅ 켜기</b><small>처음이라면 추천</small></button><button class="opt ${!S.auto ? 'on' : ''}" data-a="auto" data-v="0"><b>✋ 끄기</b><small>내가 직접 뒤집기</small></button></div>
      <h3>마을</h3><div class="pick4">${THEMES.map(t => `<button class="opt ${save.theme === t.id ? 'on' : ''}" data-a="theme" data-v="${t.id}" ${solved < t.need ? 'disabled' : ''}><b>${t.id === 'day' ? '☀️' : '🏮'} ${t.name}</b><small>${solved < t.need ? `🔒 사건 ${t.need}개 해결` : '선택 가능'}</small></button>`).join('')}</div>
      <h3>탐정 공룡</h3><div class="dets">${DETECTIVES.map(d => `<button class="opt det ${save.detective === d.id ? 'on' : ''}" data-a="det" data-v="${d.id}" ${solved < d.need ? 'disabled' : ''}><img src="${thumb(d.id, { detective: HATS.find(h => h.id === save.hat)!.color })}" alt=""><small>${solved < d.need ? `🔒 ${d.need}개 해결` : dinoById(d.id)?.short ?? '이구아노돈'}</small></button>`).join('')}</div>
      </div><button class="btn big go" data-a="go">🔍 수사 시작!</button>`, {
      back: () => this.menu(), go: () => { persist(); this.app.start(); },
      diff: b => { S.diff = b.dataset.v as Diff; S.auto = DIFF[S.diff].auto; draw(); }, pl: b => { S.players = +b.dataset.v!; draw(); }, auto: b => { S.auto = b.dataset.v === '1'; draw(); },
      theme: b => { save.theme = b.dataset.v!; this.app.theme(); draw(); }, det: b => { save.detective = b.dataset.v!; draw(); },
    });
    draw();
  }
  dex(back: Back) {
    const row = (d: typeof DINOS[0]) => { const n = save.caught[d.id] ?? 0, seen = save.seen.includes(d.id) || d.base;
      return `<div class="dx ${seen ? "" : "lock"}">${seen ? `<img src="${thumb(d.id)}" alt="">` : "<i class=\"ph0\">❓</i>"}<div><b>${seen ? d.name : "???"}</b>${seen ? `<span class="tag ${d.diet}">${d.diet === "carn" ? "육식" : "초식"}</span>` : ""}
        <p>${seen ? d.desc : '어려움 난이도에서 만날 수 있어요'}</p>${seen ? `<div class="chips">${chips({ uid: 0, dino: d.id, nick: '', acc: { glasses: false, hat: false, scarf: false, bag: false }, mud: false, night: false })}</div>` : ''}<small>${n ? `🕵️ 범인으로 잡은 횟수 ${n}번` : ''}</small></div></div>`; };
    const got = DINOS.filter(d => save.caught[d.id]).length;
    this.mount('solid dexs', `${this.head('공룡 도감', `잡아 본 범인 ${got} / ${DINOS.length}`)}<div class="scroll"><h3>기본 공룡</h3><div class="dxg">${DINOS.filter(d => d.base).map(row).join('')}</div><h3>어려움 공룡</h3><div class="dxg">${DINOS.filter(d => !d.base).map(row).join('')}</div></div>`, { back });
  }
  shop() {
    const draw = () => this.mount('solid shopx', `${this.head('탐정 가게', this.coins())}<div class="scroll">
      <p class="note">코인은 사건을 해결하면 받아요. 돈으로 사는 물건은 없어요!</p>
      <h3>탐정 장비 <small>(한 판에 한 번씩 쓸 수 있어요)</small></h3><div class="shopg">${(Object.keys(SHOP) as (keyof typeof SHOP)[]).map(k => { const it = SHOP[k], own = save.owned[k];
        return `<div class="si"><span class="big">${it.icon}</span><b>${it.name}</b><small>${it.desc}</small><button class="btn small" data-a="buy" data-v="${k}" ${own || save.coins < it.price ? 'disabled' : ''}>${own ? '✔ 가지고 있어요' : `🪙 ${it.price}`}</button></div>`; }).join('')}</div>
      <h3>탐정 모자</h3><div class="shopg">${HATS.map(h => { const own = save.owned.hats.includes(h.id);
        return `<div class="si ${save.hat === h.id ? 'on' : ''}"><img src="${thumb(save.detective, { detective: h.color })}" alt=""><b>${h.name}</b><button class="btn small" data-a="hat" data-v="${h.id}" ${!own && save.coins < h.price ? 'disabled' : ''}>${save.hat === h.id ? '쓰는 중' : own ? '쓰기' : `🪙 ${h.price}`}</button></div>`; }).join('')}</div></div>`, {
      back: () => this.menu(),
      buy: b => { const k = b.dataset.v as keyof typeof SHOP; if (save.coins >= SHOP[k].price && !save.owned[k]) { save.coins -= SHOP[k].price; save.owned[k] = true; sfx('coin'); persist(); draw(); } },
      hat: b => { const h = HATS.find(x => x.id === b.dataset.v)!; if (!save.owned.hats.includes(h.id)) { if (save.coins < h.price) return; save.coins -= h.price; save.owned.hats.push(h.id); sfx('coin'); } save.hat = h.id; persist(); this.app.theme(); draw(); },
    });
    draw();
  }
  help(back: Back) {
    this.mount('solid helps', `${this.head('게임 방법')}<div class="scroll"><div class="steps">
      <div class="hs"><span>1</span><b>🎲 주사위 굴리기</b><p>주사위를 굴리고, 반짝이는 칸(🔻)을 눌러 이동해요. 왼쪽·오른쪽 어느 쪽으로든 갈 수 있어요.</p></div>
      <div class="hs"><span>2</span><b>🔍 조사 지점</b><p>노란 칸이 조사 지점이에요. 가는 길에 있으면 거기서 멈출 수 있어요. <b>조사하기</b>를 누르면 단서 카드를 찾아요.</p></div>
      <div class="hs"><span>3</span><b>🔎 단서 해독기</b><p>단서 카드를 해독기에 넣으면 범인에게 그 특징이 <b>⭕ 있어요</b> 인지 <b>❌ 없어요</b> 인지 알려줘요.</p></div>
      <div class="hs"><span>4</span><b>📋 추리판</b><p>단서와 맞지 않는 공룡은 ❌ <b>범인 아님</b>으로 뒤집어요. 공룡을 누르면 특징과 단서를 비교할 수 있어요.</p></div>
      <div class="hs"><span>5</span><b>👉 범인 지목</b><p>범인을 알 것 같으면 지목해요! 틀려도 괜찮아요. 남은 턴이 1 줄고 계속할 수 있어요.</p></div>
      <div class="hs"><span>6</span><b>🎈 범인을 막아요</b><p>턴이 지날 때마다 범인 🦹 이 열기구 쪽으로 한 걸음씩 가요. 열기구에 닿기 전에 찾아야 해요!</p></div></div>
      <h3>알아 두면 좋아요</h3><ul class="tips"><li>🍖 육식공룡이라고 범인은 아니에요. 초식공룡도 범인일 수 있어요!</li><li>단서를 <b>모두</b> 모으면 범인이 딱 한 마리만 남아요.</li><li>⏳ 친구 도움, 📸 알리바이 사진, 🍀 행운의 클로버 같은 깜짝 카드도 있어요.</li><li>👓 안경, 👒 모자, 🧣 목도리, 🎒 가방, 🟤 진흙 발은 공룡 모습에서도 보여요.</li></ul>
      <h3>단서 종류</h3><div class="tlist">${['carn', 'horn', 'back', 'neck', 'tailw', 'tailL', 'bigfoot', 'toes3', 'fast', 'water', 'mud', 'night', 'glasses', 'hat', 'scarf', 'bag'].map(id => { const t = traitById(id); return `<span class="chip">${t.icon} ${t.name}</span>`; }).join('')}<span class="chip">🎨 몸 색</span></div></div>`, { back });
  }
  settings(back: Back) {
    const S = save.set;
    const d = this.mount('solid sets', `${this.head('설정')}<div class="sbody narrow">
      <label class="row">🎵 배경음악<input type="range" min="0" max="1" step="0.05" value="${S.bgm}" data-k="bgm"></label>
      <label class="row">🔔 효과음<input type="range" min="0" max="1" step="0.05" value="${S.sfx}" data-k="sfx"></label>
      <div class="row">📳 화면 흔들림<span><button class="btn small ${S.shake ? 'on' : ''}" data-a="shake" data-v="1">켜기</button><button class="btn small ${!S.shake ? 'on' : ''}" data-a="shake" data-v="0">끄기</button></span></div>
      <div class="row">🖥️ 그래픽<span><button class="btn small ${S.quality === 'high' ? 'on' : ''}" data-a="q" data-v="high">좋게</button><button class="btn small ${S.quality === 'low' ? 'on' : ''}" data-a="q" data-v="low">가볍게</button></span></div>
      <div class="row">📘 처음 안내<span><button class="btn small" data-a="tut">다시 보기</button></span></div></div>`, {
      back: () => { persist(); back(); }, shake: b => { S.shake = b.dataset.v === '1'; persist(); this.settings(back); }, q: b => { S.quality = b.dataset.v as 'high' | 'low'; persist(); this.app.quality(); this.settings(back); },
      tut: b => { save.tutorial = false; persist(); b.textContent = '✔ 다음 판에 보여요'; },
    });
    d.querySelectorAll<HTMLInputElement>('input[type=range]').forEach(i => i.oninput = () => { S[i.dataset.k as 'bgm' | 'sfx'] = +i.value; applyVolume(); });
  }
  pause() {
    this.mount('pause', `<div class="pbox center"><h2>잠깐 쉬어요</h2><button class="btn big" data-a="go">▶ 계속하기</button><button class="btn" data-a="help">❓ 도움말</button><button class="btn" data-a="set">⚙️ 설정</button><button class="btn" data-a="quit">🏠 메뉴로 (자동 저장)</button></div>`, {
      go: () => this.app.unpause(), help: () => this.help(() => this.pause()), set: () => this.settings(() => this.pause()), quit: () => this.app.quit(),
    });
  }
  result(g: Game, coins: number, streak: number) {
    const win = g.result === 'win', s = g.c.suspects[g.c.culprit], d = dinoById(s.dino);
    this.mount('result ' + (win ? 'win' : 'lose'), `<div class="pbox center res"><h2>${win ? '🎉 사건 해결!' : '🎈 범인이 도망갔어요...'}</h2>
      ${win ? `<div class="stars">${[1, 2, 3].map(i => `<span class="${i <= g.stars ? 'on' : ''}">★</span>`).join('')}</div>` : ''}
      <div class="culprit"><img src="${thumb(s.dino, look(s), 260)}" alt=""><div><small>범인은</small><b>${esc(s.nick)}</b><span>${d.name}</span><div class="chips">${chips(s)}</div></div></div>
      <p>${win ? `${d.diet === 'carn' ? '육식' : '초식'}공룡 ${esc(s.nick)}가 범인이었어요! 남은 턴 ${g.left} · 지목 실수 ${g.wrong}번` : '괜찮아요! 다음엔 꼭 찾을 수 있어요. 단서를 더 빨리 모아 봐요!'}</p>
      ${win ? `<div class="rw">🪙 +${coins}${streak > 1 ? ` · 🔥 ${streak}연속 해결!` : ''}</div>` : ''}
      <div class="row2"><button class="btn big" data-a="again">🔍 새 사건</button><button class="btn" data-a="menu">🏠 메뉴</button></div></div>`, {
      again: () => this.app.again(), menu: () => this.app.menu(),
    });
  }
}
