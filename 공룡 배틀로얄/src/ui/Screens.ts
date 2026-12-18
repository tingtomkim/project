import { DIET_NAME, SPECIES, speciesById, type Diet } from '../characters/DinosaurData';
import { DIFF, type Difficulty, type MapId } from '../game/GameConfig';
import type { World } from '../game/World';
import { FOODS } from '../items/FoodData';
import { MAPS } from '../maps/MapData';
import { persist, save } from '../save/SaveManager';
import { applyVolume, sfx } from '../audio/AudioManager';
import { SKINS, skinTier } from '../characters/Skins';
import { dinoThumb, foodThumb, skinThumb } from './Thumbs';
import { mmss } from './GameHUD';
import kidsImg from '../assets/map-kids.jpg';
import basicImg from '../assets/map-basic.jpg';
import specialImg from '../assets/map-special.jpg';

const IMG: Record<MapId, string> = { kids: kidsImg, basic: basicImg, special: specialImg };
export interface App { play(map?: MapId): void; friends(): void; readonly coop: boolean; show(dino: string, mode: 'idle' | 'win' | 'lose', x: number, y: number, tier?: number): void; quality(): void; quit(): void; resume(): void }
const spd = (v: number) => Math.round((v - 5.6) / (7.4 - 5.6) * 100);

