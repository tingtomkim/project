import { ATTACKS, CFG, LV_OVER, xpNeed } from '../config/gameConfig';
import { DIET_NAME, SPECIES, speciesById, type Diet, type Species } from '../characters/DinosaurData';
import { canCraft, canCraftGear, canUpDup, canUpGearDup, canUpGearMat, canUpMat, costHtml, craft, craftGear, craftPet, canCraftPet, canUpPetDup, canUpPetMat, combatPower, dupCost, equip, gearMatCost, matCost, matCount, ownPower, petMatCost, playerStats, upgrade, upgradeGear, upgradePet, wear } from '../items/Inventory';
import { POWER_TEXT, SLASH_DUR, TRAIT_NAME, TRAIT_NOTE, powerTag, recCP } from '../meta/Power';
import { AFFIX, affixText } from '../items/Affix';
import { activeSets, canItemStar, itemStar, itemStarCost, starsOf } from '../items/Inventory';
import { STAR_MAX, bonusText, setOf, setPieces, type Bonus } from '../items/Bonus';
import { PETS, petById, petInfo } from '../pets/PetData';
import { GEAR, SLOT_NAME, gearById, gearStat } from '../gear/GearData';
import { MATS, MAT_IDS } from '../items/Item';
import { QUALITIES, QUALITY_NAME, persist, qLv, resetSave, save, type MapId, type StatId } from '../save/SaveManager';
import { setGfx } from '../core/geo';
import { GRADES, WEAPONS, weaponById } from '../weapons/WeaponData';
import { rollGrade } from '../items/DropSystem';
import { applyVolume, sfx } from '../audio/AudioManager';
import { dinoThumb, gearThumb, weaponThumb } from './Thumbs';
import { themeArt } from './Art';
import type { HuntResult } from '../scenes/GameScene';
import * as M from '../meta/Meta';
import { dinoTier, ELEMENTS, EVO, LV_MUL, LV_NOTE, MAX_SKILL_LV, RARITIES, SPLASH_LV, UNLOCK, evolveCost, rarCol, skillMul, upgradeCost, type Cost, type SkillDef } from '../skills/SkillData';
import * as SK from '../skills/SkillManager';
import { TITLE } from '../config/edition';
import { PER_REGION, PER_THEME, PET_THEME, REGIONS, REGION_BOSS, THEMES, themeName } from '../meta/Themes';

export type Go = 'menu' | 'select' | 'maps' | 'dexDino' | 'dexWeapon' | 'dexGear' | 'settings' | 'friends' | 'missions' | 'attend' | 'shop' | 'stats' | 'pets' | 'skills';
export interface AppApi {
  go(s: Go): void;
  coopPlay(map: MapId, seed: number): void; coopLost(text: string): void; lobby(): void;
  play(plan: M.HuntPlan, seed?: number): void; preview(id: string): void; demo(anims?: string[]): void; quality(): void;
  resume(): void; quit(): void; bagChanged(): void;
}
const ui = () => document.getElementById('ui')!;
let cur: HTMLElement | null = null;
export function clearScreen() { cur?.remove(); cur = null; }
type Acts = Record<string, (v: string, e: HTMLElement) => void>;
export function mount(cls: string, html: string, acts: Acts) {
  clearScreen(); const d = document.createElement('div'); d.className = 'screen ' + cls; d.innerHTML = html; ui().append(d); cur = d; bind(d, acts); return d;
}
export function bind(d: HTMLElement, acts: Acts) {
  d.addEventListener('click', ev => { const e = (ev.target as HTMLElement).closest<HTMLElement>('[data-act]'); if (!e || (e as HTMLButtonElement).disabled) return; sfx('ui'); acts[e.dataset.act!]?.(e.dataset.v ?? '', e); });
}
const num = (n: number) => Math.round(n).toLocaleString('ko-KR');
const wallet = () => `<span class="coin">💰 ${num(save.coins)}</span><span class="gem">💎 ${num(save.gems)}</span><span class="wild">🃏 ${save.wild}</span>`;
/** 전투력 vs 권장 전투력 */
const powerHtml = (pl: { lv: number; region: number; theme: number }, id = save.dino) => { const cp = combatPower(id), rec = recCP(pl), t = powerTag(cp, rec); return `<span class="pw ${t}">⚔️ ${num(cp)} <small>/ 권장 ${num(rec)} · ${POWER_TEXT[t]}</small></span>`; };
const head = (t: string, back = 'back') => `<header class="top"><button class="btn small" data-act="${back}">←</button><h2>${t}</h2><span class="wal">${wallet()}</span></header>`;
const badge = (n: number) => n > 0 ? `<em class="bd">${n}</em>` : '';
const stars = (n: number) => n ? `<span class="stars">${'★'.repeat(n)}</span>` : '';
const giftHtml = (g: M.Gift | null) => !g ? '' : [(g.list ?? []).length ? `<span class="gcards">${(g.list ?? []).map(id => `<img src="${dinoThumb(id)}" title="${speciesById(id).name}" alt="">`).join('')}</span>` : '', g.gems ? `💎 ${num(g.gems)}` : '', g.wild ? `🃏 만능 카드 ${g.wild}` : '', g.coins ? `💰 ${num(g.coins)}` : ''].filter(Boolean).join(' ');
/** 잠깐 떴다 사라지는 알림 */
export function pop(html: string) { const e = document.createElement('div'); e.className = 'poptoast'; e.innerHTML = html; ui().append(e); setTimeout(() => e.classList.add('bye'), 2200); setTimeout(() => e.remove(), 2600); }

// ───────────────── 로비 (메인) ─────────────────
export function menuScreen(app: AppApi) {
  const daily = M.refresh(save); persist();
  const pl = M.nextPlan(save), mg = M.mergeables(save).length, att = M.canAttend(save), mb = M.missionBadge(save);
  const ib = (act: string, icon: string, name: string, b = '') => `<button class="ib" data-act="${act}"><span class="ic">${icon}</span><span class="nm">${name}</span>${b}</button>`;
  mount('menu', `<header class="lb-top"><span class="lv">공룡 Lv.${SK.dinoLv(save, save.dino)}</span><span class="wal">${wallet()}</span><button class="ib sm" data-act="settings" aria-label="설정"><span class="ic">⚙️</span></button></header>
    <div class="title"><h1><span>DINO</span><span>${TITLE.en}</span></h1><p>${TITLE.ko}</p></div>
    <nav class="colL">${ib('maps', '🗺️', '지도')}${ib('select', `<img src="${dinoThumb(save.dino)}" alt="">`, '공룡 선택')}</nav>
    <nav class="colR">${ib('missions', '📋', '미션', badge(mb))}${ib('attend', '📅', '출석', att ? badge(1) : '')}${ib('shop', '🛒', '상점')}</nav>
    <div class="playbox"><p class="where"><b>${pl.name}</b> · ${pl.regionBoss ? '??? 보스전' : `맵 Lv.${pl.climb ? pl.lv : save.map.lv}`}</p><p class="power">${powerHtml(pl)}</p>
      <button class="btn big" data-act="start">사냥 시작</button><button class="btn friends" data-act="friends">👫 친구와 함께하기</button></div>
    <nav class="dock">${ib('dexDino', '🦕', '공룡 도감', badge(mg))}${ib('dexWeapon', '🗡️', '무기 도감')}${ib('dexGear', '🛡️', '장비 도감')}${ib('pets', M.petOpen(save) ? '🐾' : '🔒', '펫', M.petOpen(save) && !save.petOn.length && Object.keys(save.pets).length ? badge(1) : '')}</nav>`, {
    maps: () => app.go('maps'), stats: () => app.go('stats'), select: () => app.go('select'), missions: () => app.go('missions'), attend: () => app.go('attend'), shop: () => app.go('shop'),
    dexDino: () => app.go('dexDino'), dexWeapon: () => app.go('dexWeapon'), dexGear: () => app.go('dexGear'), pets: () => app.go('pets'), settings: () => app.go('settings'), friends: () => app.go('friends'),
    start: () => app.play(M.nextPlan(save)),
  });
  app.preview(save.dino);
  if (daily.cards || daily.wild || daily.coins || daily.gems) pop(`<b>어제 못 받은 미션 보상을 넣어 두었어요</b><br>${giftHtml(daily)}`);
}

