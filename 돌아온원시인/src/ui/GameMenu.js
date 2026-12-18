import { save, persist, newRun } from '../core/SaveManager.js';
import { applyVolume, audio, unlockAudio, playMusic } from '../core/AudioManager.js';
import { sfx } from '../audio/SoundManager.js';
import { DINOSAURS } from '../dinosaurs/DinosaurConfig.js';
import { MELEE } from '../weapons/WeaponConfig.js';
import { ENDINGS } from '../world/FamilyCave.js';
import { STAGES } from '../world/stages.js';

/** 타이틀·일시정지·설정·조작법·쓰러짐·엔딩 화면 */
const HOWTO = `
  <table class="keys">
    <tr><th>이동</th><td><kbd>A</kbd><kbd>D</kbd> / <kbd>←</kbd><kbd>→</kbd></td><th>달리기</th><td><kbd>Shift</kbd></td></tr>
    <tr><th>점프</th><td><kbd>Space</kbd> (두 번: 이중 점프 · 공룡 탔을 땐 한 번)</td><th>구르기</th><td><kbd>L</kbd></td></tr>
    <tr><th>근접 공격</th><td><kbd>J</kbd></td><th>던지기</th><td><kbd>K</kbd></td></tr>
    <tr><th>줍기·탑승</th><td><kbd>E</kbd></td><th>무기 바꾸기</th><td><kbd>Q</kbd> / <kbd>1</kbd>~<kbd>5</kbd></td></tr>
    <tr><th>덩굴 타기</th><td><kbd>W</kbd> / <kbd>↑</kbd></td><th>발판 내려가기</th><td><kbd>S</kbd> + <kbd>Space</kbd></td></tr>
    <tr><th>일시정지</th><td><kbd>ESC</kbd></td><th></th><td></td></tr>
  </table>
  <ul class="tips">
    <li>공룡 머리 위의 <b>하트</b>를 모두 없애면 기절해요. 별이 빙글빙글 돌 때 <kbd>E</kbd> 로 올라타요!</li>
    <li>공룡을 타면 <kbd>J</kbd> 로 공룡 기술을 써요. 트리케라톱스는 <b>돌진</b>으로 큰 바위를 부숴요.</li>
    <li>맞으면 모은 음식이 튕겨 나가요. 사라지기 전에 다시 주워요!</li>
    <li>음식을 많이 가져갈수록 가족이 더 기뻐해요.</li>
    <li>가족 동굴에 도착하면 다음 스테이지가 열려요. 스테이지는 모두 ${STAGES.length}개!</li>
  </ul>`;
