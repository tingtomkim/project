import { DIET_NAME, RARITY, SPECIES, TRAIT, ULT, speciesById, type Diet, type Species } from '../characters/DinosaurData';
import { statsOf } from '../characters/DinosaurStats';
import { SKINS, skinTier } from '../characters/Skins';
import { DIFF, type Difficulty, type MapId } from '../game/GameConfig';
import { STAR, difficultyOf } from '../game/Balance';
import type { World } from '../game/World';
import { FOODS } from '../items/FoodData';
import { ITEMS } from '../items/PowerItems';
import { MAPS } from '../maps/MapData';
import { MOODS, PER_THEME, THEMES, lookAt, placeAt } from '../maps/Themes';
import { DASH, SKILLS } from '../skills/SkillData';
import { bossOf, type BossDef } from '../boss/BossData';
import { pick } from '../core/util';
import { isTouch, persist, save } from '../save/SaveManager';
import { applyVolume, sfx } from '../audio/AudioManager';
import { META } from '../meta/MetaConfig';
import { NEED, canMerge, canStar, exploring, maxStage, merge, mergeAll, mergeables, needOf, recycle, starCost, starUp, surplus, useWild, valueOf, wish } from '../meta/CardSystem';
import { bossNow, bossReady, climbing, nextLevel, placeOf, regionNow, toNextTheme, topRegion, trackOf } from '../meta/MapProgress';
import { attend, buyWild, canAttend, claim, claimAll, missionBadge, missionText, ready, refresh, shopLeft, streakBonus } from '../meta/MissionSystem';
import { TINTS, grant, mastery, type Gift, type MatchReward } from '../meta/RewardSystem';
import { dinoThumb, foodThumb, skinThumb } from './Thumbs';
import { mmss } from './GameHUD';
import { ICON } from './Icons';
import { REGIONS, UP_STEP, upSum, type UpKey } from '../game/Regions';
import { SKILL_REGION, buyUp, canReroll, reroll, skillOf, upCap, upCost, upPrice } from '../meta/Growth';
import kidsImg from '../assets/map-kids.jpg';
import basicImg from '../assets/map-basic.jpg';
import specialImg from '../assets/map-special.jpg';

const IMG: Partial<Record<MapId, string>> = { kids: kidsImg, basic: basicImg, special: specialImg };
/** 스토어용 앱에서는 채팅이 있는 온라인 기능을 뺀다 (어린이 대상 정책) */
export const ONLINE = import.meta.env.VITE_STORE !== '1';
export interface App { play(map?: MapId, practice?: boolean): void; boss(kids: boolean): void; again(): void; friends(): void; readonly coop: boolean; show(dino: string, mode: 'idle' | 'win' | 'lose', x: number, y: number, tier?: number, tint?: number, far?: number): void; quality(): void; quit(): void; resume(): void }
type Acts = Record<string, (v: string, b: HTMLElement) => void>;
const STAGE_NAME = ['기본', '1단계', '2단계', '3단계', '4단계', '5단계'], hex = (c: number) => '#' + c.toString(16).padStart(6, '0'), pct = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 100);
const stars = (n: number) => `<span class="stars">${'★'.repeat(n)}<i>${'★'.repeat(STAR.max - n)}</i></span>`, bar = (v: number, c = '') => `<i class="bar2 ${c}"><b style="width:${pct(v)}%"></b></i>`;
const sky = (lv: number) => { const k = lookAt(placeAt(lv)); return `background:linear-gradient(${hex(k.sky)} 0 46%,${hex(k.ground[2])} 46% 62%,${hex(k.ground[1])} 62%)`; };
const skill = (id: string) => SKILLS[skillOf(save, id)], zicon = (i: number) => ICON[`z${i}` as 'z0'];
const owned = () => SPECIES.filter(s => save.owned[s.id]);

/** 로비 · 수집 · 성장 · 결과 화면 */
export class Screens {
  private el: HTMLElement | null = null; private tab: Diet = 'carn'; private from: () => void = () => this.menu();
  constructor(private ui: HTMLElement, private app: App) { }
  close() { this.el?.remove(); this.el = null; }
  private open(cls: string, html: string, acts: Acts) {
    const old = this.el?.className === `screen ${cls}` ? this.el.querySelector('.scroll,.cards')?.scrollTop ?? 0 : 0;
    this.close(); const e = this.el = document.createElement('section'); e.className = `screen ${cls}`; e.innerHTML = html;
    e.addEventListener('click', ev => { const b = (ev.target as HTMLElement).closest<HTMLElement>('[data-a]'); if (!b || (b as HTMLButtonElement).disabled) return; sfx('ui'); acts[b.dataset.a!]?.(b.dataset.v ?? '', b); });
    this.ui.append(e); if (old) { const s = e.querySelector('.scroll,.cards'); if (s) s.scrollTop = old; } return e;
  }
  private top(title: string, right = this.purse()) { return `<div class="top"><button class="btn small" data-a="back">← 뒤로</button><h2>${title}</h2><span class="r">${right}</span></div>`; }
  private purse() { return `<span class="purse">${ICON.coin}${save.gold}</span><span class="purse">${ICON.wild}${save.wild}</span>`; }
  private get tall() { return innerHeight > innerWidth; }
  private get low() { return innerHeight < 520; }
  /** 휴대폰 화면(세로 또는 낮은 가로): 그림 메뉴를 쓴다 */
  private get mobile() { return this.tall || this.low; }
  private lay = '';
  /** 화면을 돌리면 로비를 새 모양에 맞춰 다시 그린다 */
  relayout() { if (this.el?.classList.contains('lobby') && this.lay !== `${this.tall}${this.low}`) this.menu(); }
  /** 화면 위에 잠깐 뜨는 알림 */
  note(s: string) { const e = document.createElement('div'); e.className = 'notice'; e.textContent = s; this.ui.append(e); setTimeout(() => e.remove(), 2300); }
  /** 휴대폰 뒤로 가기 버튼. 더 돌아갈 곳이 없으면 false */
  back() { const e = this.el; if (!e || e.classList.contains('lobby')) return false; for (const a of ['resume', 'back', 'no', 'quit', 'ok']) { const b = e.querySelector<HTMLElement>(`[data-a=${a}]`); if (b) { b.click(); return true; } } return false; }
  get shown() { return !!this.el; }
  private gift(g: Gift) {
    const n = new Map<string, number>(); for (const i of g.list ?? []) n.set(i, (n.get(i) ?? 0) + 1);
    return `<div class="gifts">${[...n].map(([i, k]) => this.mini(i, k)).join('')}${g.wild ? `<div class="gift wild"><span>🃏</span><b>만능 카드</b><small>×${g.wild}</small></div>` : ''}${g.gold ? `<div class="gift gold"><span>🪙</span><b>골드</b><small>+${g.gold}</small></div>` : ''}</div>`;
  }
  private mini(id: string, n: number) { const s = speciesById(id), R = RARITY[s.rarity], o = save.owned[id]; return `<div class="gift" style="--c:${R.css}"><img src="${dinoThumb(id)}" alt=""><b>${s.name}</b><small>${R.name} ×${n}</small><small>${o ? `★${o.star} 재료` : `${Math.min(NEED, valueOf(save, id))} / ${NEED}`}${[0, 1, 2, 3, 4].some(k => canMerge(save, id, k)) ? ' · <em>머지 가능</em>' : ''}</small></div>`; }
  private got(title: string, g: Gift, next: () => void) { sfx('rare'); this.open('pop', `<div class="panel wide"><h2>${title}</h2>${this.gift(g)}<button class="btn big" data-a="ok">좋아요!</button></div>`, { ok: next }); }