// ───────────────── 공룡 선택 · 공룡 도감 (카드 머지) ─────────────────
const meter = (n: string, v: number, max: number, t: string | number) => `<div class="meter"><span>${n}</span><i><b style="width:${Math.min(100, v / max * 100)}%"></b></i><em>${t}</em></div>`;
function stageRow(id: string) {
  const c = save.cards[id] ?? [], top = save.owned[id] ? 6 : M.META.merges;
  return `<div class="stg">${M.STAGE_NAME.slice(0, top).map((n, i) => `<span class="${(c[i] ?? 0) >= 2 && M.canMerge(save, id, i) ? 'ok' : ''}" title="${n}"><i>${M.STAGE_ICON[i]}</i><b>${c[i] ?? 0}</b><small>${n}</small></span>`).join('')}${save.owned[id] ? '' : '<span class="goal"><i>🔓</i><b>획득</b><small>공룡 획득</small></span>'}</div>`;
}
function dinoDetail(s: Species, dex: boolean) {
  const own = save.owned[s.id], b = playerStats(s.id), need = M.needOf(save, s.id), sc = M.starCost(save, s.id);
  const prog = own ? '' : `<div class="prog"><i><b style="width:${Math.min(100, M.valueOf(save, s.id) / M.NEED * 100)}%"></b></i><span>공룡 알 카드로 ${M.valueOf(save, s.id)} / ${M.NEED}</span></div>`;
  const dl = SK.dinoLv(save, s.id), dxp = dl >= SK.DINO_MAX ? 100 : (own?.xp ?? 0) / SK.dinoNeed(dl) * 100;
  return `<div class="dd-h"><h3>${s.name}</h3>${own ? `<span class="tag dlv">공룡 Lv.${dl}</span>` : ''}<span class="tag ${s.diet}">${DIET_NAME[s.diet]}</span>${own ? stars(own.star) : '<span class="tag lock">🔒 아직 없어요</span>'}</div>
    ${own ? `<div class="prog dlvbar"><i><b style="width:${dxp}%"></b></i><span>${dl >= SK.DINO_MAX ? '공룡 레벨 MAX' : `공룡 경험치 ${own.xp ?? 0} / ${SK.dinoNeed(dl)} · Lv.5 스킬 · Lv.10 스플래시·궁극기`}</span></div>` : ''}
    ${meter('체력', s.hp, 240, own ? b.hp : s.hp)}${meter('공격력', s.atk, 19, Math.round(own ? b.atk : s.atk))}${meter('방어력', s.def, 19, Math.round(own ? b.def : s.def))}${meter('이동 속도', own ? b.spd : s.spd, 7.8, (own ? b.spd : s.spd).toFixed(1))}${meter('공격 속도', b.aspd * s.aspd / SLASH_DUR, 2, `${(b.aspd * s.aspd / SLASH_DUR).toFixed(2)}/초`)}
    <p class="trait">특기 <b>${TRAIT_NAME[b.trait]}</b> <small>${TRAIT_NOTE[b.trait]}</small></p>
    ${own ? `<p class="power">${powerHtml(M.nextPlan(save), s.id)}</p>` : ''}
    ${dex ? `${prog}${stageRow(s.id)}<div class="row"><button class="btn small" data-act="skills">⚡ 스킬</button><button class="btn small" data-act="merge" ${M.canMergeAny(save, s.id) ? '' : 'disabled'}>✨ 머지하기</button><button class="btn small" data-act="wild" ${save.wild > 0 && need > 0 ? '' : 'disabled'}>🃏 만능 카드 쓰기 (${Math.min(save.wild, need)})</button>${own && sc ? `<button class="btn small" data-act="star" ${M.canStar(save, s.id) ? '' : 'disabled'}>★ 별 올리기 (${M.STAGE_ICON[sc.stage]}1 + 💰${sc.coins})</button>` : ''}${M.surplus(save, s.id) ? `<button class="btn small" data-act="recycle">남는 카드 → 🃏${M.surplus(save, s.id)}</button>` : ''}</div>`
      : `<div class="row"><button class="btn small" data-act="stats">📈 능력치</button><button class="btn small" data-act="gear">🛡️ 장비</button><button class="btn small" data-act="skills">⚡ 스킬</button>${sc ? `<button class="btn small" data-act="star" ${M.canStar(save, s.id) ? '' : 'disabled'}>★ 별 올리기</button>` : ''}</div><button class="btn big" data-act="ok">이 공룡으로 사냥!</button>`}
    <p class="msg" data-k="msg"></p>`;
}
/** 머지 연출: 카드 두 장이 부딪쳐 다음 단계가 튀어나온다 */
function mergeShow(id: string, top: number, unlocked: boolean, n: number) {
  const e = document.createElement('div'); e.className = 'mergeShow' + (unlocked ? ' big' : '');
  const ic = unlocked ? '🔓' : M.STAGE_ICON[top], nm = unlocked ? '공룡 획득!' : `${M.STAGE_NAME[top]}!`;
  e.innerHTML = `<div class="ms-in"><span class="ms-a"><img src="${dinoThumb(id)}" alt=""></span><span class="ms-b"><img src="${dinoThumb(id)}" alt=""></span><div class="ms-out"><i>${ic}</i><img src="${dinoThumb(id)}" alt=""><b>${speciesById(id).name}</b><span>${nm}${n > 1 ? ` (머지 ${n}번)` : ''}</span></div>${Array.from({ length: 18 }, (_, i) => `<u style="--a:${i * 20}deg;--c:${['#ffc42e', '#ff8fc0', '#6cc04a', '#5fb2ff'][i % 4]}"></u>`).join('')}</div>`;
  ui().append(e); sfx(unlocked ? 'level' : 'rare'); e.addEventListener('click', () => e.remove()); setTimeout(() => e.remove(), unlocked ? 2600 : 1700);
}
/** 💎 보석으로 카드 뽑기 줄 (도감·상점) */
const drawBar = () => `<span>💎 ${num(save.gems)} · 🃏 ${save.wild}</span><button class="btn small" data-act="draw" data-v="1" ${M.canDraw(save, 1) ? '' : 'disabled'}>🥚1장 💎${M.META.draw.one}</button><button class="btn small" data-act="draw" data-v="11" ${M.canDraw(save, 11) ? '' : 'disabled'}>🥚11장 💎${M.META.draw.ten}</button><button class="btn small" data-act="shop">🛒</button>`;
export function dinoScreen(app: AppApi, dex: boolean) {
  let id = dex || save.owned[save.dino] ? save.dino : Object.keys(save.owned)[0], f: Diet | 'all' | 'sky' | 'sea' = 'all';
  const list = () => {
    const l = SPECIES.filter(s => (dex || save.owned[s.id]) && (f === 'all' || (f === 'sky' || f === 'sea' ? s.habitat === f : s.diet === f)));
    return dex ? l.sort((a, b) => +M.canMergeAny(save, b.id) - +M.canMergeAny(save, a.id) || +!!save.owned[b.id] - +!!save.owned[a.id]) : l;
  };
  const card = (s: Species) => { const o = save.owned[s.id], mg = dex && M.canMergeAny(save, s.id); return `<button class="card ${s.diet}${s.id === id ? ' on' : ''}${o ? '' : ' locked'}${mg ? ' mg' : ''}" data-act="pick" data-v="${s.id}" style="--g:${rarCol(dinoTier(s.id))}"><img src="${dinoThumb(s.id)}" alt=""><b>${s.name}</b><small>${o ? stars(o.star) || `<span class="tag ${s.diet}">${DIET_NAME[s.diet]}</span>` : `🥚 ${M.valueOf(save, s.id)}/${M.NEED}`}</small>${mg ? '<em class="mgb">머지!</em>' : ''}</button>`; };
  const title = () => dex ? `공룡 도감 <small>${Object.keys(save.owned).length}/${SPECIES.length}</small>` : '공룡 선택';
  const d = mount('select', `${head(title())}<div class="sbody"><aside class="detail">${dinoDetail(speciesById(id), dex)}</aside><div class="pane"><div class="tabs">${([['all', '모두'], ['carn', '육식'], ['herb', '초식'], ['sky', '하늘'], ['sea', '바다']] as const).map(([v, n]) => `<button data-act="filter" data-v="${v}" class="${v === f ? 'on' : ''}">${n}</button>`).join('')}${dex ? `<button class="mall" data-act="mergeAll" ${M.mergeables(save).length ? '' : 'disabled'}>✨ 모두 머지</button>` : ''}</div>${dex ? `<div class="buywild">${drawBar()}</div>` : ''}<div class="cards">${list().map(card).join('')}</div></div></div>`, {
    back: () => app.go('menu'), ok: () => { save.dino = id; persist(); app.play(M.nextPlan(save)); }, shop: () => app.go('shop'),
    draw: v => { const g = M.drawCards(save, +v === 11 ? 11 : 1); if (g) { persist(); sfx('rare'); pop(`<b>카드 ${g.cards}장!</b><br>${giftHtml({ list: g.list, wild: g.wild })}`); } redraw(true); },
    gear: () => bagScreen(app, speciesById(save.dino).diet, 'helmet', () => app.go('select')),
    filter: (v, e) => { f = v as typeof f; d.querySelectorAll('.tabs button[data-act=filter]').forEach(x => x.classList.toggle('on', x === e)); redraw(false); },
    pick: v => { id = v; if (!dex && save.owned[v]) { save.dino = v; persist(); } redraw(false); app.preview(v); },
    merge: () => { const r = M.mergeAll(save, id); if (r.n) { persist(); mergeShow(id, r.top, r.unlocked, r.n); if (r.unlocked) app.preview(id); } redraw(true); },
    mergeAll: () => { let last = '', n = 0, un = 0, top = 0; for (const k of M.mergeables(save)) { const r = M.mergeAll(save, k); n += r.n; if (r.unlocked) un++; if (r.n) { last = k; top = r.top; } } if (n) { persist(); mergeShow(last, top, un > 0, n); if (un) msg(`새 공룡 ${un}마리를 얻었어요!`); } redraw(true); },
    wild: () => { const k = M.useWild(save, id, save.wild); if (k) { persist(); sfx('pop'); } redraw(true); msg(`만능 카드 ${k}장을 ${speciesById(id).name} 공룡 알 카드로 바꿨어요`); },
    star: () => { if (M.starUp(save, id)) { persist(); sfx('level'); app.preview(id); redraw(true); msg('별이 올랐어요! 체력·공격력 +6%'); } },
    recycle: () => { const n = M.recycle(save, id); if (n) { persist(); redraw(true); msg(`만능 카드 ${n}장을 받았어요`); } },
    stats: () => { if (!save.owned[id]) return; statView = { id, back: 'select' }; save.dino = id; persist(); app.go('stats'); },
    skills: () => { skView = { id, back: dex ? 'dexDino' : 'select' }; if (!dex && save.owned[id]) { save.dino = id; persist(); } app.go('skills'); },
  });
  const msg = (t: string) => { const e = d.querySelector('[data-k=msg]'); if (e) e.textContent = t; };
  const redraw = (all: boolean) => {
    d.querySelector('.detail')!.innerHTML = dinoDetail(speciesById(id), dex); d.querySelector('.cards')!.innerHTML = list().map(card).join('');
    if (all) { d.querySelector('.top h2')!.innerHTML = title(); d.querySelector('.wal')!.innerHTML = wallet(); const b = d.querySelector('.buywild'); if (b) b.innerHTML = drawBar(); const ma = d.querySelector<HTMLButtonElement>('.mall'); if (ma) ma.disabled = !M.mergeables(save).length; }
  };
  app.preview(id);
}