export class GameMenu {
  constructor(game, root) {
    this.g = game; this.el = document.createElement('div'); this.el.className = 'menu'; root.append(this.el); this.el.hidden = true;
  }
  open(html, cls = '') { this.el.className = 'menu ' + cls; this.el.innerHTML = `<div class="panel">${html}</div>`; this.el.hidden = false; return this.el; }
  close() { this.el.hidden = true; this.el.innerHTML = ''; }
  bind(map) { this.el.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => { unlockAudio(); sfx('ui'); map[b.dataset.a]?.(b); })); }

  title() {
    const cont = save.started && !save.finished, max = save.stageMax | 0;
    this.pick = Math.min(this.pick ?? max, max);
    const pk = STAGES[this.pick];
    this.open(`
      <div class="logo"><small>THE RETURN OF CAVEMAN</small><h1>돌아온 원시인</h1><p>멀리 사냥을 떠났던 원시인이 아내와 아기가 기다리는 동굴로 돌아가요!</p></div>
      <div class="btns">
        ${cont ? `<button class="btn big" data-a="cont">▶ 이어하기 <small>${(save.stage | 0) + 1}. ${STAGES[save.stage | 0]?.name ?? ''} · 체크포인트 ${save.checkpoint + 1}</small></button>` : ''}
        <div class="stages">${STAGES.map((s, i) => `<button class="stg ${i === this.pick ? 'on' : ''} ${i > max ? 'lock' : ''}" data-a="stage" data-v="${i}" title="${s.name}"><i>${i > max ? '🔒' : s.icon}</i><b>${i + 1}</b>${save.stageBest?.[i] ? `<u>${save.stageBest[i]}</u>` : ''}</button>`).join('')}</div>
        <button class="btn ${cont ? '' : 'big'}" data-a="new">${cont ? `새로 시작 <small>${this.pick + 1}. ${pk.name}</small>` : `▶ 모험 시작 <small>${this.pick + 1}. ${pk.name}</small>`}</button>
        <button class="btn" data-a="friends">👫 친구와 함께하기</button>
        <div class="row"><button class="btn" data-a="howto">조작법</button><button class="btn" data-a="dex">공룡 도감</button><button class="btn" data-a="set">설정</button></div>
      </div>
      ${save.cleared ? `<p class="best">🏆 클리어 ${save.cleared}번 · 최고 식량 점수 ${save.bestFood} · 최고 엔딩 ${save.bestEnding}</p>` : ''}`, 'title');
    playMusic('title');
    this.bind({
      cont: () => this.g.start(false), friends: () => this.g.friends(),
      stage: (b) => { const i = +b.dataset.v; if (i > max) { this.g.hud?.toast?.('앞 스테이지를 깨면 열려요'); b.classList.add('shake'); setTimeout(() => b.classList.remove('shake'), 400); return; } this.pick = i; this.sure = false; this.title(); },
      new: () => { if (cont && !this.sure) { this.sure = true; this.el.querySelector('[data-a=new]').textContent = '진행 중인 모험을 지울까요? 한 번 더 누르기'; return; } this.sure = false; newRun(this.pick); this.g.start(true); },
      howto: () => this.howto(() => this.title()), set: () => this.settings(() => this.title()), dex: () => this.dex(() => this.title()),
    });
  }
  howto(back) { this.open(`<h2>조작법</h2>${HOWTO}<div class="btns"><button class="btn" data-a="back">돌아가기</button></div>`, 'howto'); this.bind({ back }); }
  settings(back) {
    const q = save.settings;
    this.open(`<h2>설정</h2>
      <label>효과음 <input type="range" min="0" max="1" step="0.05" value="${q.sfx}" data-s="sfx"></label>
      <label>배경음악 <input type="range" min="0" max="1" step="0.05" value="${q.bgm}" data-s="bgm"></label>
      <label>그래픽 <select data-s="quality">${[['auto', '자동'], ['high', '높음'], ['medium', '보통'], ['low', '낮음']].map(([v, n]) => `<option value="${v}" ${q.quality === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <p class="fps">현재 ${Math.round(this.g.sm.fps.value)} FPS · 품질 ${this.g.sm.quality}</p>
      <div class="btns"><button class="btn" data-a="back">돌아가기</button><button class="btn small danger" data-a="wipe">기록 지우기</button></div>`, 'settings');
    this.el.querySelectorAll('input[data-s]').forEach((i) => i.addEventListener('input', () => { q[i.dataset.s] = +i.value; audio.vol[i.dataset.s] = +i.value; applyVolume(); persist(); }));
    this.el.querySelector('select').addEventListener('change', (e) => { q.quality = e.target.value; persist(); if (q.quality !== 'auto') this.g.sm.setQuality(q.quality); });
    this.bind({ back, wipe: (b) => { if (b.dataset.sure) { localStorage.clear(); location.reload(); } else { b.dataset.sure = 1; b.textContent = '정말 지울까요?'; } } });
  }
  dex(back) {
    const card = (d) => { const seen = save.unlocked.includes(d.id), tamed = save.tamed.includes(d.id);
      return `<div class="dx ${seen ? '' : 'lock'}"><b>${seen ? d.name : '???'}</b><small>${seen ? `♥${d.hp} · 속도 ${d.speed} · ${d.ability.name}` : '아직 만나지 못했어요'}</small>${tamed ? '<i>🦕 길들임</i>' : ''}</div>`; };
    this.open(`<h2>공룡 도감 <small>${save.unlocked.length} / ${DINOSAURS.length}</small></h2><div class="dexgrid">${DINOSAURS.map(card).join('')}</div>
      <h2>무기</h2><div class="dexgrid w">${MELEE.map((w) => `<div class="dx ${save.weapons.includes(w.id) ? '' : 'lock'}"><b>${w.icon} ${save.weapons.includes(w.id) ? w.name : '???'}</b><small>${save.weapons.includes(w.id) ? w.desc : '정글 어딘가에…'}</small></div>`).join('')}</div>
      <div class="btns"><button class="btn" data-a="back">돌아가기</button></div>`, 'dex');
    this.bind({ back });
  }
  pause() {
    this.open(`<h2>잠깐 쉬어요</h2>
      <div class="btns"><button class="btn big" data-a="resume">▶ 계속하기</button>
      <div class="row"><button class="btn" data-a="howto">조작법</button><button class="btn" data-a="set">설정</button><button class="btn" data-a="dex">도감</button></div>
      <div class="row"><button class="btn small" data-a="cp">체크포인트로</button><button class="btn small" data-a="title">타이틀로</button></div></div>`, 'pause');
    this.bind({
      resume: () => this.g.pause(false), howto: () => this.howto(() => this.pause()), set: () => this.settings(() => this.pause()), dex: () => this.dex(() => this.pause()),
      cp: () => { this.g.pause(false); this.g.respawn(); }, title: () => this.g.toTitle(),
    });
  }
  dead() {
    this.open(`<h2>쓰러졌어요…</h2><p>마지막 체크포인트에서 다시 시작해요. 모은 음식은 그대로예요!</p><div class="btns"><button class="btn big" data-a="go">다시 일어나기</button></div>`, 'dead');
    this.bind({ go: () => { this.close(); this.g.respawn(); } });
  }
  ending(e, score, n) {
    const si = save.stage | 0, next = this.g.coop ? null : STAGES[si + 1];
    const others = ENDINGS.map((x) => `<span class="${x.id === e.id ? 'on' : ''}">${x.id}</span>`).join('');
    const t = Math.round(this.g.playTime);
    this.open(`
      <div class="end-${e.id}"><small>STAGE ${si + 1} · ENDING ${e.id}</small><h1>${e.title}</h1><p>${e.line}</p></div>
      <div class="stats"><div><b>${n}</b><small>가져온 음식</small></div><div><b>${score}</b><small>식량 점수</small></div><div><b>${save.tamed.length}</b><small>길들인 공룡</small></div><div><b>${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}</b><small>걸린 시간</small></div></div>
      <p class="ends">엔딩 ${others} <small>음식 15점 이상 B · 45점 이상 A</small></p>
      <div class="btns">${next ? `<button class="btn big" data-a="next">▶ 다음 스테이지 <small>${si + 2}. ${next.icon} ${next.name}</small></button>` : '<p class="best">🎉 모든 스테이지를 깼어요!</p>'}<button class="btn ${next ? '' : 'big'}" data-a="again">🔁 이 스테이지 다시</button><button class="btn" data-a="title">타이틀로</button></div>`, 'ending');
    save.finished = true; persist();
    this.bind({ next: () => { this.pick = si + 1; newRun(si + 1); this.g.start(true); }, again: () => { newRun(si); this.g.start(true); }, title: () => this.g.toTitle() });
    // 친구와 함께: 내 점수를 알리고 함께한 순위를 본다
    if (this.g.coop) { for (const k of ['again', 'next']) { const b = this.el.querySelector(`[data-a=${k}]`); if (b) b.hidden = true; } this.g.coop.finish(score, `엔딩 ${e.id}`); }
  }
}