/** 시작 · 선택 · 도감 · 설정 · 결과 화면 */
export class Screens {
  private el: HTMLElement | null = null; private tab: Diet = 'carn';
  constructor(private ui: HTMLElement, private app: App) { }
  close() { this.el?.remove(); this.el = null; }
  private open(cls: string, html: string, acts: Record<string, (v: string, b: HTMLElement) => void>) {
    this.close(); const e = this.el = document.createElement('section'); e.className = `screen ${cls}`; e.innerHTML = html;
    e.addEventListener('click', ev => { const b = (ev.target as HTMLElement).closest<HTMLElement>('[data-a]'); if (!b) return; sfx('ui'); acts[b.dataset.a!]?.(b.dataset.v ?? '', b); });
    this.ui.append(e); return e;
  }
  private top(title: string, right = '') { return `<div class="top"><button class="btn small" data-a="back">← 뒤로</button><h2>${title}</h2><span class="r">${right}</span></div>`; }
  private get tall() { return innerHeight > innerWidth; }
  menu() {
    const d = speciesById(save.dino), m = MAPS.find(q => q.id === save.map)!; this.app.show(save.dino, 'idle', this.tall ? 0 : 0.2, this.tall ? 0.16 : 0);
    this.open('menu', `<div class="title"><p>공룡 배틀로얄</p><h1><span>DINOSAUR</span><span>SURVIVAL</span><span>ARENA</span></h1></div>
      <nav><button class="btn big" data-a="play">게임 시작</button><button class="btn" data-a="select">공룡 선택<small>${d.name}</small></button><button class="btn" data-a="maps">맵 선택<small>${m.name}</small></button><button class="btn" data-a="friends">👫 친구와 함께하기</button><button class="btn" data-a="dex">공룡 도감</button><button class="btn" data-a="set">게임 설정</button></nav>
      ${save.games ? `<p class="rec">우승 ${save.wins}번 · 최고 LV.${save.bestLv} · 최고 ${save.bestRank}위</p>` : '<p class="rec">먹고 자라서 마지막 한 마리가 되세요!</p>'}`,
      { play: () => this.app.play(), friends: () => this.app.friends(), select: () => this.select(), maps: () => this.maps(), dex: () => this.dex(), set: () => this.settings() });
  }
  select() {
    this.tab = speciesById(save.dino).diet;
    const e = this.open('select', `${this.top('공룡 선택')}<div class="pane"><div class="tabs"></div><div class="cards"></div></div><div class="detail"></div>`, {
      back: () => this.menu(), tab: v => { this.tab = v as Diet; list(); }, go: () => this.app.play(), pick: v => { save.dino = v; persist(); list(); info(); },
    });
    const list = () => {
      e.querySelector('.tabs')!.innerHTML = (['carn', 'herb'] as Diet[]).map(d => `<button data-a="tab" data-v="${d}" class="${d} ${d === this.tab ? 'on' : ''}">${DIET_NAME[d]} 공룡</button>`).join('');
      e.querySelector('.cards')!.innerHTML = SPECIES.filter(s => s.diet === this.tab).map(s => `<button class="card ${s.diet} ${s.id === save.dino ? 'on' : ''}" data-a="pick" data-v="${s.id}"><img src="${dinoThumb(s.id)}" alt=""><b>${s.name}</b><small>${DIET_NAME[s.diet]} · 속도 ${s.spd.toFixed(1)}</small></button>`).join('');
    };
    const info = () => {
      const s = speciesById(save.dino); this.app.show(s.id, 'idle', this.tall ? 0 : 0.27, this.tall ? 0.24 : 0.08);
      e.querySelector('.detail')!.innerHTML = `<div class="h"><h3>${s.name}</h3><span class="tag ${s.diet}">${DIET_NAME[s.diet]}</span></div><p>${s.desc}</p><div class="meter"><span>속도</span><i><b style="width:${spd(s.spd)}%"></b></i></div><p class="foods">${FOODS.filter(f => f.diet === s.diet).map(f => `<img src="${foodThumb(f.id)}" alt="${f.name}" title="${f.name}">`).join('')}</p><button class="btn big" data-a="go">이 공룡으로 시작</button>`;
    };
    list(); info();
  }
  maps() {
    this.app.show(save.dino, 'idle', 0.2, 0);
    const draw = () => this.open('solid maps', `${this.top('맵 선택')}<div class="mapcards">${MAPS.map(m => `<button class="mapcard ${m.id === save.map ? 'on' : ''}" data-a="pick" data-v="${m.id}"><img src="${IMG[m.id]}" alt=""><div><h3>${m.name}</h3><p>${m.desc}</p><p class="tip">${m.tip}</p></div></button>`).join('')}</div><button class="btn big center" data-a="go">이 맵에서 시작</button>`,
      { back: () => this.menu(), pick: v => { save.map = v as MapId; persist(); draw(); }, go: () => this.app.play() });
    draw();
  }
  dex() {
    const group = (d: Diet) => `<h3>${DIET_NAME[d]} 공룡</h3><div class="dexgrid">${SPECIES.filter(s => s.diet === d).map(s => `<div class="dexcard ${d}"><img src="${dinoThumb(s.id)}" alt=""><div><b>${s.name}${save.won.includes(s.id) ? ' <em>우승</em>' : ''}</b><p>${s.desc}</p><small>속도 ${s.spd.toFixed(1)}</small></div></div>`).join('')}</div><h3>${DIET_NAME[d]} 공룡의 먹이</h3><div class="foodgrid">${FOODS.filter(f => f.diet === d).map(f => `<div><img src="${foodThumb(f.id)}" alt=""><b>${f.name}</b></div>`).join('')}</div>`;
    this.open('solid dex', `${this.top('공룡 도감', `우승한 공룡 ${save.won.length} / 20`)}<div class="scroll"><h3>레벨 변신</h3><div class="foodgrid skins">${SKINS.slice(1).map((s, i) => `<div><img src="${skinThumb(i + 1)}" alt=""><b>${s.name} 공룡</b><small>LV.${s.lv}</small></div>`).join('')}</div>${group('carn')}${group('herb')}<h3>특별한 먹이</h3><div class="foodgrid"><div><img src="${foodThumb('gold')}" alt=""><b>황금 먹이</b><small>누구나 먹고 레벨 +2</small></div></div></div>`, { back: () => this.menu() });
  }
  private setRows() {
    const s = save.set, seg = (k: string, list: [string, string][], cur: string) => `<div class="seg">${list.map(([v, n]) => `<button data-a="${k}" data-v="${v}" class="${v === cur ? 'on' : ''}">${n}</button>`).join('')}</div>`;
    return `<label class="row"><span>배경음악</span><input type="range" min="0" max="1" step="0.1" value="${s.bgm}" data-r="bgm"></label><label class="row"><span>효과음</span><input type="range" min="0" max="1" step="0.1" value="${s.sfx}" data-r="sfx"></label>
      <div class="row"><span>상대 난이도</span>${seg('diff', Object.entries(DIFF).map(([k, v]) => [k, v.name]), s.diff)}</div><div class="row"><span>화면 흔들림</span>${seg('shake', [['1', '켜기'], ['', '끄기']], s.shake ? '1' : '')}</div><div class="row"><span>그래픽</span>${seg('quality', [['high', '높음'], ['low', '빠르게']], s.quality)}</div>`;
  }
  settings() {
    const set = (f: () => void) => { f(); persist(); this.settings(); };
    const e = this.open('solid settings', `${this.top('게임 설정')}<div class="panel">${this.setRows()}<p class="note">난이도는 상대의 빠르기와 눈치만 바꿔요. 레벨이 높은 쪽이 이기는 규칙은 언제나 같아요.</p></div>`, {
      back: () => this.menu(), diff: v => set(() => save.set.diff = v as Difficulty), shake: v => set(() => save.set.shake = !!v), quality: v => set(() => { save.set.quality = v as 'high' | 'low'; this.app.quality(); }),
    });
    e.querySelectorAll<HTMLInputElement>('input').forEach(i => i.addEventListener('input', () => { save.set[i.dataset.r as 'bgm' | 'sfx'] = +i.value; applyVolume(); persist(); }));
  }
  pause() { this.open('pop', `<div class="panel"><h2>잠깐 멈춤</h2><button class="btn big" data-a="resume">계속하기</button>${this.app.coop ? '' : '<button class="btn" data-a="again">다시 시작</button>'}<button class="btn" data-a="quit">${this.app.coop ? '방 나가기' : '메뉴로'}</button></div>`, { resume: () => this.app.resume(), again: () => this.app.play(), quit: () => this.app.quit() }); }
  /** 플레이어가 우승했거나 탈락했을 때 */
  result(w: World, watch: (() => void) | null) {
    const p = w.player, win = w.winner === p, stat = (n: string, v: string | number) => `<div><span>${n}</span><b>${v}</b></div>`;
    const why = win ? '' : p.killer ? `LV.${p.killerLv} ${p.killer.sp.name}에게 잡혔어요` : '안전구역 밖에서 쓰러졌어요';
    if (win) this.app.show(p.sp.id, 'win', this.tall ? 0 : 0.22, this.tall ? 0.2 : 0, skinTier(p.level));
    this.open(`result ${win ? 'win' : 'lose'}`, `<div class="panel"><h1>${win ? 'SURVIVOR<br>WINNER!' : 'GAME OVER'}</h1><p class="sub">${win ? `${p.sp.name}, 최후의 1마리!` : `<b>${p.rank}위</b> / ${w.dinos.length}마리 · ${why}`}</p>${w.winner && !win ? `<p class="sub">우승: ${w.winner.sp.name} LV.${w.winner.level}</p>` : ''}
      <div class="stats">${stat('최종 레벨', `LV.${p.level}`)}${stat('사냥', `${p.kills}마리`)}${stat('먹은 먹이', `${p.ate}개`)}${stat('생존 시간', mmss(win ? w.time : p.diedAt))}</div>
      <button class="btn big" data-a="again">다시 시작</button><div class="two">${watch ? '<button class="btn" data-a="watch">계속 구경하기</button>' : ''}<button class="btn" data-a="quit">메뉴로</button></div></div>`,
      { again: () => this.app.play(), quit: () => this.app.quit(), watch: () => { this.close(); watch?.(); } });
  }
}