// ───────────────── 스킬 관리 ─────────────────
const TYPE_NAME = ['기본 스킬', '특수 스킬', '궁극기'];
const SK_MATS = ['sk1', 'sk2', 'sk3', 'sk4', 'evo'] as const;
const costLine = (c: Cost) => `<span class="cost">💰${num(c.coins)} ${SK_MATS.filter(k => c[k]).map(k => `<b class="${(save.mats[k] ?? 0) >= c[k]! ? '' : 'no'}">${MATS[k].icon}${save.mats[k] ?? 0}/${c[k]}</b>`).join(' ')}</span>`;
const pct = (d: SkillDef, lv: number, evo: boolean) => Math.round(skillMul(d, lv, evo) * 100);
/** 스킬 해금 연출 (자물쇠가 깨지며 빛이 난다) */
export function unlockShow(d: SkillDef, title = TYPE_NAME[d.slot - 1] + ' 해금!') {
  const e = document.createElement('div'); e.className = 'mergeShow big skUnlock'; const E = ELEMENTS[d.element];
  e.innerHTML = `<div class="ms-in"><div class="ms-out" style="--el:${E.css}"><i>🔓</i><span class="ic">${E.icon}</span><b>${d.skillName}</b><span>${title}</span></div>${Array.from({ length: 18 }, (_, i) => `<u style="--a:${i * 20}deg;--c:${[E.css, '#ffc42e', '#fff'][i % 3]}"></u>`).join('')}</div>`;
  ui().append(e); sfx('level'); e.addEventListener('click', () => e.remove()); setTimeout(() => e.remove(), 2600);
}
/** 스킬 관리로 들어온 공룡과 돌아갈 화면 (도감에서는 없는 공룡도 구경만 할 수 있다) */
let skView: { id: string; back: Go } | null = null;
/** 스킬 관리: 전투 버튼 4개와 똑같이 공격 · 스킬(스플래시) · 스킬(특수) · 궁극기 */
export function skillScreen(app: AppApi) {
  const id = skView?.id ?? (save.owned[save.dino] ? save.dino : Object.keys(save.owned)[0]), back: Go = skView?.back ?? 'select', sp = speciesById(id), own = !!save.owned[id];
  let tab = 0, msg = '';
  const views = () => {
    const eq = SK.equippedSkills(save, id), nm = (d: SkillDef) => SK.skillEvo(save, d.skillId) ? d.evoName : d.skillName;
    return [
      { t: '공격', d: eq[0], slot: 0, lock: 1, name: '공격', icon: ELEMENTS[eq[0].element].icon, key: 'J', how: '빠른 연속 공격 · 누르고 있으면 계속 때려요', demo: ['slash', 'slash', 'slash'] },
      { t: '스킬', d: eq[0], slot: 0, lock: SPLASH_LV, name: nm(eq[0]), icon: '🌪️', key: '', how: `스플래시: 회오리처럼 빙글 돌며 주변 적을 모두 3번 공격 · 재사용 ${ATTACKS.spin.cd}초`, demo: ['spin'] },
      { t: '스킬', d: eq[1], slot: 1, lock: UNLOCK[1], name: nm(eq[1]), icon: ELEMENTS[eq[1].element].icon, key: '', how: `${eq[1].description} · 재사용 ${eq[1].cooldown}초`, demo: [eq[1].animationType] },
      { t: '궁극기', d: eq[2], slot: 2, lock: UNLOCK[2], name: nm(eq[2]), icon: ELEMENTS[eq[2].element].icon, key: 'Space', how: `${eq[2].description} · 게이지 100%가 되면 사용 (적을 맞힐수록 차요)`, demo: [eq[2].animationType] },
    ];
  };
  const draw = () => {
    const V = views(), v = V[tab], d = v.d, dl = SK.dinoLv(save, id), o = save.owned[id], xpw = dl >= SK.DINO_MAX ? 100 : (o?.xp ?? 0) / SK.dinoNeed(dl) * 100;
    const sw = !!save.set.skSwap, keyOf = (i: number) => i === 1 ? (sw ? 'Q' : 'R') : i === 2 ? (sw ? 'R' : 'Q') : V[i].key;
    const open = own && dl >= v.lock, lv = SK.skillLv(save, d.skillId), evo = SK.skillEvo(save, d.skillId), E = ELEMENTS[d.element], R = RARITIES[d.rarity];
    const max = lv >= MAX_SKILL_LV, c = upgradeCost(lv), cand = v.slot ? SK.candidates(save, (v.slot + 1) as 2 | 3) : [];
    const when = open ? `<p class="skwhen ok">✔ 지금 쓸 수 있어요 <small>(공룡 Lv.${v.lock}부터)</small></p>` : `<p class="skwhen">🔒 <b>공룡 Lv.${v.lock}</b>이 되면 쓸 수 있어요 <small>(지금 Lv.${dl}${own ? ' · 이 공룡으로 사냥하면 공룡 경험치가 올라요' : ' · 아직 없는 공룡이에요'})</small></p>`;
    const grow = !own ? '' : `
      <div class="skup"><div><small>현재</small><b>Lv.${lv}</b><span>피해 ${pct(d, lv, evo)}%</span></div><i>→</i><div><small>다음</small><b>${max ? 'MAX' : `Lv.${lv + 1}`}</b><span>${max ? '-' : `피해 ${pct(d, lv + 1, evo)}%`}</span></div></div>
      ${v.slot === 0 ? '<p class="hint">공격과 스플래시 스킬은 함께 강해져요</p>' : ''}
      <p class="sknote">${max ? (evo ? '✨ 진화 완료!' : `Lv.10 달성! 진화하면 피해 ×${EVO.mul} · 범위 ×${EVO.range}`) : `다음 효과: <b>${LV_NOTE[lv]}</b> (배율 ${Math.round(LV_MUL[lv] * 100)}%)`}</p>
      ${max ? '' : `<div class="row">${costLine(c)}<button class="btn small" data-act="up" ${SK.canUpgradeSkill(save, d.skillId) ? '' : 'disabled'}>⬆ 강화 (100% 성공)</button></div>`}
      ${max && !evo ? `<div class="row">${costLine(evolveCost())}<button class="btn small" data-act="evo" ${SK.canEvolve(save, d.skillId) ? '' : 'disabled'}>🌈 진화</button></div>${dl < EVO.dinoLv ? `<p class="hint">진화 조건: 공룡 Lv.${EVO.dinoLv}</p>` : ''}` : ''}`;
    const list = own && v.slot && open ? `<h3>${v.slot === 1 ? '특수 스킬' : '궁극기'} 바꾸기 <small>(같은 종류끼리 · 전투 중에는 못 바꿔요)</small></h3><div class="sklist">${cand.map(k => `<button class="skc${k.skillId === d.skillId ? ' on' : ''}" style="--rc:${rarCol(k.rarity)}" data-act="equip" data-v="${k.skillId}"><img src="${dinoThumb(k.dinosaurId)}" alt=""><i>${ELEMENTS[k.element].icon}</i><b>${k.skillName}</b><small>${speciesById(k.dinosaurId).name} · Lv.${SK.skillLv(save, k.skillId)}</small></button>`).join('')}</div>` : '';
    // 버튼 배치 미리보기: 공격·궁극기 고정, 스킬 두 칸은 자리 바꾸기
    const mini = (i: number, cls: string) => { const w = V[i], op = own && dl >= w.lock; return `<span class="mb ${cls}${op ? '' : ' lock'}"><i>${op ? w.icon : '🔒'}</i><b>${i === 0 ? '공격' : w.name}</b><kbd>${keyOf(i)}</kbd></span>`; };
    const layout = `<div class="sklay"><h3>버튼 배치 <small>공격·궁극기는 고정, 스킬 두 칸은 원하는 자리로</small></h3><div class="mbox">${mini(3, 'ult')}${mini(sw ? 2 : 1, 'pb')}${mini(sw ? 1 : 2, 'pa')}${mini(0, 'atk')}</div><button class="btn small" data-act="swap">⇄ 스킬 두 칸 자리 바꾸기</button></div>`;
    return `${head(`스킬 관리 <small>${sp.name}</small>`)}<div class="panel skills">
      <div class="skdino"><img src="${dinoThumb(id)}" alt=""><div><b>${sp.name} <em>공룡 Lv.${dl}</em></b><div class="prog"><i><b style="width:${xpw}%"></b></i><span>${dl >= SK.DINO_MAX ? 'MAX' : `${o?.xp ?? 0} / ${SK.dinoNeed(dl)}`}</span></div></div></div>
      ${own ? `<p class="mats">${SK_MATS.map(k => `<span title="${MATS[k].name}">${MATS[k].icon} ${save.mats[k] ?? 0}</span>`).join('')}</p>` : ''}
      <div class="skslots">${V.map((w, i) => { const op = own && dl >= w.lock, ev = SK.skillEvo(save, w.d.skillId) && i > 0; return `<button class="sks${i === tab ? ' on' : ''}${op ? '' : ' lock'}${ev ? ' evo' : ''}" style="--rc:${rarCol(w.d.rarity)};--el:${ELEMENTS[w.d.element].css}" data-act="tab" data-v="${i}"><small>${w.t}</small><i>${op ? w.icon : '🔒'}</i><b>${w.name}</b><em>${op ? '✔ 사용 가능' : `공룡 Lv.${w.lock}`}</em></button>`; }).join('')}</div>
      <div class="skd" style="--rc:${rarCol(d.rarity)}"><div class="dd-h"><h3>${v.icon} ${v.name}</h3><span class="tag rar" style="--rc:${rarCol(d.rarity)}">${R.name}</span><span class="tag">${E.name} · ${E.statusName}</span></div>
        <p>${v.how}</p><p class="small">버튼: ${keyOf(tab)} · ${E.desc}</p>
        ${when}${grow}<div class="row"><button class="btn small" data-act="demo">▶ 미리보기</button></div><p class="msg">${msg}</p></div>${list}${layout}</div>`;
  };
  const cur = () => views()[tab].d;
  const acts: Acts = {
    back: () => app.go(back),
    tab: v => { tab = +v; msg = ''; redraw(); },
    up: () => { if (!own) return; const d = cur(); if (SK.upgradeSkill(save, d.skillId)) { persist(); sfx('level'); msg = `강화 성공! Lv.${SK.skillLv(save, d.skillId)}`; } redraw(); },
    evo: () => { if (!own) return; const d = cur(); if (SK.evolveSkill(save, d.skillId)) { persist(); msg = `진화! ${d.evoName}`; unlockShow(d, '스킬 진화!'); } redraw(); },
    equip: v => { const sl = views()[tab].slot; if (own && sl && SK.equipSkill(save, id, (sl + 1) as 2 | 3, v)) { persist(); sfx('pop'); msg = '장착했어요'; } redraw(); },
    swap: () => { save.set.skSwap = !save.set.skSwap; persist(); sfx('pop'); msg = '버튼 자리를 바꿨어요'; redraw(); },
    demo: () => app.demo(views()[tab].demo),
  };
  const el = mount('skills', draw(), acts);
  const redraw = () => { el.innerHTML = draw(); };
  app.preview(id);
}