  // ── 1. 메인 로비 ──
  menu() {
    const late = refresh(save); grant(save); persist(); const p = save, s = speciesById(p.dino), o = p.owned[p.dino], t = trackOf(p, p.map), pl = placeOf(t), n = Object.keys(p.owned).length, mg = mergeables(p).length, boss = bossNow(p), kids = p.map === 'kids', zone = regionNow(p), dm = missionBadge(p, 'daily') + missionBadge(p, 'weekly'), cards = Object.keys(p.cards).reduce((q, i) => q + p.cards[i].reduce((a, b) => a + b, 0), 0), badge = (k: number | boolean) => k ? `<em class="badge">${k === true ? '!' : k}</em>` : '', ex = exploring(p)[0], acts: Acts = { play: () => this.app.play(), friends: () => this.app.friends(), select: () => this.select(), modes: () => this.modes(), maps: () => this.maps(), dex: () => this.dex(), cards: () => this.cards(), set: () => this.settings(), hero: () => this.detail(p.dino), daily: () => this.missions('daily'), attend: () => this.attendance(), shop: () => this.shop(), grow: () => this.growth() };
    this.app.show(p.dino, 'idle', this.tall ? -0.03 : 0.01, this.tall ? (innerHeight < 700 ? 0.085 : 0.035) : this.low ? 0 : 0.04, 0, TINTS[p.tint].color, s.plan === 'sauropod' && this.mobile ? 1.08 : this.tall ? 1.5 : this.low ? 1.35 : 1.05); this.from = () => this.menu(); this.lay = `${this.tall}${this.low}`;
    const ib = (a: string, name: string, icon: string, extra = '') => `<button class="ib" data-a="${a}" aria-label="${name}" title="${name}">${icon}${extra}</button>`;
    if (this.mobile) this.open('lobby mob', `<header><span class="pill">${ICON.coin}${p.gold}</span><span class="pill">${ICON.wild}${p.wild}</span>${ib('set', '설정', ICON.gear)}</header>
      <nav class="colL">${ib('modes', `게임 모드: ${MAPS.find(m => m.id === p.map)!.name}`, ICON.mode, `<i class="now">${{ kids: '🍼', basic: '⚔️', special: '🎁', boss: '' }[p.map]}</i>`)}${ib('grow', '능력치', ICON.grow)}</nav>
      <nav class="colR">${ib('daily', '미션', ICON.mission, badge(dm))}${ib('attend', '출석', ICON.attend, badge(canAttend(p)))}${ib('shop', '상점', ICON.shop)}</nav>
      <button class="status" data-a="hero"><b>${s.name}</b>${stars(o.star)}<span class="chips"><i>🏆 ${o.wins}승</i><i>💪 LV.${o.best}</i><i>🌱 ${mastery(o.xp).name}</i></span><small>${this.quip(s, o, boss)}</small></button>
      <div class="playrow"><button class="btn mapbtn" data-a="maps">${kids ? ICON.map : zicon(zone)}<span>맵<small>${kids ? `LV.${nextLevel(t)}` : REGIONS[zone].name}</small></span></button><button class="btn big start" data-a="play">${boss ? '보스 도전' : '게임 시작'}</button></div>
      <nav class="dock">${ib('select', '공룡 선택', `<img src="${dinoThumb(p.dino)}" alt="">`)}${ib('dex', '공룡 도감', ICON.dex)}${ib('cards', '카드 보관함', ICON.cards, badge(mg))}</nav>`, acts);
    else this.open('lobby', `<header><div class="brand"><b>공룡 배틀로얄</b><small>${p.title}</small></div><div class="r">${this.purse()}<button class="btn small" data-a="set" aria-label="설정">⚙️</button></div></header>
      <div class="lobbyL"><button class="mapbox" data-a="maps" style="${sky(nextLevel(t))}"><span>맵 LV.${nextLevel(t)}</span><b>${kids ? `${pl.def.icon} ${pl.name}` : REGIONS[zone].name}</b><small>${boss ? '⚔️ 보스가 기다려요!' : `다음 테마까지 ${toNextTheme(t)}승`}</small>${bar(boss ? 1 : (t.lv % PER_THEME) / PER_THEME)}</button>
        <button class="infobox" data-a="dex"><span>📖 공룡 도감</span><b>${n} / 50종</b>${bar(n / 50, 'g')}${ex ? `<small>찾는 중: ${speciesById(ex).name} ${valueOf(p, ex)}/${NEED}</small>` : '<small>모든 공룡을 만났어요!</small>'}</button>
        <button class="infobox" data-a="cards"><span>🃏 카드 보관함</span><b>${cards}장${badge(mg)}</b><small>${mg ? `머지할 수 있는 공룡 ${mg}종` : '승리하면 카드 1장!'}</small></button></div>
      <div class="lobbyC"><button class="heroname" data-a="hero"><b>${s.name}</b> ${stars(o.star)}<small>숙련도 ${mastery(o.xp).name} · 우승 ${o.wins}번 · 최고 LV.${o.best}</small></button></div>
      <div class="lobbyR"><button class="btn" data-a="attend">📅 출석 보상${badge(canAttend(p))}</button><button class="btn" data-a="daily">🎯 미션${badge(dm)}</button><button class="btn" data-a="select">🦖 공룡 선택</button><button class="btn" data-a="grow">💪 능력치</button><button class="btn" data-a="shop">🏪 상점</button>${ONLINE ? '<button class="btn" data-a="friends">👫 친구와 함께</button>' : ''}</div>
      <footer><button class="btn modebtn" data-a="modes"><small>게임 모드</small>${MAPS.find(m => m.id === p.map)!.name}</button><button class="btn big start" data-a="play">${boss ? '⚔️ 보스 도전' : '게임 시작'}</button></footer>`,
      acts);
    if ((late.cards ?? 0) + (late.wild ?? 0) > 0) this.note(`어제 못 받은 보상을 넣어 두었어요: 카드 ${late.cards}장, 만능 ${late.wild}장`);
    if (!p.tutorial) this.hello();
  }
  /** 로비 공룡 밑의 짧은 한마디 */
  private quip(s: Species, o: { games: number; wins: number; best: number }, boss: boolean) {
    const l = [s.desc.replace(/ \(.*/, '')]; if (boss) return '보스가 콧김을 뿜으며 기다려요!';
    l.push(!o.games ? '첫 경기를 앞두고 두근두근!' : !o.wins ? `${o.games}전 0승, 오늘은 다르다!` : o.wins / o.games >= 0.5 && o.games > 3 ? '이 구역 최고의 말썽꾼!' : `왕관 ${o.wins}개째 수집 중!`);
    if (o.games) l.push(o.best >= 50 ? '신이 되어 본 공룡이에요' : o.best >= 30 ? '어른까지 커 본 몸이에요' : '아직 더 클 수 있어요!'); return pick(l);
  }
  private hello() {
    save.tutorial = true; persist(); const s = speciesById(save.dino);
    this.open('pop', `<div class="panel"><h2>첫 공룡을 만났어요!</h2><img class="bigimg" src="${dinoThumb(s.id)}" alt=""><p class="sub"><b>${s.name}</b></p><p class="note">먹이를 먹고 자라 마지막 한 마리가 되면 <b>공룡 카드</b>를 받아요. 같은 카드 2장을 다섯 번 합치면 새 공룡이 열려요. 부딪히면 레벨이 높은 쪽이 이기니 큰 공룡은 피하세요. <b>빨간 선</b>을 넘으면 바로 탈락이에요!</p><button class="btn big" data-a="ok">모험 시작</button></div>`, { ok: () => this.menu() });
  }
  // ── 2. 공룡 선택 ──
  select() {
    this.tab = speciesById(save.dino).diet; let cur = save.dino;
    const e = this.open('select', `${this.top('공룡 선택')}<div class="pane"><div class="tabs"></div><div class="cards"></div></div><div class="detail"></div>`, {
      back: () => this.menu(), tab: v => { this.tab = v as Diet; list(); }, go: () => { save.dino = cur; persist(); this.app.play(); }, use: () => { save.dino = cur; persist(); this.menu(); }, more: () => { this.from = () => this.select(); this.detail(cur); }, pick: v => { cur = v; if (save.owned[v]) { save.dino = v; persist(); } list(); info(); },
    });
    const list = () => {
      e.querySelector('.tabs')!.innerHTML = (['carn', 'herb'] as Diet[]).map(d => `<button data-a="tab" data-v="${d}" class="${d} ${d === this.tab ? 'on' : ''}">${DIET_NAME[d]} ${owned().filter(s => s.diet === d).length}/25</button>`).join('');
      e.querySelector('.cards')!.innerHTML = SPECIES.filter(s => s.diet === this.tab).sort((a, b) => +!!save.owned[b.id] - +!!save.owned[a.id] || valueOf(save, b.id) - valueOf(save, a.id)).map(s => { const o = save.owned[s.id]; return `<button class="card ${s.diet} ${o ? '' : 'lock'} ${s.id === cur ? 'on' : ''}" data-a="pick" data-v="${s.id}"><img src="${dinoThumb(s.id)}" alt=""><b>${s.name}</b>${o ? stars(o.star) : `<small>🔒 ${valueOf(save, s.id)}/${NEED}</small>`}</button>`; }).join('');
    };
    const info = () => {
      const s = speciesById(cur), o = save.owned[cur]; this.app.show(s.id, 'idle', this.tall ? 0 : 0.27, this.tall ? 0.19 : this.low ? 0.21 : 0.16, 0, o ? TINTS[save.tint].color : 0x222222, this.tall ? 1.1 : this.low ? 2.3 : 1.35);
      e.querySelector('.detail')!.innerHTML = `<div class="h"><h3>${s.name}</h3><span class="tag ${s.diet}">${DIET_NAME[s.diet]}</span>${o ? stars(o.star) : '🔒'}</div><p>${s.desc}</p>${this.meters(s, o?.star ?? 1)}<p>${skill(s.id).icon} <b>${skill(s.id).name}</b></p><div class="two"><button class="btn" data-a="more">자세히</button>${o ? '<button class="btn big" data-a="go">이 공룡으로 시작</button>' : `<button class="btn" disabled>카드 ${needOf(save, s.id)}장 더 필요</button>`}</div>`;
    };
    list(); info();
  }
  private meters(s: Species, star: number) { const t = statsOf(s, star, 2, 0, save.up), m = (n: string, v: number, txt: string) => `<div class="meter"><span>${n}</span>${bar(v)}<small>${txt}</small></div>`; return m('스테미나', t.sta / 165, String(Math.round(t.sta))) + m('스킬 회복', (1.4 - t.cd) / 0.8, `${(skill(s.id).cd * t.cd).toFixed(1)}초`) + m('숨 고르기', t.regen / 1.4, `${Math.round(t.regen * 100)}%`); }
  // ── 3. 게임 모드 ──
  modes() {
    const draw = () => { const b = bossNow(save); this.open('solid maps', `${this.top('게임 모드')}<div class="mapcards">${MAPS.map(m => { const q = trackOf(save, m.id); return `<button class="mapcard ${m.id === save.map ? 'on' : ''}" data-a="pick" data-v="${m.id}"><img src="${IMG[m.id]}" alt=""><div><h3>${m.name}</h3><p>${m.desc}</p><p class="tip">${m.tip}</p><p class="tip">맵 LV.${nextLevel(q)} ${placeOf(q).def.icon} ${placeOf(q).name}</p></div></button>`; }).join('')}</div><div class="two center">${ONLINE && this.mobile ? `<button class="btn frbtn" data-a="friends" aria-label="친구와 함께">${ICON.friends}</button>` : ''}${b ? '<button class="btn" data-a="prac">연습 경기</button>' : ''}<button class="btn big" data-a="go">${b ? '⚔️ 보스 도전' : '이 모드로 시작'}</button></div>`,
      { back: () => this.menu(), friends: () => this.app.friends(), pick: v => { save.map = v as MapId; persist(); draw(); }, go: () => this.app.play(), prac: () => this.app.play(save.map, true) }); }; draw();
  }
  // ── 상점: 아직 버튼만 있다 (결제 없음) ──
  private shop() {
    const item = (icon: string, name: string) => `<button class="good" data-a="soon">${icon}<b>${name}</b><small>준비 중</small></button>`;
    this.open('solid shop', `${this.top('상점')}<div class="goods">${item(ICON.coin, '골드 구매')}${item(ICON.noads, '광고 끄기 구매')}${item(ICON.dex, '공룡 도감 구매')}</div>`, { back: () => this.menu(), soon: () => this.note('준비 중이에요!') });
  }
  // ── 4. 카드 보관함 ──
  cards() {
    this.from = () => this.cards(); const have = SPECIES.filter(s => valueOf(save, s.id) > 0).sort((a, b) => +mergeables(save).includes(b.id) - +mergeables(save).includes(a.id) || valueOf(save, b.id) - valueOf(save, a.id)), left = shopLeft(save);
    this.open('solid cardbox', `${this.top('카드 보관함')}<div class="scroll"><div class="tools"><button class="btn" data-a="all" ${mergeables(save).length ? '' : 'disabled'}>✨ 모두 머지 (${mergeables(save).length}종)</button><button class="btn" data-a="buy" ${left > 0 && save.gold >= META.shop.gold ? '' : 'disabled'}>🪙 ${META.shop.gold} → 🃏 만능 1장<small>오늘 ${left}번 남음</small></button></div>
      <h3>탐사 중인 공룡 <small>카드가 가장 잘 나와요</small></h3><div class="cardgrid">${exploring(save).map(i => this.tile(speciesById(i))).join('') || '<p>모든 공룡을 찾았어요!</p>'}</div>
      <h3>가지고 있는 카드</h3><div class="cardgrid">${have.map(s => this.tile(s)).join('') || '<p>아직 카드가 없어요. 경기에서 우승하거나 미션을 끝내면 받을 수 있어요.</p>'}</div></div>`,
      { back: () => this.menu(), one: v => this.merging(v), buy: () => { if (buyWild(save)) { persist(); sfx('rare'); } this.cards(); }, all: () => {
        const opened: string[] = []; let n = 0; for (const i of mergeables(save)) { const r = mergeAll(save, i); n += r.n; if (r.unlocked) opened.push(i); } grant(save); persist(); const next = () => { const i = opened.shift(); if (i) this.unlocked(i, next); else this.cards(); }; sfx('merge'); this.note(`${n}번 머지했어요!`); next();
      } });
  }
  private tile(s: Species) { const c = save.cards[s.id] ?? [0, 0, 0, 0, 0, 0], o = save.owned[s.id], can = [0, 1, 2, 3, 4].some(k => canMerge(save, s.id, k)), R = RARITY[s.rarity], v = valueOf(save, s.id); return `<button class="tile ${o ? '' : 'lock'} ${can ? 'can' : ''}" style="--c:${R.css}" data-a="one" data-v="${s.id}"><em>${R.name}</em><img src="${dinoThumb(s.id)}" alt=""><b>${s.name}</b>${o ? stars(o.star) : bar(v / NEED)}<small>${o ? `별 재료 ${v}장` : `${Math.min(v, NEED)} / ${NEED}장`}</small><small class="pips">${c.map((n, i) => n ? `<i class="s${i}">${i ? i + '단계' : '기본'} ${n}</i>` : '').join('')}</small>${can ? '<strong>머지 가능</strong>' : ''}</button>`; }
  // ── 5. 카드 머지 ──
  private merging(id: string) {
    const s = speciesById(id), o = save.owned[id], c = save.cards[id] ?? [0, 0, 0, 0, 0, 0], max = maxStage(save, id), left = needOf(save, id), sp = surplus(save, id), back = this.from;
    const e = this.open('solid merging', `${this.top('카드 머지')}<div class="scroll"><div class="mergehead"><img class="${o ? '' : 'dark'}" src="${dinoThumb(id)}" alt=""><div><h3>${s.name} ${o ? stars(o.star) : '🔒'}</h3><p>${o ? (max ? `별 ${o.star + 1}개에는 ${max}단계 카드 1장이 필요해요` : '별 5개를 모두 모았어요!') : `해금까지 기본 카드 ${left}장 분량이 남았어요`}</p>${o ? '' : bar(valueOf(save, id) / NEED)}</div></div>
      <div class="ladder">${STAGE_NAME.map((n, i) => { const goal = i === (o ? max : 5) && (!o || max > 0); return `<div class="step s${i} ${goal ? 'goal' : ''}"><small>${goal ? (o ? '별 재료' : '해금!') : n}</small><div class="cardface">${goal && !o ? '🔓' : `<img src="${dinoThumb(id)}" alt="">`}<b>${goal && !o ? '' : '×' + c[i]}</b></div>${i < 5 ? `<button class="btn small" data-a="m" data-v="${i}" ${canMerge(save, id, i) ? '' : 'disabled'}>2장 → 1장</button>` : ''}</div>`; }).join('')}</div>
      <div class="stagebox"></div><div class="tools"><button class="btn big" data-a="all" ${[0, 1, 2, 3, 4].some(k => canMerge(save, id, k)) ? '' : 'disabled'}>✨ 한 번에 머지</button>
      <button class="btn" data-a="w1" ${save.wild && left ? '' : 'disabled'}>🃏 만능 1장 쓰기</button><button class="btn" data-a="wmax" ${save.wild && left ? '' : 'disabled'}>🃏 ${Math.min(save.wild, left)}장 쓰기</button>
      ${o ? `<button class="btn" data-a="star">⭐ 별 올리기</button>` : `<button class="btn" data-a="wish">🔍 이 공룡 먼저 찾기</button>`}${sp ? `<button class="btn" data-a="rec">♻️ 남는 카드 → 만능 ${sp}장</button>` : ''}</div><p class="note light">같은 공룡, 같은 단계 카드 2장을 합치면 다음 단계 1장이 돼요. 다섯 번 합치면(기본 카드 32장) 공룡이 해금돼요.</p></div>`, {
      back: () => back(), m: v => play(+v, false), all: () => play(-1, true), w1: () => { useWild(save, id, 1); persist(); this.merging(id); }, wmax: () => { useWild(save, id, save.wild); persist(); sfx('rare'); this.merging(id); }, star: () => this.starring(id), rec: () => { recycle(save, id); persist(); this.merging(id); }, wish: () => { wish(save, id); persist(); this.note(`${s.name} 카드가 더 잘 나와요!`); this.merging(id); },
    });
    const play = (k: number, all: boolean) => { // 두 장이 날아와 합쳐지며 다음 단계 카드가 튀어나온다
      let to = 0, un = false; if (all) { const was = [...(save.cards[id] ?? [])], r = mergeAll(save, id); un = r.unlocked; to = un ? 5 : save.cards[id].reduce((q, n, i) => n > (was[i] ?? 0) ? i : q, 0); } else { const r = merge(save, id, k); if (!r.ok) return; to = r.stage; un = r.unlocked; } grant(save); persist(); sfx('merge');
      const from = Math.max(0, to - 1), f = (n: number, x: string) => `<div class="cardface s${n} ${x}"><img src="${dinoThumb(id)}" alt=""><b>${STAGE_NAME[n]}</b></div>`; e.querySelectorAll('button').forEach(b => b.disabled = true);
      const box = e.querySelector('.stagebox')!; box.innerHTML = `${f(from, 'l')}${f(from, 'rr')}<i class="flash"></i>${Array.from({ length: 14 }, (_, i) => `<i class="spark" style="--a:${i * 25.7}deg"></i>`).join('')}${f(to, 'new')}`; box.classList.add('on'); box.scrollIntoView({ block: 'center' });
      setTimeout(() => { if (this.el !== e) return; if (un) this.unlocked(id, () => this.merging(id)); else this.merging(id); }, 1500);
    };
  }
  private unlocked(id: string, next: () => void) {
    const s = speciesById(id); sfx('unlock'); this.app.show(id, 'win', this.tall ? 0 : 0.2, this.tall ? 0.18 : 0);
    this.open('result win', `<div class="panel"><h1>새 공룡 해금!</h1><p class="sub"><b>${s.name}</b></p><p class="note">${s.desc}</p><p>${SKILLS[id].icon} ${SKILLS[id].name}: ${SKILLS[id].desc}</p><button class="btn big" data-a="use">이 공룡 고르기</button><button class="btn" data-a="ok">확인</button></div>`, { ok: next, use: () => { save.dino = id; persist(); next(); } });
  }
  // ── 6. 공룡 도감 ──
  dex() {
    this.from = () => this.dex(); const n = owned().length;
    const group = (d: Diet) => `<h3>${DIET_NAME[d]} 공룡 ${owned().filter(s => s.diet === d).length} / 25</h3><div class="dexgrid">${SPECIES.filter(s => s.diet === d).map(s => { const o = save.owned[s.id]; return `<button class="dexcard ${d} ${o ? '' : 'lock'}" data-a="one" data-v="${s.id}"><img src="${dinoThumb(s.id)}" alt=""><div><b>${s.name}${o?.wins ? ' <em>우승</em>' : ''}</b>${o ? `${stars(o.star)}<p>${s.desc}</p>` : `<p>🔒 머지 ${valueOf(save, s.id)} / ${NEED}</p>${bar(valueOf(save, s.id) / NEED)}`}</div></button>`; }).join('')}</div>`;
    this.open('solid dex', `${this.top('공룡 도감', `${n} / 50종 · 새 공룡 ${n - 1} / 49`)}<div class="scroll">${bar(n / 50, 'g')}<h3>성장 단계</h3><div class="foodgrid skins">${SKINS.map((s, i) => `<div><img src="${skinThumb(i)}" alt=""><b>${s.name} 공룡</b><small>LV.${s.lv}${['', ' 능력 깨어남', ' 능력 최대', ' 스킬 1번', ' 스킬 2번', ' 궁극 능력'][i]}</small></div>`).join('')}</div>${group('carn')}${group('herb')}
      <h3>먹이</h3><div class="foodgrid">${FOODS.map(f => `<div><img src="${foodThumb(f.id)}" alt=""><b>${f.name}</b><small>${f.diet === 'gold' ? '누구나 +2' : DIET_NAME[f.diet]}</small></div>`).join('')}</div><h3>아이템전 아이템</h3><div class="foodgrid">${Object.values(ITEMS).map(i => `<div><span class="ico">${i.icon}</span><b>${i.name}</b><small>${i.desc}</small></div>`).join('')}</div></div>`, { back: () => this.menu(), one: v => this.detail(v) });
  }
  // ── 7·10. 공룡 상세(잠금 포함) · 스킬 상세 ──
  detail(id: string) {
    const s = speciesById(id), o = save.owned[id], k = skill(id), t = statsOf(s, o?.star ?? 1, 5, 0, save.up), R = RARITY[s.rarity], back = this.from, m = o ? mastery(o.xp) : null, again = () => { this.from = back; this.detail(id); };
    const sk = (i: string, n: string, lv: number, d: string, cd = '') => `<div class="skill"><span>${i}</span><div><b>${n}</b> <small>LV.${lv}부터${cd ? ` · ${cd}` : ''}</small><p>${d}</p></div></div>`;
    this.open('solid detailpage', `${this.top(s.name)}<div class="scroll split"><div class="left"><div class="portrait ${o ? '' : 'dark'}" style="--c:${R.css}"><img src="${dinoThumb(id)}" alt=""></div><p><span class="tag ${s.diet}">${DIET_NAME[s.diet]}</span> <span class="tag" style="background:${R.css}">${R.name}</span> ${o ? stars(o.star) : ''}</p><p>${s.desc}</p>
      ${o ? `<p>숙련도 <b>${m!.name}</b>${m!.next ? ` (${o.xp} / ${m!.next})` : ''}<br>경기 ${o.games} · 우승 ${o.wins} · 최고 LV.${o.best}</p>` : `<div class="lockbox"><b>🔒 해금 조건</b><p>기본 카드 ${NEED}장을 2장씩 5번 머지</p>${bar(valueOf(save, id) / NEED)}<p>${valueOf(save, id)} / ${NEED}장 · ${needOf(save, id)}장 남음</p></div>`}
      <div class="tools"><button class="btn" data-a="merge">🃏 카드 머지</button>${o ? `<button class="btn" data-a="star">⭐ 별 올리기</button>` : `<button class="btn" data-a="wish">🔍 먼저 찾기</button>`}<button class="btn" data-a="cmp">⚖️ 비교</button>${o && id !== save.dino ? '<button class="btn big" data-a="use">선택하기</button>' : ''}</div></div>
      <div class="rightp"><h3>능력치</h3><div class="sheet">${this.meters(s, o?.star ?? 1)}<p>성장 특성: <b>${TRAIT[s.trait]}</b> <small>(별 2개부터 자라요)</small></p></div><h3>생존 스킬</h3><div class="sheet">${sk(DASH.icon, `1번 ${DASH.name}`, 30, DASH.desc, `${(DASH.cd * t.cd).toFixed(1)}초`)}${sk(k.icon, `2번 ${k.name}`, 40, k.desc, `${(k.cd * t.cd).toFixed(1)}초`)}${sk('🌟', `궁극 ${ULT[s.ult].name}`, 50, ULT[s.ult].desc)}</div>
      ${o ? `<h3>꾸미기 색</h3><div class="tints">${Object.entries(TINTS).map(([i, q]) => `<button data-a="tint" data-v="${i}" class="${save.tint === i ? 'on' : ''}" style="background:${hex(q.color)}" ${save.tints.includes(i) ? '' : 'disabled'}>${save.tints.includes(i) ? q.name : '🔒'}</button>`).join('')}</div>` : ''}</div></div>`,
      { back: () => back(), merge: () => { this.from = again; this.merging(id); }, star: () => { this.from = again; this.starring(id); }, wish: () => { wish(save, id); persist(); this.note(`${s.name} 카드가 더 잘 나와요!`); }, cmp: () => { this.from = again; this.compare(save.dino === id ? owned().find(q => q.id !== id)?.id ?? SPECIES.find(q => q.id !== id)!.id : save.dino, id); }, use: () => { save.dino = id; persist(); this.menu(); }, tint: v => { save.tint = v; persist(); again(); } });
  }
  // ── 8. 별 등급 업그레이드 ──
  private starring(id: string) {
    const s = speciesById(id), o = save.owned[id]; if (!o) return this.merging(id); const c = starCost(save, id), have = c ? save.cards[id]?.[c.stage] ?? 0 : 0, a = statsOf(s, o.star, 5), b = statsOf(s, Math.min(5, o.star + 1), 5), back = this.from, dc = Math.round((difficultyOf(1, Math.min(5, o.star + 1)).v - difficultyOf(1, o.star).v) * 100);
    const row = (n: string, x: string, y: string) => `<tr><td>${n}</td><td>${x}</td><td>${c ? '→' : ''}</td><td><b>${c ? y : ''}</b></td></tr>`;
    this.open('solid starring', `${this.top('별 올리기')}<div class="panel wide"><img class="bigimg" src="${dinoThumb(id)}" alt=""><h2>${s.name}</h2><p class="bigstars">${stars(o.star)}</p><table>${row('스테미나', a.sta.toFixed(0), b.sta.toFixed(0))}${row('스테미나 회복', pct(a.regen / 2) * 2 + '%', pct(b.regen / 2) * 2 + '%')}${row('스킬 쿨타임', (skill(id).cd * a.cd).toFixed(1) + '초', (skill(id).cd * b.cd).toFixed(1) + '초')}${row('스킬 효과', pct(a.skill / 2) * 2 + '%', pct(b.skill / 2) * 2 + '%')}${row(`특성: ${TRAIT[s.trait]}`, `${o.star - 1}단계`, `${o.star}단계`)}</table>
      ${c ? `<p class="sub">${c.stage}단계 카드 <b>${have} / 1</b> · 골드 <b>${save.gold} / ${c.gold}</b></p><button class="btn big" data-a="up" ${canStar(save, id) ? '' : 'disabled'}>⭐ 별 ${o.star + 1}개로!</button><button class="btn" data-a="merge">카드 머지하러 가기</button><p class="note">별이 오르면 상대도 아주 조금(+${dc}%) 강해져요. 레벨이 높은 쪽이 이기는 규칙은 그대로예요.</p>` : '<p class="sub">최고 등급이에요!</p>'}</div>`,
      { back: () => back(), up: () => { if (starUp(save, id)) { grant(save); persist(); sfx('unlock'); this.note(`${s.name} 별 ${save.owned[id].star}개!`); } this.from = back; this.starring(id); }, merge: () => { this.from = () => { this.from = back; this.starring(id); }; this.merging(id); } });
  }
  // ── 9. 능력치 비교 ──
  private compare(a: string, b: string) {
    const back = this.from, A = speciesById(a), B = speciesById(b), x = statsOf(A, save.owned[a]?.star ?? 1, 2), y = statsOf(B, save.owned[b]?.star ?? 1, 2), opts = (v: string) => SPECIES.map(s => `<option value="${s.id}" ${s.id === v ? 'selected' : ''}>${save.owned[s.id] ? '' : '🔒 '}${s.name}</option>`).join('');
    const row = (n: string, p: number, q: number, f: (v: number) => string, low = false) => `<tr><td class="${(low ? p < q : p > q) ? 'best' : ''}">${f(p)}</td><th>${n}</th><td class="${(low ? q < p : q > p) ? 'best' : ''}">${f(q)}</td></tr>`, txt = (n: string, p: string, q: string) => `<tr><td>${p}</td><th>${n}</th><td>${q}</td></tr>`, F = (v: number) => v.toFixed(0), P = (v: number) => (v * 100).toFixed(0) + '%';
    const e = this.open('solid compare', `${this.top('능력치 비교')}<div class="scroll"><div class="vs"><div><img src="${dinoThumb(a)}" alt=""><select data-s="0">${opts(a)}</select></div><b>VS</b><div><img src="${dinoThumb(b)}" alt=""><select data-s="1">${opts(b)}</select></div></div><table>${txt('별', stars(save.owned[a]?.star ?? 1), stars(save.owned[b]?.star ?? 1))}${row('이동 속도', x.speed, y.speed, v => v.toFixed(2))}${row('스테미나', x.sta, y.sta, F)}${row('회복 속도', x.regen, y.regen, P)}${row('가속 쿨타임', DASH.cd * x.cd, DASH.cd * y.cd, v => v.toFixed(1) + '초', true)}${row('스킬 쿨타임', skill(a).cd * x.cd, skill(b).cd * y.cd, v => v.toFixed(1) + '초', true)}${txt('고유 스킬', skill(a).name, skill(b).name)}${txt('성장 특성', TRAIT[A.trait], TRAIT[B.trait])}${txt('궁극 능력', ULT[A.ult].name, ULT[B.ult].name)}</table><p class="note light">청년 공룡(LV.20) 기준이에요. 별 1개에서는 이동 속도가 모두 같아요.</p></div>`, { back: () => back() });
    e.querySelectorAll('select').forEach(q => q.addEventListener('change', () => { this.from = back; this.compare(...(q.dataset.s === '0' ? [q.value, b] : [a, q.value]) as [string, string]); }));
  }
  // ── 11. 맵 지도: 난이도 지역 5곳 ──
  maps() { if (save.map === 'kids') this.themes(); else this.world(regionNow(save)); }
  private world(cur: number) {
    const t = trackOf(save, save.map), top = topRegion(t), r = REGIONS[cur], open = cur <= top, next = REGIONS[cur + 1], boss = bossReady(t) && cur === top, back = () => this.menu(); this.from = () => this.world(cur);
    const pos = [[24, 84, 9, 66], [70, 68, 29, 32], [28, 50, 50, 66], [71, 32, 71, 32], [34, 17, 91, 62]], way = (x: number, y: number) => pos.map((p, i) => { if (!i) return `M${p[x]} ${p[y]}`; const q = pos[i - 1]; return x ? `C${(q[x] + p[x]) / 2} ${q[y]} ${(q[x] + p[x]) / 2} ${p[y]} ${p[x]} ${p[y]}` : `C${q[x]} ${(q[y] + p[y]) / 2} ${p[x]} ${(q[y] + p[y]) / 2} ${p[x]} ${p[y]}`; }).join(' ');
    const road = (c: string, x: number, y: number) => `<svg class="road ${c}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${way(x, y)}"/><path class="dot" d="${way(x, y)}"/></svg>`;
    const state = !open ? (r.boss > t.boss && t.lv >= r.need ? '보스를 이기면 열려요' : `${r.need - t.lv}승 더 하면 열려요${r.boss > t.boss ? ' (보스도 이겨야 해요)' : ''}`) : cur < top ? '이미 지나온 곳이에요. 골드를 모을 수 있어요' : boss ? '보스가 길을 막고 있어요!' : next ? `${next.name}까지 ${next.need - t.lv}승` : `맵 LV.${nextLevel(t)} 도전 중`;
    const lo = r.need, hi = next?.need ?? lo + 100, prog = !open ? t.lv / r.need : cur < top ? 1 : (t.lv - lo) / (hi - lo);
    this.open('solid world', `${this.top('맵 지도', `<span class="purse">${ICON.coin}${save.gold}</span>`)}<div class="wmap">${road('p', 0, 1)}${road('l', 2, 3)}${pos.map((q, i) => [[96 - q[0], q[1] - 3, q[2] - 7, 100 - q[3]], [q[0] > 50 ? 48 : 58, q[1] + 6, q[2] + 6, 104 - q[3]]].map((d, j) => `<span class="deco" style="--px:${d[0]}%;--py:${d[1]}%;--lx:${d[2]}%;--ly:${d[3]}%;--s:${j ? 26 : 38}px">${zicon(i)}</span>`).join('')).join('')}${REGIONS.map((q, i) => `<button class="node ${i > top ? 'lock' : ''} ${i === cur ? 'on' : ''}" data-a="pick" data-v="${i}" aria-label="${q.name}" style="--px:${pos[i][0]}%;--py:${pos[i][1]}%;--lx:${pos[i][2]}%;--ly:${pos[i][3]}%;--c:${q.color}">${zicon(i)}${i > top ? `<i class="lk">${ICON.lock}</i>` : ''}${i === top ? `<img class="here" src="${dinoThumb(save.dino)}" alt="">` : ''}</button>`).join('')}</div>
      <div class="winfo"><div class="wt"><h3>${r.name}</h3><p>${r.desc}</p><p class="wchips"><i>${ICON.coin}×${r.gold}</i><i>${ICON.grow}${r.cap ? `${r.cap}개까지` : '없음'}</i>${cur >= SKILL_REGION ? `<i>${ICON.dice}스킬 변경</i>` : ''}</p>${bar(prog, 'g')}<small>${state}</small></div><div class="wb"><button class="btn big" data-a="go" ${open ? '' : 'disabled'}>${boss ? '보스 도전' : '시작'}</button><button class="btn small" data-a="themes">테마</button></div></div>
      <nav class="zones">${REGIONS.map((q, i) => `<button data-a="pick" data-v="${i}" class="${i === cur ? 'on' : ''} ${i > top ? 'lock' : ''}" style="--c:${q.color}">${i > top ? ICON.lock : zicon(i)}<b>${q.name.replace(' ', ' <br>')}</b></button>`).join('')}</nav>`,
      { back, pick: v => { const i = +v; if (i <= top) { save.region = i; persist(); } this.world(i); }, go: () => this.app.play(), themes: () => this.themes() });
  }
  // ── 골드로 성장: 능력치 찍기 · 스킬 바꾸기 ──
  growth() {
    const p = save, n = upSum(p.up), cap = upCap(p), s = speciesById(p.dino), k = skill(p.dino), can = canReroll(p), sk = p.owned[p.dino].skill, top = topRegion(p.maps.main), back = () => this.menu(); this.from = () => this.growth();
    const row = (key: UpKey, name: string, val: string) => { const b = (c: number) => { const g = upPrice(p, c); return `<button class="btn plus" data-a="up" data-v="${key}:${c}" ${g !== null && p.gold >= g ? '' : 'disabled'}><b>+${c}</b><span>${ICON.coin}${g ?? '–'}</span></button>`; }; return `<div class="uprow"><span class="uic">${ICON[key]}</span><div><b>${name}</b><em>${val}</em><small>${p.up[key]}개</small></div>${b(1)}${b(10)}</div>`; }, v = (q: number) => (q * UP_STEP).toFixed(1);
    this.open('solid grow', `${this.top('능력치', `<span class="purse">${ICON.coin}${p.gold}</span>`)}<div class="scroll gcols"><div class="sheet">${cap ? `<div class="uphead"><b>${n} / ${cap}개</b>${bar(n / cap)}<small>1개에 0.1씩 올라요. 모든 공룡에게 적용돼요.${n >= cap ? ` ${top < 4 ? `${REGIONS[top + 1].name}에 가면 더 찍을 수 있어요.` : '모두 찍었어요!'}` : ` 다음 1개는 ${upCost(n)} 골드`}</small></div>` : `<div class="locked">${ICON.lock}<p><b>야생의 숲</b>부터 찍을 수 있어요<br><small>${REGIONS[1].need - p.maps.main.lv}승 더 하면 열려요</small></p></div>`}
      ${row('sta', '스테미나', `+${v(p.up.sta)}`)}${row('cd', '스킬 쿨타임', `-${v(p.up.cd)}%`)}${row('spd', '속도', `+${v(p.up.spd)}%`)}</div>
      <div class="sheet"><div class="skhead"><img src="${dinoThumb(p.dino)}" alt=""><div><small>${s.name}의 스킬</small><b>${k.icon} ${k.name}</b></div></div><p>${k.desc}</p>${can ? `<button class="btn big dicebtn" data-a="roll" ${p.gold >= META.reroll ? '' : 'disabled'}>${ICON.dice}<span>스킬 랜덤 변경</span><span class="price">${ICON.coin}${META.reroll}</span></button>${sk ? '<button class="btn small" data-a="orig">원래 스킬로 되돌리기 (무료)</button>' : ''}` : `<div class="locked">${ICON.lock}<p><b>위험한 밀림</b>부터 바꿀 수 있어요</p></div>`}</div></div>`,
      { back, up: q => { const [key, c] = q.split(':'); if (buyUp(p, key as UpKey, +c)) { persist(); sfx('rare'); } this.growth(); }, orig: () => { delete p.owned[p.dino].skill; persist(); this.growth(); }, roll: () => { const q = reroll(p, p.dino); persist(); if (!q) return; sfx('unlock'); this.growth(); this.note(`새 스킬: ${SKILLS[q].icon} ${SKILLS[q].name}`); this.el?.querySelector('.skhead')?.classList.add('fresh'); } });
  }
  // ── 12. 테마 해금 ──
  private themes() {
    const t = trackOf(save, save.map), cyc = Math.floor((nextLevel(t) - 1) / 100), kids = save.map === 'kids', b = bossOf(cyc);
    this.open('solid mapsview', `${this.top(`${kids ? '유아용 맵' : '테마'}`, `이긴 횟수 ${t.lv}`)}<div class="scroll"><p class="note light">이길 때마다 맵 레벨이 1 올라요. ${cyc + 1}번째 여행: <b>${MOODS[cyc % MOODS.length].name}</b></p><div class="themes">${THEMES.map((d, i) => { const lo = cyc * 100 + i * 10 + 1, open = t.lv >= lo - 1, now = nextLevel(t) >= lo && nextLevel(t) <= lo + 9, done = Math.max(0, Math.min(10, t.lv - lo + 1)); return `<div class="theme ${open ? '' : 'lock'} ${now ? 'now' : ''}" style="${sky(lo)}"><span>${open ? d.icon : '🔒'}</span><b>${placeAt(lo).name}</b><small>LV.${lo}~${lo + 9}</small><small>${open ? d.desc : `${lo - 1 - t.lv}승 더 필요해요`}</small>${bar(done / 10)}</div>`; }).join('')}
      <div class="theme boss ${bossReady(t) ? 'now' : 'lock'}"><span>${bossReady(t) ? '⚔️' : '🔒'}</span><b>${bossReady(t) ? b.name : '???'}</b><small>${b.title}</small><small>${bossReady(t) ? '이기면 새로운 여행이 열려요!' : '10개 테마를 모두 끝내면 나타나요'}</small></div></div></div>`, { back: () => kids ? this.menu() : this.maps() });
  }
  // ── 15·16. 일일 · 주간 미션 ──
  missions(k: 'daily' | 'weekly') {
    refresh(save); const l = save[k].list, all = l.every(m => m.n >= m.goal), r = META[k];
    this.open('solid missions', `${this.top('미션')}<div class="tabs center"><button data-a="tab" data-v="daily" class="herb ${k === 'daily' ? 'on' : ''}">오늘 ${missionBadge(save, 'daily') || ''}</button><button data-a="tab" data-v="weekly" class="carn ${k === 'weekly' ? 'on' : ''}">이번 주 ${missionBadge(save, 'weekly') || ''}</button></div><div class="scroll">${l.map(m => `<div class="mission ${m.got ? 'done' : ''}"><div><b>${missionText(m)}</b>${bar(m.n / m.goal, 'g')}<small>${m.n} / ${m.goal} · 보상 🎴 카드 ${r.cards}장${k === 'weekly' ? ` + 🃏 ${META.weekly.wild}장` : ''} + 🪙 ${r.gold}</small></div><button class="btn small" data-a="get" data-v="${m.id}" ${ready(m) ? '' : 'disabled'}>${m.got ? '완료' : '받기'}</button></div>`).join('')}
      ${k === 'daily' ? `<div class="mission bonus"><div><b>오늘 미션 모두 끝내기</b><small>보상 🃏 만능 카드 ${META.daily.allWild}장 (원하는 공룡에 쓸 수 있어요)</small></div><button class="btn small" data-a="all" ${all && !save.daily.all ? '' : 'disabled'}>${save.daily.all ? '완료' : '받기'}</button></div>` : ''}</div>`,
      { back: () => this.menu(), tab: v => this.missions(v as 'daily'), get: v => { const g = claim(save, k, v); persist(); if (g) this.got('미션 완료!', g, () => this.missions(k)); }, all: () => { const g = claimAll(save); persist(); if (g) this.got('오늘 미션 모두 완료!', g, () => this.missions(k)); } });
  }
  // ── 17. 출석 보상 ──
  attendance() {
    const can = canAttend(save), at = save.attend.count % 7, done = can ? at : (at || 7);
    this.open('solid attend', `${this.top('출석 보상')}<div class="panel wide"><h2>7일 출석판</h2><div class="days">${META.attend.map((g, i) => `<div class="${i < done ? 'got' : ''} ${can && i === at ? 'now' : ''}"><small>${i + 1}일</small><span>${g.cards ? '🎴' : g.wild ? '🃏' : '🪙'}</span><b>${g.cards ? `카드 ${g.cards}` : g.wild ? `만능 ${g.wild}` : g.gold}</b></div>`).join('')}</div><p class="sub">연속 ${save.attend.streak}일째${streakBonus(save.attend.streak + 1) ? ` · 연속 보너스 카드 +${streakBonus(save.attend.streak + 1)}` : ' · 3일 연속부터 카드가 더 나와요'}</p><button class="btn big" data-a="get" ${can ? '' : 'disabled'}>${can ? '오늘 보상 받기' : '내일 또 만나요!'}</button></div>`,
      { back: () => this.menu(), get: () => { const g = attend(save); grant(save); persist(); if (g) this.got('출석 완료!', g, () => this.attendance()); } });
  }
  // ── 13. 보스 등장 ──
  bossIntro(b: BossDef, start: () => void) {
    this.open('bossin', `<div class="bossbox"><p>${b.title}</p><h1>${b.name}</h1><p class="say">${b.intro}</p><div class="rules"><span>🍖 먹이를 먹어 보스보다 레벨을 높이세요</span><span>💥 더 커진 뒤 부딪히면 승리! 그 전에는 한 번만 부딪혀도 탈락</span><span>💡 ${b.tip}</span></div><div class="two"><button class="btn" data-a="no">나중에</button><button class="btn big" data-a="go">⚔️ 1대1 결투!</button></div></div>`, { go: start, no: () => this.app.quit() });
  }
  // ── 20. 설정 ──
  private setRows() {
    const s = save.set, seg = (k: string, list: [string, string][], cur: string) => `<div class="seg">${list.map(([v, n]) => `<button data-a="${k}" data-v="${v}" class="${v === cur ? 'on' : ''}">${n}</button>`).join('')}</div>`;
    return `<label class="row"><span>배경음악</span><input type="range" min="0" max="1" step="0.1" value="${s.bgm}" data-r="bgm"></label><label class="row"><span>효과음</span><input type="range" min="0" max="1" step="0.1" value="${s.sfx}" data-r="sfx"></label>
      <div class="row"><span>상대 난이도</span>${seg('diff', Object.entries(DIFF).map(([k, v]) => [k, v.name]), s.diff)}</div><div class="row"><span>화면 흔들림</span>${seg('shake', [['1', '켜기'], ['', '끄기']], s.shake ? '1' : '')}</div>${isTouch && 'requestFullscreen' in document.documentElement ? `<div class="row"><span>전체 화면</span>${seg('full', [['1', '켜기'], ['', '끄기']], s.full ? '1' : '')}</div>` : ''}<div class="row"><span>그래픽</span>${seg('quality', [['high', '높음'], ['low', '빠르게']], s.quality)}</div><label class="row"><span>칭호</span><select data-t>${save.titles.map(t => `<option ${t === save.title ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
  }
  settings() {
    const set = (f: () => void) => { f(); persist(); this.settings(); };
    const e = this.open('solid settings', `${this.top('게임 설정')}<div class="panel">${this.setRows()}<p class="note">난이도는 상대의 빠르기와 눈치만 바꿔요. 레벨이 높은 쪽이 이기는 규칙은 언제나 같아요. 진행 상황은 이 기기에만 저장돼요.</p></div>`, {
      back: () => this.menu(), diff: v => set(() => save.set.diff = v as Difficulty), shake: v => set(() => save.set.shake = !!v), full: v => set(() => { save.set.full = !!v; if (!v && document.fullscreenElement) void document.exitFullscreen(); }), quality: v => set(() => { save.set.quality = v as 'high' | 'low'; this.app.quality(); }),
    });
    e.querySelectorAll<HTMLInputElement>('input').forEach(i => i.addEventListener('input', () => { save.set[i.dataset.r as 'bgm' | 'sfx'] = +i.value; applyVolume(); persist(); }));
    e.querySelector('select')!.addEventListener('change', ev => { save.title = (ev.target as HTMLSelectElement).value; persist(); });
  }
  pause() { this.open('pop', `<div class="panel"><h2>잠깐 멈춤</h2><button class="btn big" data-a="resume">계속하기</button>${this.app.coop ? '' : '<button class="btn" data-a="again">다시 시작</button>'}<button class="btn" data-a="quit">${this.app.coop ? '방 나가기' : '로비로'}</button></div>`, { resume: () => this.app.resume(), again: () => this.app.again(), quit: () => this.app.quit() }); }
  // ── 14·19. 경기 결과 · 보스 결과 ──
  result(w: World, watch: (() => void) | null, r: MatchReward | null) {
    const p = w.player, win = w.winner === p, boss = w.boss, stat = (n: string, v: string | number) => `<div><span>${n}</span><b>${v}</b></div>`, why = win ? '' : p.killer ? `LV.${p.killerLv} ${p.killer.sp.name}에게 잡혔어요` : '빨간 선을 넘어서 탈락했어요';
    if (win) this.app.show(p.sp.id, 'win', this.tall ? 0 : 0.22, this.tall ? 0.2 : 0, skinTier(p.level), TINTS[save.tint].color);
    const g = r?.gift, news = r ? [r.region ? `🔓 '${REGIONS[r.region].name}' 지역이 열렸어요!${r.region === 1 ? ' 이제 능력치를 찍을 수 있어요' : r.region === SKILL_REGION ? ' 이제 스킬을 바꿀 수 있어요' : ''}` : '', !r.mapUp && win && !boss && !w.kids && !climbing(save) ? '지나온 지역이라 맵 레벨은 그대로예요' : '', r.mapUp ? `🗺️ 맵 LV.${r.level} 달성!` : '', r.opened && !r.bossOpen ? `🎉 새 테마 ${placeAt(r.level + 1).def.icon} ${placeAt(r.level + 1).name} 해금!` : '', r.bossOpen && win && !boss ? '⚔️ 보스가 나타났어요!' : '', r.bossGift ? `🌏 LV.${r.level + 1} 새로운 여행 '${placeAt(r.level + 1).mood.name}' 해금!` : '', r.tint ? `🎨 꾸미기 색 '${TINTS[r.tint].name}' 획득!` : '', r.event ? '🎈 주말 이벤트 카드 +1' : '', ...r.titles.map(t => `🏅 칭호 '${t}'`)].filter(Boolean) : [];
    const sum = (k: 'wild' | 'gold') => (g?.[k] ?? 0) + (r?.themeGift?.[k] ?? 0) + (r?.bossGift?.[k] ?? 0), all: Gift = { list: [...(g?.list ?? []), ...(r?.themeGift?.list ?? []), ...(r?.bossGift?.list ?? [])], wild: sum('wild'), gold: sum('gold') }, canM = mergeables(save).length;
    this.open(`result ${win ? 'win' : 'lose'}`, `<div class="panel"><h1>${boss ? (win ? '보스 격파!' : '도전 실패') : win ? 'SURVIVOR <br>WINNER!' : 'GAME OVER'}</h1><p class="sub">${boss ? (win ? `${boss.def.name}을(를) 이겼어요!` : `${why}<br><small>💡 ${boss.def.tip}</small>`) : win ? `${p.sp.name}, 최후의 1마리!` : `<b>${p.rank}위</b> / ${w.dinos.length}마리 · ${why}`}</p>${w.winner && !win && !boss ? `<p class="sub">우승: ${w.winner.sp.name} LV.${w.winner.level}</p>` : ''}
      ${news.length ? `<p class="news">${news.map(n => `<span>${n}</span>`).join('')}</p>` : ''}${r ? this.gift(all) : ''}
      <div class="stats">${stat('최종 레벨', `LV.${p.level}`)}${stat('이긴 충돌', `${p.kills}번`)}${stat('먹은 먹이', `${p.ate}개`)}${stat('생존 시간', mmss(win ? w.time : p.diedAt))}</div>
      <button class="btn big" data-a="again">${boss && !win ? '다시 도전' : '다음 경기'}</button><div class="two">${watch ? '<button class="btn" data-a="watch">계속 구경하기</button>' : ''}${canM ? `<button class="btn" data-a="cards">🃏 머지 ${canM}종</button>` : ''}<button class="btn" data-a="quit">로비로</button></div></div>`,
      { again: () => this.app.again(), quit: () => this.app.quit(), watch: () => { this.close(); watch?.(); }, cards: () => { this.app.quit(); this.cards(); } });
  }
}