// ───────────────── 지도: 지역 5곳 × 테마 10종 + ??? 보스 ─────────────────
export function mapScreen(app: AppApi) {
  let r = Math.min(save.region, M.topRegion(save));
  const draw = () => {
    const top = M.topRegion(save), ct = M.curTheme(save), br = M.bossReady(save) && r === top, R = REGIONS[r], cp = combatPower();
    const cards = THEMES.map((t, i) => {
      const open = M.themeOpen(save, r, i), now = r === top && i === ct && !M.bossReady(save) && !M.allClear(save), done = open && !now, lv0 = r * PER_REGION + i * PER_THEME;
      const st = !open ? '🔒 잠겨 있어요' : now ? `도전 중 ${save.map.lv - lv0}/${PER_THEME}` : '✔ 완료 · 연습';
      return `<button class="tcard${now ? ' now' : ''}${done ? ' done' : ''}" data-act="play" data-v="${i}" ${open ? '' : 'disabled'} style="--c:${t.color}">${themeArt(i) ? `<span class="pic art"><img src="${themeArt(i)}" alt=""></span>` : `<span class="pic"><img src="${dinoThumb(t.boss)}" alt=""></span>`}<b>${themeName(r, i)}</b><small>${st}</small><small>Lv.${lv0 + 1}~${lv0 + PER_THEME}</small>${open ? `<small class="pw ${powerTag(cp, recCP({ lv: lv0 + PER_THEME, region: r, theme: i }))}">권장 ⚔️${num(recCP({ lv: lv0 + PER_THEME, region: r, theme: i }))}</small>` : ''}${i === PET_THEME && r === 0 ? '<small class="petnote">🐾 펫이 열려요</small>' : ''}</button>`;
    }).join('');
    const rb = REGION_BOSS[r], beat = save.map.boss > r;
    const boss = `<button class="tcard boss${br ? ' now' : ''}" data-act="play" data-v="-1" ${br ? '' : 'disabled'}><span class="pic">${beat || br ? `<img src="${dinoThumb(rb.boss)}" alt="">` : '<i>?</i>'}</span><b>${beat ? rb.name : '???'}</b>${br ? `<small class="pw ${powerTag(cp, recCP(M.planFor(save, r, -1)))}">권장 ⚔️${num(recCP(M.planFor(save, r, -1)))}</small>` : ''}<small>${beat ? '✔ 물리쳤어요' : br ? '보스가 나타났어요!' : `테마 10개를 모두 끝내면 나와요`}</small></button>`;
    d.querySelector('.rinfo')!.innerHTML = `<b style="color:${R.color}">${R.name}</b> <span>${R.desc} · 코인 ×${R.coin}</span><span class="mlv">맵 레벨 ${save.map.lv} · 내 전투력 ⚔️${num(cp)}</span>`;
    d.querySelector('.tgrid')!.innerHTML = cards + boss;
    d.querySelector('.rtabs')!.innerHTML = REGIONS.map((q, i) => `<button data-act="region" data-v="${i}" class="${i === r ? 'on' : ''}" ${i <= top ? '' : 'disabled'} style="--c:${q.color}">${i <= top ? q.name : '🔒'}</button>`).join('');
  };
  const d = mount('maps', `${head('지도')}<p class="rinfo"></p><div class="tgrid"></div><nav class="rtabs"></nav>`, {
    back: () => app.go('menu'), region: v => { r = +v; save.region = r; persist(); draw(); },
    play: v => app.play(M.planFor(save, r, +v)),
  });
  draw(); d.querySelector('.tcard.now')?.scrollIntoView({ block: 'nearest' });
}

// ───────────────── 무기 도감 · 장비 도감 ─────────────────
const pieceName = (id: string) => WEAPONS.find(w => w.id === id)?.name ?? gearById(id)?.name ?? id;
/** 별 1~5 (별마다 새 능력치) + 세트 정보 */
function starBox(k: 'weapon' | 'gear', id: string) {
  const o = k === 'weapon' ? save.weapons[id] : save.gear[id], n = o?.sb?.length ?? 0, set = setOf(id), on = activeSets().find(x => x.set === set);
  const list = (l: Bonus[]) => l.map(bonusText).join(' · ');
  return `<div class="starbox"><p><span class="istars">${'★'.repeat(n)}<i>${'☆'.repeat(STAR_MAX - n)}</i></span>${o?.sb?.length ? ` <small>${list(o.sb)}</small>` : ' <small>별이 붙을 때마다 새 능력치!</small>'}</p>
    ${o ? (n >= STAR_MAX ? '<p class="hint">별 5개 완성!</p>' : `<div class="row"><button class="btn small" data-act="star" ${canItemStar(k, id) ? '' : 'disabled'}>★ 별 올리기</button></div><div class="costs">별: ${costHtml(itemStarCost(k, id))}</div>`) : ''}
    ${set ? `<p class="setinfo${on ? ' on' : ''}"><b>🧩 ${set.name}</b> ${on ? `(${on.n}/${setPieces(set).length} 착용 중)` : ''}<br><small>${setPieces(set).map(pieceName).join(' + ')}</small><br><small>2세트: ${list(set.two)}${set.three.length ? ` · 3세트: +${list(set.three)}` : ''}</small></p>` : ''}</div>`;
}
function weaponPanel(host: HTMLElement, changed: () => void) {
  const list = WEAPONS; let id = save.weapon, msg = '';
  const draw = () => {
    const w = weaponById(id), o = save.weapons[id], G = GRADES[o?.grade ?? 0], on = save.weapon === id, top = host.querySelector('.wgrid')?.scrollTop ?? 0;
    host.innerHTML = `<div class="wdetail"><div class="wd-h"><img src="${weaponThumb(id)}" alt=""><div><h3>${w.name}${o?.lv ? ` +${o.lv}` : ''}</h3><p>${o ? `<span class="grade" style="background:${G.css}">${G.name}</span>` : ''}${w.gold ? '<span class="grade" style="background:#e0a020">최강 황금</span>' : ''}</p><p>${w.desc}</p></div></div>
        ${meter('공격 대미지', ownPower(w), 70, ownPower(w))}${meter('공격 속도', w.speed, 1.5, w.speed.toFixed(2))}${meter('공격 길이', w.reach, 1.5, w.reach.toFixed(2))}<p class="affline">${o ? (affixText(o.fx) || '<small>속성 옵션 없음 · 매직 등급부터 확률로 붙어요</small>') : '<small>매직 등급부터 확률로 속성 옵션(화염·감전·독·빙결·넉백…)이 붙어요</small>'}</p>
        ${starBox('weapon', id)}
        <div class="row">${o ? `<button class="btn small" data-act="eq" ${on ? 'disabled' : ''}>${on ? '장착 중' : '장착하기'}</button>${o.lv >= CFG.maxWeaponLv ? '<span>최고 강화!</span>' : `<button class="btn small" data-act="dup" ${canUpDup(id) ? '' : 'disabled'}>중복으로 강화 (${o.dup}/${dupCost(o.lv)})</button><button class="btn small" data-act="mat" ${canUpMat(id) ? '' : 'disabled'}>재료로 강화</button>`}` : ''}<button class="btn small" data-act="craft" ${canCraft(w) ? '' : 'disabled'}>${o ? '하나 더 만들기' : '무기 만들기'}</button></div>
        ${o && o.lv < CFG.maxWeaponLv ? `<div class="costs">강화: ${costHtml(matCost(w, o.lv))}</div>` : ''}<div class="costs">만들기: ${costHtml(w.recipe)}</div><p class="msg">${msg}</p></div>
      <div class="wgrid">${list.map((x, i) => { const q = save.weapons[x.id]; return `<button class="wcard${x.id === id ? ' on' : ''}${q ? '' : ' no'}${x.gold ? ' gold' : ''}" data-act="w" data-v="${x.id}" style="--g:${q ? GRADES[q.grade].css : '#b9a98a'}"><i class="no">${i + 1}</i><img src="${weaponThumb(x.id)}" alt=""><b>${x.name}</b><small>${q ? `${q.fx ? AFFIX[q.fx.k].icon : ''}${GRADES[q.grade].name}${q.lv ? ` +${q.lv}` : ''}${q.sb?.length ? ` ${'★'.repeat(q.sb.length)}` : ''}${save.weapon === x.id ? ' · 장착' : ''}` : canCraft(x) ? '만들 수 있어요!' : '아직 없어요'}</small></button>`; }).join('')}</div>`;
    host.querySelector('.wgrid')!.scrollTop = top; msg = '';
  };
  bind(host, {
    w: v => { id = v; draw(); }, eq: () => { equip(id); changed(); draw(); },
    star: () => { const b = itemStar('weapon', id); if (b) { sfx('level'); msg = `★${starsOf('weapon', id)}! 새 능력치 ${bonusText(b)}`; changed(); } draw(); },
    dup: () => { if (upgrade(id, 'dup')) { sfx('up'); msg = '강화 성공!'; changed(); } draw(); }, mat: () => { if (upgrade(id, 'mat')) { sfx('up'); msg = '강화 성공!'; changed(); } draw(); },
    craft: () => { const g = weaponById(id).gold ? 4 : rollGrade(0.5), r = craft(id, g); if (r) { sfx('rare'); const fx = save.weapons[id]?.fx; msg = `[${GRADES[g].name}] 무기를 만들었어요!${r === 'dup' ? ' 강화 재료로 모았어요.' : fx ? ` 속성 옵션: ${AFFIX[fx.k].icon} ${AFFIX[fx.k].name}` : ''}`; changed(); } draw(); },
  });
  draw();
}
function gearPanel(host: HTMLElement, changed: () => void) {
  const list = GEAR; let id = save.wear.armor || save.wear.helmet || list[0].id, msg = '';
  const draw = () => {
    const w = gearById(id)!, slot = w.slot, o = save.gear[id], G = GRADES[o?.grade ?? 0], on = save.wear[slot] === id, top = host.querySelector('.wgrid')?.scrollTop ?? 0, st = gearStat(w, o ?? { grade: 0, lv: 0 });
    host.innerHTML = `<div class="wdetail"><div class="wd-h"><img src="${gearThumb(id)}" alt=""><div><h3>${w.name}${o?.lv ? ` +${o.lv}` : ''}</h3><p><span class="tag">${SLOT_NAME[slot]}</span>${o ? `<span class="grade" style="background:${G.css}">${G.name}</span>` : ''}${w.gold ? '<span class="grade" style="background:#e0a020">최강 황금</span>' : ''}</p><p>${w.desc}</p></div></div>
        ${meter('방어력', st.def, 40, '+' + Math.round(st.def))}${meter('체력', st.hp, 160, '+' + Math.round(st.hp))}<p class="affline">${o ? (affixText(o.fx) || '<small>속성 옵션 없음 · 매직 등급부터 확률로 붙어요</small>') : '<small>매직 등급부터 확률로 속성 옵션(화염·감전·독·빙결·넉백…)이 붙어요</small>'}</p>
        ${starBox('gear', id)}
        <div class="row">${o ? `<button class="btn small" data-act="eq">${on ? '벗기' : '입기'}</button>${o.lv >= CFG.maxWeaponLv ? '<span>최고 강화!</span>' : `<button class="btn small" data-act="dup" ${canUpGearDup(id) ? '' : 'disabled'}>중복으로 강화 (${o.dup}/${dupCost(o.lv)})</button><button class="btn small" data-act="mat" ${canUpGearMat(id) ? '' : 'disabled'}>재료로 강화</button>`}` : ''}<button class="btn small" data-act="craft" ${canCraftGear(w) ? '' : 'disabled'}>${o ? '하나 더 만들기' : `${SLOT_NAME[slot]} 만들기`}</button></div>
        ${o && o.lv < CFG.maxWeaponLv ? `<div class="costs">강화: ${costHtml(gearMatCost(w, o.lv))}</div>` : ''}<div class="costs">만들기: ${costHtml(w.recipe)}</div><p class="msg">${msg}</p></div>
      <div class="wgrid">${list.map((x, i) => { const q = save.gear[x.id]; return `<button class="wcard${x.id === id ? ' on' : ''}${q ? '' : ' no'}${x.gold ? ' gold' : ''}" data-act="w" data-v="${x.id}" style="--g:${q ? GRADES[q.grade].css : '#b9a98a'}"><i class="no">${i + 1}</i><img src="${gearThumb(x.id)}" alt=""><b>${x.name}</b><small>${q ? `${q.fx ? AFFIX[q.fx.k].icon : ''}${GRADES[q.grade].name}${q.lv ? ` +${q.lv}` : ''}${q.sb?.length ? ` ${'★'.repeat(q.sb.length)}` : ''}${save.wear[x.slot] === x.id ? ' · 입는 중' : ''}` : canCraftGear(x) ? '만들 수 있어요!' : SLOT_NAME[x.slot]}</small></button>`; }).join('')}</div>`;
    host.querySelector('.wgrid')!.scrollTop = top; msg = '';
  };
  bind(host, {
    star: () => { const b = itemStar('gear', id); if (b) { sfx('level'); msg = `★${starsOf('gear', id)}! 새 능력치 ${bonusText(b)}`; changed(); } draw(); },
    w: v => { id = v; draw(); }, eq: () => { const s = gearById(id)!.slot; wear(s, save.wear[s] === id ? '' : id); sfx('pop'); changed(); draw(); },
    dup: () => { if (upgradeGear(id, 'dup')) { sfx('up'); msg = '강화 성공!'; changed(); } draw(); }, mat: () => { if (upgradeGear(id, 'mat')) { sfx('up'); msg = '강화 성공!'; changed(); } draw(); },
    craft: () => { const gd = gearById(id)!, g = gd.gold ? 4 : rollGrade(0.5), r = craftGear(id, g); if (r) { sfx('rare'); msg = `[${GRADES[g].name}] ${SLOT_NAME[gd.slot]}를 만들었어요!${r === 'dup' ? ' 강화 재료로 모았어요.' : ''}`; if (!save.wear[gd.slot] || r === 'new') { wear(gd.slot, id); msg += ' 바로 입었어요!'; } changed(); } draw(); },
  });
  draw();
}
const ownedN = (o: Record<string, unknown>, l: { id: string }[]) => l.filter(x => o[x.id]).length;
export function weaponDex(app: AppApi, gear: boolean) {
  const d = mount('dexw', `${head(gear ? `장비 도감 <small>${ownedN(save.gear, GEAR)}/${GEAR.length}</small>` : `무기 도감 <small>${ownedN(save.weapons, WEAPONS)}/${WEAPONS.length}</small>`)}<p class="hint">무기·장비는 줍지 않고 재료로 만들어요. ${gear ? '황금 용왕 갑옷' : '황금 티라노 대검'}은 보스가 주는 💰금화를 모아 만들어요 (금화 ${matCount('gold')}개)</p><div class="slot"></div>`, { back: () => app.go('menu') });
  const h = document.createElement('div'); h.className = 'wpanel'; d.querySelector('.slot')!.replaceChildren(h);
  if (gear) gearPanel(h, () => app.bagChanged()); else weaponPanel(h, () => app.bagChanged());
}

// ───────────────── 미션 · 출석 · 상점 ─────────────────
export function missionScreen(app: AppApi) {
  const draw = () => {
    const row = (k: 'daily' | 'weekly', m: import('../save/SaveManager').Mission) => `<div class="mis${m.got ? ' got' : ''}"><span>${M.missionText(m)}</span><i><b style="width:${m.n / m.goal * 100}%"></b></i><em>${m.n}/${m.goal}</em><button class="btn small ${M.ready(m) ? 'claim' : m.got ? 'gotit' : ''}" data-act="claim" data-v="${k}:${m.id}" ${M.ready(m) ? '' : 'disabled'}>${m.got ? '✔ 받음' : '받기'}</button></div>`;
    const all = save.daily.list.every(m => m.n >= m.goal);
    d.querySelector('.mbody')!.innerHTML = `<h3>오늘의 미션 <small>하나에 💎${M.META.daily.gems} + 💰${M.META.daily.coins}</small></h3>${save.daily.list.map(m => row('daily', m)).join('')}
      <div class="mis all"><span>오늘 미션 모두 끝내기 → 💎 ${M.META.daily.allGems}</span><button class="btn small ${all && !save.daily.all ? 'claim' : save.daily.all ? 'gotit' : ''}" data-act="all" ${all && !save.daily.all ? '' : 'disabled'}>${save.daily.all ? '✔ 받음' : '받기'}</button></div>
      <h3>이번 주 미션 <small>하나에 💎${M.META.weekly.gems} + 💰${M.META.weekly.coins}</small></h3>${save.weekly.list.map(m => row('weekly', m)).join('')}`;
    d.querySelector('.wal')!.innerHTML = wallet();
  };
  const d = mount('missions', `${head('미션')}<div class="panel mbody"></div>`, {
    back: () => app.go('menu'),
    claim: v => { const [k, id] = v.split(':'); const g = M.claim(save, k as 'daily' | 'weekly', id); if (g) { persist(); sfx('rare'); pop(`<b>미션 보상!</b><br>${giftHtml(g)}`); } draw(); },
    all: () => { const g = M.claimAll(save); if (g) { persist(); sfx('level'); pop(`<b>오늘 미션 완료!</b><br>${giftHtml(g)}`); } draw(); },
  });
  M.refresh(save); persist(); draw();
}
const giftName = (g: M.Gift) => g.gems ? `💎 ${g.gems}` : g.wild ? `🃏 만능 ${g.wild}장` : `💰 ${g.coins}`;
export function attendScreen(app: AppApi) {
  const draw = () => {
    const can = M.canAttend(save), at = save.attend.count % 7;
    d.querySelector('.abody')!.innerHTML = `<p>매일 한 번! 7일마다 처음부터 다시 받아요. 3일 연속부터 💎+${M.META.streak.gems} (최대 +${M.META.streak.max * M.META.streak.gems})</p><div class="days">${M.META.attend.map((g, i) => `<div class="day${i < at || (!can && i === at - 1) ? ' got' : ''}${can && i === at ? ' today' : ''}"><b>${i + 1}일</b><span>${giftName(g)}</span></div>`).join('')}</div>
      <p>지금까지 ${save.attend.count}일 출석 · 연속 ${save.attend.streak}일</p><button class="btn big ${can ? 'claim' : 'gotit'}" data-act="go" ${can ? '' : 'disabled'}>${can ? '출석하기' : '✔ 오늘 출석 완료 · 내일 또 만나요!'}</button>`;
    d.querySelector('.wal')!.innerHTML = wallet();
  };
  const d = mount('attend', `${head('출석 체크')}<div class="panel abody"></div>`, {
    back: () => app.go('menu'), go: () => { const g = M.attend(save); if (g) { persist(); sfx('level'); pop(`<b>출석 보상!</b><br>${giftHtml(g)}`); } draw(); },
  });
  draw();
}
export function shopScreen(app: AppApi) {
  const draw = () => {
    const s = M.META.shop, wl = M.shopLeft(save), sl = M.scaleLeft(save);
    d.querySelector('.sbox')!.innerHTML = `<h3>💳 특별 상점</h3><div class="paybox"><button class="pay" data-act="soon" data-v="광고 끄기"><span>🚫📺</span><b>광고 끄기</b></button><button class="pay" data-act="soon" data-v="보석 구매"><span>💎</span><b>보석 구매</b><small>현금</small></button><button class="pay" data-act="soon" data-v="코인 구매"><span>💰</span><b>코인 구매</b></button></div>
      <h3>🛒 보석·코인으로 사기</h3><div class="item"><span class="big">🥚</span><div><b>공룡 알 카드 1장</b><small>아직 없는 공룡 카드가 잘 나와요</small></div><button class="btn small" data-act="draw" data-v="1" ${M.canDraw(save, 1) ? '' : 'disabled'}>💎 ${M.META.draw.one}</button></div>
      <div class="item"><span class="big">🎁</span><div><b>공룡 알 카드 11장</b><small>10장 값으로 1장 더!</small></div><button class="btn small" data-act="draw" data-v="11" ${M.canDraw(save, 11) ? '' : 'disabled'}>💎 ${M.META.draw.ten}</button></div>
      <div class="item"><span class="big">🃏</span><div><b>만능 카드</b><small>원하는 공룡의 공룡 알 카드 1장으로 바꿔 써요 · 오늘 ${wl}/${s.perDay}번 남음</small></div><button class="btn small" data-act="wild" ${wl > 0 && save.gems >= s.gems ? '' : 'disabled'}>💎 ${s.gems}</button></div>
      <div class="item"><span class="big">💠</span><div><b>공룡 비늘 ${s.scale.n}개</b><small>무기·장비·펫 강화 재료 · 오늘 ${sl}/${s.scale.perDay}번 남음</small></div><button class="btn small" data-act="scale" ${sl > 0 && save.coins >= s.scale.coins ? '' : 'disabled'}>💰 ${s.scale.coins}</button></div>
      <p class="hint">💎 보석은 사냥 성공·새 테마·보스·미션·출석으로 받아요. 카드는 보석으로만 뽑을 수 있어요.<br>💰 코인은 능력치·별 올리기·스킬 바꾸기에 써요.</p>`;
    d.querySelector('.wal')!.innerHTML = wallet();
  };
  const d = mount('shop', `${head('상점')}<div class="panel sbox"></div>`, {
    back: () => app.go('menu'),
    draw: v => { const g = M.drawCards(save, +v === 11 ? 11 : 1); if (g) { persist(); sfx('rare'); pop(`<b>카드 ${g.cards}장!</b><br>${giftHtml({ list: g.list, wild: g.wild })}`); } draw(); },
    soon: v => pop(`<b>${v}</b><br>🛠️ 준비 중이에요! 조금만 기다려 주세요`),
    wild: () => { if (M.buyWild(save)) { persist(); sfx('pop'); } draw(); }, scale: () => { if (M.buyScale(save)) { persist(); sfx('pop'); } draw(); },
  });
  draw();
}

// ───────────────── 펫 ─────────────────
export function petScreen(app: AppApi) {
  let id = save.petOn[0] ?? Object.keys(save.pets)[0] ?? PETS[0].id, msg = '', f: 'all' | 'buff' | 'atk' = 'all';
  const d = mount('dexw pets', `${head(`펫 도감 <small>${Object.keys(save.pets).length}/${PETS.length}</small>`)}<div class="slot"><div class="petslots"></div><div class="ptabs tabs">${([['all', '모두'], ['buff', '💗 버프형'], ['atk', '⚔️ 공격형']] as const).map(([v, n]) => `<button data-act="pf" data-v="${v}" class="${v === f ? 'on' : ''}">${n}</button>`).join('')}</div><div class="wpanel"></div></div>`, { back: () => app.go('menu') });
  const host = d.querySelector<HTMLElement>('.wpanel')!, slots = d.querySelector<HTMLElement>('.petslots')!;
  const draw = () => {
    const open = M.petOpen(save), n = M.petSlots(save), on = M.activePets(save);
    slots.innerHTML = !open ? `<p class="hint">🔒 ${themeName(0, PET_THEME)} 테마가 열리면 펫을 데리고 다닐 수 있어요 (맵 Lv.${PET_THEME * PER_THEME})</p>`
      : [0, 1, 2].map(i => i < n ? (on[i] ? `<button class="pslot on" data-act="p" data-v="${on[i]}"><img src="${dinoThumb(petById(on[i])!.look)}" alt=""><small>${petById(on[i])!.name.replace('아기 ', '')}</small></button>` : '<div class="pslot"><i>빈 칸</i></div>')
        : `<button class="pslot lock" data-act="buy" ${M.canBuyPetSlot(save) ? '' : 'disabled'}><i>🔒</i><small>💎${num(M.META.pet.slotGems)}</small></button>`).join('') + `<p class="hint">펫은 최대 ${M.META.pet.max}마리! 2·3번째 칸은 보석으로 열어요</p>`;
    const w = petById(id)!, o = save.pets[id], G = GRADES[o?.grade ?? 0], isOn = on.includes(id), top = host.querySelector('.wgrid')?.scrollTop ?? 0;
    host.innerHTML = `<div class="wdetail"><div class="wd-h"><img src="${dinoThumb(w.look)}" alt=""><div><h3>${w.name}${o?.lv ? ` +${o.lv}` : ''}</h3><p><span class="tag">${w.kind === 'buff' ? '💗 버프형' : '⚔️ 공격형'}</span>${o ? `<span class="grade" style="background:${G.css}">${G.name}</span>` : ''}</p><p>${w.desc}</p></div></div>
        <p class="petinfo">${petInfo(w, o ?? { grade: 0, lv: 0, dup: 0 })}</p>
        <p class="hint">${w.kind === 'buff' ? '노멀·매직은 능력치 1개, 레어부터 여러 능력치를 함께 올려요' : '레어부터 기술을 쓰고, 유니크부터는 기절도 시켜요'}</p>
        <div class="row">${o ? `<button class="btn small" data-act="on" ${open && (isOn || on.length < n) ? '' : 'disabled'}>${isOn ? '내려놓기' : '데리고 가기'}</button>${o.lv >= CFG.maxWeaponLv ? '<span>최고 강화!</span>' : `<button class="btn small" data-act="dup" ${canUpPetDup(id) ? '' : 'disabled'}>중복으로 강화 (${o.dup}/${dupCost(o.lv)})</button><button class="btn small" data-act="mat" ${canUpPetMat(id) ? '' : 'disabled'}>재료로 강화</button>`}` : ''}<button class="btn small" data-act="craft" ${canCraftPet(w) ? '' : 'disabled'}>${o ? '하나 더 만들기' : '펫 만들기'}</button></div>
        ${o && o.lv < CFG.maxWeaponLv ? `<div class="costs">강화: ${costHtml(petMatCost(w, o.lv))}</div>` : ''}<div class="costs">만들기: ${costHtml(w.recipe)}</div><p class="msg">${msg}</p></div>
      <div class="wgrid">${PETS.map((x, i) => [x, i] as const).filter(([x]) => f === 'all' || (f === 'buff' ? x.kind === 'buff' : x.kind !== 'buff')).map(([x, i]) => { const q = save.pets[x.id]; return `<button class="wcard${x.id === id ? ' on' : ''}${q ? '' : ' no'}" data-act="w" data-v="${x.id}" style="--g:${q ? GRADES[q.grade].css : '#b9a98a'}"><i class="no">${i + 1}</i><img src="${dinoThumb(x.look)}" alt=""><b>${x.name.replace('아기 ', '')}</b><small>${q ? `${GRADES[q.grade].name}${q.lv ? ` +${q.lv}` : ''}${on.includes(x.id) ? ' · 함께' : ''}` : canCraftPet(x) ? '만들 수 있어요!' : x.kind === 'buff' ? '버프형' : '공격형'}</small></button>`; }).join('')}</div>`;
    host.querySelector('.wgrid')!.scrollTop = top; d.querySelector('.wal')!.innerHTML = wallet(); msg = '';
  };
  bind(d, {
    w: v => { id = v; draw(); }, p: v => { id = v; draw(); },
    pf: (v, e) => { f = v as typeof f; d.querySelectorAll('.ptabs button').forEach(x => x.classList.toggle('on', x === e)); draw(); },
    on: () => { if (M.togglePet(save, id)) { persist(); sfx('pop'); app.bagChanged(); } draw(); },
    buy: () => { if (M.buyPetSlot(save)) { persist(); sfx('level'); msg = '펫 칸이 하나 늘었어요!'; } draw(); },
    dup: () => { if (upgradePet(id, 'dup')) { sfx('up'); msg = '강화 성공!'; app.bagChanged(); } draw(); }, mat: () => { if (upgradePet(id, 'mat')) { sfx('up'); msg = '강화 성공!'; app.bagChanged(); } draw(); },
    craft: () => { const g = rollGrade(0.5), r = craftPet(id, g); if (r) { sfx('rare'); msg = `[${GRADES[g].name}] ${petById(id)!.name}를 만들었어요!${r === 'dup' ? ' 강화 재료로 모았어요.' : ''}`; if (r === 'new' && M.petOpen(save) && save.petOn.length < M.petSlots(save)) { M.togglePet(save, id); persist(); msg += ' 바로 데리고 가요!'; } app.bagChanged(); } draw(); },
  });
  draw();
}

// ───────────────── 설정 · 일시정지 · 가방 ─────────────────
function settingsBody() {
  const s = save.set;
  return `<label>배경음악 <input type="range" min="0" max="1" step="0.05" value="${s.bgm}" data-s="bgm"></label><label>효과음 <input type="range" min="0" max="1" step="0.05" value="${s.sfx}" data-s="sfx"></label>
    <div class="opt"><span>화면 흔들림</span><button class="btn small" data-act="shake">${s.shake ? '켜짐' : '꺼짐'}</button></div><div class="opt"><span>그래픽 품질</span><button class="btn small" data-act="quality">${QUALITY_NAME[qLv()]}</button></div>
    <div class="opt"><span>궁극기 컷인 연출</span><button class="btn small" data-act="ult">${s.ult !== false ? '켜짐' : '꺼짐'}</button></div><div class="opt"><span>진동</span><button class="btn small" data-act="vib">${s.vib ? '켜짐' : '꺼짐'}</button></div>`;
}
function bindSettings(d: HTMLElement) { d.querySelectorAll<HTMLInputElement>('[data-s]').forEach(i => i.addEventListener('input', () => { save.set[i.dataset.s as 'bgm' | 'sfx'] = +i.value; applyVolume(); persist(); })); }
const setActs = (app: AppApi): Acts => ({
  shake: (_, e) => { save.set.shake = !save.set.shake; e.textContent = save.set.shake ? '켜짐' : '꺼짐'; persist(); },
  ult: (_, e) => { save.set.ult = save.set.ult === false; e.textContent = save.set.ult ? '켜짐' : '꺼짐'; persist(); },
  vib: (_, e) => { save.set.vib = !save.set.vib; e.textContent = save.set.vib ? '켜짐' : '꺼짐'; persist(); if (save.set.vib) navigator.vibrate?.(40); },
  quality: (_, e) => { save.set.quality = QUALITIES[(qLv() + 1) % 4]; e.textContent = QUALITY_NAME[qLv()]; setGfx(qLv()); persist(); app.quality(); },
});
export function settingsScreen(app: AppApi) {
  let sure = false;
  const d = mount('settings', `${head('게임 설정')}<div class="panel">${settingsBody()}<h3>조작 방법</h3>${KEYS}<button class="btn small warn" data-act="reset">처음부터 다시 하기</button></div>`, {
    ...setActs(app), back: () => app.go('menu'),
    reset: (_, e) => { if (!sure) { sure = true; e.textContent = '정말요? 한 번 더 누르면 기록이 지워져요'; return; } resetSave(); e.textContent = '기록을 지웠어요'; sure = false; },
  });
  bindSettings(d);
}
const KEYS = `<ul class="keys"><li><kbd>왼쪽 원</kbd>이동 (끝까지 밀면 달리기)</li><li><kbd>큰 버튼</kbd>기본 스킬</li><li><kbd>왼쪽 버튼</kbd>특수 스킬 (공룡 Lv.5)</li><li><kbd>위 버튼</kbd>궁극기 (공룡 Lv.10 · 게이지 100%)</li><li><kbd>키보드</kbd>WASD · J 기본 · Q/K/우클릭 특수 · Space 궁극기</li></ul>`;
export function pauseScreen(app: AppApi) {
  const d = mount('overlay', `<div class="panel"><h2>잠깐 쉬어요</h2><button class="btn big" data-act="resume">계속하기</button>${settingsBody()}${KEYS}<button class="btn small" data-act="quit">메뉴로 나가기</button></div>`, { ...setActs(app), resume: () => app.resume(), quit: () => app.quit() });
  bindSettings(d);
}
const STATS: [StatId, string, string, string][] = [['hp', '❤️', '최대 체력', '+22'], ['atk', '⚔️', '공격력', '+7%'], ['def', '🛡️', '방어력', '+2'], ['spd', '👟', '이동 속도', '+3%'], ['aspd', '⚡', '공격 속도', '+2%'], ['crit', '🎯', '크리티컬', '+2.5%']];
/** 공룡마다 능력치: 골드로 올리고, 💎보석을 쓰면 초기화하면서 쓴 골드를 모두 돌려받는다 */
function statsHtml(id: string) {
  const own = !!save.owned[id], sp = speciesById(id), cap = M.statCap(save), b = M.statBuys(save, id), full = b >= cap, c = M.statCost(save, id), st = M.dinoStats(save, id), P = playerStats(id);
  if (!own) return `<p class="lockinfo">🔒 아직 없는 공룡이에요</p>`;
  const now: Record<StatId, string> = { hp: String(P.hp), atk: P.atk.toFixed(1), def: P.def.toFixed(1), spd: P.spd.toFixed(1), aspd: `${(P.aspd * sp.aspd / SLASH_DUR).toFixed(2)}회/초`, crit: `${Math.round(P.crit * 100)}%` };
  const spent = M.statSpent(save, id);
  return `<div class="skdino"><img src="${dinoThumb(id)}" alt=""><div><b>${sp.name} <em>공룡 Lv.${SK.dinoLv(save, id)}</em></b><small>이 공룡만의 능력치예요</small></div></div>
    <p class="pts">💰 골드로 올리기 <small>${b}/${cap}단계 · ${full ? '지역 보스를 물리치면 한도가 늘어요' : `다음 1단계 💰${num(c)}`}</small></p>
    <p class="power">전투력 ${powerHtml(M.nextPlan(save), id)}</p>
    ${STATS.map(([s, ic, n, v]) => `<div class="stat"><span>${ic} ${n} <small>${v}</small></span><em>${st[s]}단계 · ${now[s]}${M.statFull(save, id, s) ? ' (최고)' : ''}</em><button class="btn small" data-act="stat" data-v="${s}" ${M.canBuyStat(save, id, s) ? '' : 'disabled'}>💰${num(c)}</button></div>`).join('')}
    <p class="hint">처음엔 느려요! 👟이동 속도 10단계 · ⚡공격 속도 20단계를 올리면 시원하게 빨라져요</p>
    <div class="row"><button class="btn small" data-act="reset" ${M.canResetStats(save, id) ? '' : 'disabled'}>💎 보석 사용하기 (💎${M.META.stat.resetGems})</button><small>능력치를 모두 초기화하고 쓴 골드 💰${num(spent)}를 돌려받아요</small></div>`;
}
const statActs = (id: () => string, again: () => void, changed: () => void): Acts => ({
  stat: v => { if (M.buyStat(save, id(), v as StatId)) { persist(); sfx('up'); changed(); again(); } },
  reset: () => { const back = M.resetStats(save, id()); if (back) { persist(); sfx('pop'); changed(); again(); pop(`능력치를 초기화했어요<br>💰${num(back)} 골드를 돌려받았어요`); } },
});
/** 능력치를 볼 공룡과 돌아갈 화면 (공룡 선택의 📈 능력치 버튼) */
let statView: { id: string; back: Go } | null = null;
export function statScreen(app: AppApi) {
  const id = statView?.id ?? save.dino, back: Go = statView?.back ?? 'select';
  const draw = () => { d.querySelector('.stats')!.innerHTML = statsHtml(id); d.querySelector('.wal')!.innerHTML = wallet(); };
  const d = mount('statscr', `${head(`능력치 <small>${speciesById(id).name}</small>`)}<div class="panel"><div class="stats"></div></div>`, { back: () => app.go(back), ...statActs(() => id, () => draw(), () => app.bagChanged()) });
  draw(); app.preview(id);
}
export function bagScreen(app: AppApi, _diet: Diet, startTab: 'weapon' | 'helmet' | 'armor' | 'mats' | 'stats', close?: () => void) {
  const d = mount('overlay bag', `<div class="panel wide"><header class="top"><button class="btn small" data-act="resume">${close ? '← 돌아가기' : '← 사냥터로'}</button><h2>가방</h2><span></span></header><div class="tabs"><button data-act="tab" data-v="weapon">무기</button><button data-act="tab" data-v="helmet">장비</button><button data-act="tab" data-v="stats">능력치</button><button data-act="tab" data-v="mats">재료</button></div><div class="slot"></div></div>`, {
    resume: () => close ? close() : app.resume(), tab: v => tab(v), ...statActs(() => save.dino, () => tab('stats'), () => app.bagChanged()),
  });
  const tab = (t: string) => {
    if (t === 'armor') t = 'helmet';
    d.querySelectorAll<HTMLElement>('.tabs button').forEach(x => x.classList.toggle('on', x.dataset.v === t)); const h = document.createElement('div'); d.querySelector('.slot')!.replaceChildren(h);
    if (t === 'weapon') { h.className = 'wpanel'; weaponPanel(h, () => app.bagChanged()); }
    else if (t === 'helmet') { h.className = 'wpanel'; gearPanel(h, () => app.bagChanged()); }
    else if (t === 'mats') { h.className = 'matgrid'; h.innerHTML = MAT_IDS.map(m => `<div class="${matCount(m) ? '' : 'no'}"><span>${MATS[m].icon}</span><b>${MATS[m].name}</b><em>${matCount(m)}</em></div>`).join(''); }
    else { h.className = 'stats'; h.innerHTML = statsHtml(save.dino); }
  };
  tab(startTab);
}

// ───────────────── 결과 ─────────────────
export function resultScreen(app: AppApi, r: HuntResult, rw: M.HuntReward | null, coop = false) {
  const rare = r.weapons.some(w => w.grade >= 2), mats = MAT_IDS.filter(k => r.mats[k]);
  const mm = `${Math.floor(r.time / 60)}분 ${Math.floor(r.time % 60)}초`;
  const extra = !rw ? '' : `<div class="rwd"><p><b>사냥 보상</b> ${giftHtml(rw.gift)}${rw.event ? ` <span class="ev">주말 💎+${rw.event}</span>` : ''}</p>
    ${rw.mapUp ? `<p class="up">맵 레벨 ${save.map.lv}!${rw.themeGift ? ` 새 테마가 열렸어요 → ${giftHtml(rw.themeGift)}` : ''}${M.bossReady(save) ? ' <b>??? 보스가 나타났어요!</b>' : ''}</p>` : ''}
    ${rw.bossGift ? `<p class="up"><b>지역 보스를 물리쳤어요!</b> ${giftHtml(rw.bossGift)} · 금화 +${rw.gold}${M.allClear(save) ? ' · 모든 지역 정복!' : ` · <b>${REGIONS[rw.region].name}</b>이 열렸어요!`}</p>` : ''}</div>`;
  const d = mount('result', `<div class="panel"><h1>사냥 성공!</h1><p class="who">${r.plan.bossName}${rare ? ' · 희귀 무기 획득!' : ''}</p>
    <div class="nums"><div><b data-n="${r.dinoXp}">0</b>공룡 경험치 <small>Lv.${r.dinoLv}</small></div><div><b data-n="${r.combo}">0</b>최대 콤보</div></div>${extra}
    <p class="small">${mm} 동안 ${r.kills + 1}마리 사냥</p>
    ${r.weapons.length || r.gear.length ? `<h3>얻은 무기·장비</h3><div class="rw">${r.weapons.map(w => `<div style="--g:${GRADES[w.grade].css}"><img src="${weaponThumb(w.id)}" alt=""><b>${weaponById(w.id).name}</b><em>${GRADES[w.grade].name}</em></div>`).join('')}${r.gear.map(w => `<div style="--g:${GRADES[w.grade].css}"><img src="${gearThumb(w.id)}" alt=""><b>${gearById(w.id)!.name}</b><em>${GRADES[w.grade].name}</em></div>`).join('')}</div>` : ''}
    ${mats.length ? `<h3>모은 재료</h3><p class="rm">${mats.map(k => `${MATS[k].icon}${r.mats[k]}`).join(' ')}</p>` : ''}
    <div class="row">${coop ? '<button class="btn big" data-act="lobby">대기실로</button><button class="btn" data-act="menu">방 나가기</button>' : `<button class="btn big" data-act="again">${M.bossReady(save) ? '??? 보스에게!' : '다음 사냥!'}</button><button class="btn" data-act="maps">지도</button><button class="btn" data-act="menu">로비</button>`}</div></div>${Array.from({ length: 30 }, (_, i) => `<i class="conf" style="left:${i * 3.3}%;--d:${(i * 0.37) % 2.4}s;--c:${['#ffc42e', '#f0562b', '#6cc04a', '#5fb2ff', '#ff8fc0'][i % 5]}"></i>`).join('')}`,
    { again: () => app.play(M.nextPlan(save)), maps: () => app.go('maps'), menu: () => app.go('menu'), lobby: () => app.lobby() });
  r.opened.forEach((slot, i) => setTimeout(() => unlockShow(SK.equippedSkills(save, save.dino)[slot - 1]), 600 + i * 2700));
  // 스플래시 스킬은 궁극기와 같은 공룡 Lv.10에 열린다 (UNLOCK[2] === SPLASH_LV)
  if (r.opened.includes(3) && UNLOCK[2] === SPLASH_LV) setTimeout(() => unlockShow(SK.equippedSkills(save, save.dino)[0], '스플래시 스킬 해금!'), 600 + r.opened.length * 2700);
  d.querySelectorAll<HTMLElement>('[data-n]').forEach(e => { const n = +e.dataset.n!, t0 = performance.now(); const f = () => { const u = Math.min(1, (performance.now() - t0) / 900); e.textContent = Math.round(n * u).toLocaleString('ko-KR'); if (u < 1 && e.isConnected) requestAnimationFrame(f); }; f(); });
}
