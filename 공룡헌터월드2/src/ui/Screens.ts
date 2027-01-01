import { CFG, xpNeed } from '../config/gameConfig';
import { DIET_NAME, SPECIES, speciesById, type Diet, type Species } from '../characters/DinosaurData';
import { canCraft, canCraftGear, canUpDup, canUpGearDup, canUpGearMat, canUpMat, costHtml, craft, craftGear, dupCost, equip, gearMatCost, matCost, matCount, ownPower, playerStats, upgrade, upgradeGear, wear } from '../items/Inventory';
import { GEAR, SLOT_NAME, gearById, gearStat } from '../gear/GearData';
import { MATS, MAT_IDS } from '../items/Item';
import { persist, resetSave, save, type MapId, type StatId } from '../save/SaveManager';
import { GRADES, WEAPONS, weaponById } from '../weapons/WeaponData';
import { rollGrade } from '../items/DropSystem';
import { applyVolume, sfx } from '../audio/AudioManager';
import { dinoThumb, gearThumb, weaponThumb } from './Thumbs';
import type { HuntResult } from '../scenes/GameScene';
import * as M from '../meta/Meta';
import { PER_REGION, PER_THEME, REGIONS, REGION_BOSS, THEMES, themeName } from '../meta/Themes';

export type Go = 'menu' | 'select' | 'maps' | 'dexDino' | 'dexWeapon' | 'dexGear' | 'settings' | 'friends' | 'missions' | 'attend' | 'shop' | 'stats';
export interface AppApi {
  go(s: Go): void;
  coopPlay(map: MapId, seed: number): void; coopLost(text: string): void; lobby(): void;
  play(plan: M.HuntPlan, seed?: number): void; preview(id: string): void; demo(): void; quality(): void;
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
const wallet = () => `<span class="coin">💰 ${num(save.coins)}</span><span class="wild">🃏 ${save.wild}</span>`;
const head = (t: string, back = 'back') => `<header class="top"><button class="btn small" data-act="${back}">←</button><h2>${t}</h2><span class="wal">${wallet()}</span></header>`;
const badge = (n: number) => n > 0 ? `<em class="bd">${n}</em>` : '';
const stars = (n: number) => n ? `<span class="stars">${'★'.repeat(n)}</span>` : '';
const giftHtml = (g: M.Gift | null) => !g ? '' : [(g.list ?? []).length ? `<span class="gcards">${(g.list ?? []).map(id => `<img src="${dinoThumb(id)}" title="${speciesById(id).name}" alt="">`).join('')}</span>` : '', g.wild ? `🃏 만능 카드 ${g.wild}` : '', g.coins ? `💰 ${num(g.coins)}` : ''].filter(Boolean).join(' ');
/** 잠깐 떴다 사라지는 알림 */
export function pop(html: string) { const e = document.createElement('div'); e.className = 'poptoast'; e.innerHTML = html; ui().append(e); setTimeout(() => e.classList.add('bye'), 2200); setTimeout(() => e.remove(), 2600); }

// ───────────────── 로비 (메인) ─────────────────
export function menuScreen(app: AppApi) {
  const daily = M.refresh(save); persist();
  const pl = M.nextPlan(save), mg = M.mergeables(save).length, att = M.canAttend(save), mb = M.missionBadge(save);
  const ib = (act: string, icon: string, name: string, b = '') => `<button class="ib" data-act="${act}"><span class="ic">${icon}</span><span class="nm">${name}</span>${b}</button>`;
  mount('menu', `<header class="lb-top"><span class="lv">헌터 Lv.${save.level}</span><span class="wal">${wallet()}</span><button class="ib sm" data-act="settings" aria-label="설정"><span class="ic">⚙️</span></button></header>
    <div class="title"><h1><span>DINO</span><span>HUNTER 2</span></h1><p>공룡 헌터 월드 2</p></div>
    <nav class="colL">${ib('maps', '🗺️', '지도')}${ib('stats', '📈', '능력치', badge(save.points))}${ib('select', `<img src="${dinoThumb(save.dino)}" alt="">`, '공룡 선택')}</nav>
    <nav class="colR">${ib('missions', '📋', '미션', badge(mb))}${ib('attend', '📅', '출석', att ? badge(1) : '')}${ib('shop', '🛒', '상점')}</nav>
    <div class="playbox"><p class="where"><b>${pl.name}</b> · ${pl.regionBoss ? '??? 보스전' : `맵 Lv.${pl.climb ? pl.lv : save.map.lv}`}</p>
      <button class="btn big" data-act="start">사냥 시작</button><button class="btn friends" data-act="friends">👫 친구와 함께하기</button></div>
    <nav class="dock">${ib('dexDino', '🦕', '공룡 도감', badge(mg))}${ib('dexWeapon', '🗡️', '무기 도감')}${ib('dexGear', '🛡️', '장비 도감')}</nav>`, {
    maps: () => app.go('maps'), stats: () => app.go('stats'), select: () => app.go('select'), missions: () => app.go('missions'), attend: () => app.go('attend'), shop: () => app.go('shop'),
    dexDino: () => app.go('dexDino'), dexWeapon: () => app.go('dexWeapon'), dexGear: () => app.go('dexGear'), settings: () => app.go('settings'), friends: () => app.go('friends'),
    start: () => app.play(M.nextPlan(save)),
  });
  app.preview(save.dino);
  if (daily.cards || daily.wild || daily.coins) pop(`<b>어제 못 받은 미션 보상을 넣어 두었어요</b><br>${giftHtml(daily)}`);
}

// ───────────────── 공룡 선택 · 공룡 도감 (카드 머지) ─────────────────
const meter = (n: string, v: number, max: number, t: string | number) => `<div class="meter"><span>${n}</span><i><b style="width:${Math.min(100, v / max * 100)}%"></b></i><em>${t}</em></div>`;
function stageRow(id: string) {
  const c = save.cards[id] ?? [], top = save.owned[id] ? 6 : M.META.merges;
  return `<div class="stg">${M.STAGE_NAME.slice(0, top).map((n, i) => `<span class="${(c[i] ?? 0) >= 2 && M.canMerge(save, id, i) ? 'ok' : ''}" title="${n}"><i>${M.STAGE_ICON[i]}</i><b>${c[i] ?? 0}</b><small>${n}</small></span>`).join('')}${save.owned[id] ? '' : '<span class="goal"><i>🔓</i><b>획득</b><small>공룡 획득</small></span>'}</div>`;
}
function dinoDetail(s: Species, dex: boolean) {
  const own = save.owned[s.id], b = playerStats(s.id), sk = own ? speciesById(M.skillOf(save, s.id)) : s, need = M.needOf(save, s.id), sc = M.starCost(save, s.id);
  const prog = own ? '' : `<div class="prog"><i><b style="width:${Math.min(100, M.valueOf(save, s.id) / M.NEED * 100)}%"></b></i><span>공룡 알 카드로 ${M.valueOf(save, s.id)} / ${M.NEED}</span></div>`;
  return `<div class="dd-h"><h3>${s.name}</h3><span class="tag ${s.diet}">${DIET_NAME[s.diet]}</span>${own ? stars(own.star) : '<span class="tag lock">🔒 아직 없어요</span>'}</div>
    ${meter('체력', s.hp, 240, own ? b.hp : s.hp)}${meter('공격력', s.atk, 19, Math.round(own ? b.atk : s.atk))}${meter('방어력', s.def, 19, Math.round(own ? b.def : s.def))}${meter('이동 속도', s.spd, 7.8, s.spd.toFixed(1))}
    <p class="sp"><b>⭐ ${sk.special.name}</b> ${sk.special.desc}${sk.id !== s.id ? ` <small>(${sk.name}의 기술)</small>` : ''}</p>
    ${dex ? `${prog}${stageRow(s.id)}<div class="row"><button class="btn small" data-act="merge" ${M.canMergeAny(save, s.id) ? '' : 'disabled'}>✨ 머지하기</button><button class="btn small" data-act="wild" ${save.wild > 0 && need > 0 ? '' : 'disabled'}>🃏 만능 카드 쓰기 (${Math.min(save.wild, need)})</button>${own && sc ? `<button class="btn small" data-act="star" ${M.canStar(save, s.id) ? '' : 'disabled'}>★ 별 올리기 (${M.STAGE_ICON[sc.stage]}1 + 💰${sc.coins})</button>` : ''}${M.surplus(save, s.id) ? `<button class="btn small" data-act="recycle">남는 카드 → 🃏${M.surplus(save, s.id)}</button>` : ''}<button class="btn small" data-act="demo">기술 보기</button></div>`
      : `<div class="row"><button class="btn small" data-act="demo">기술 보기</button><button class="btn small" data-act="gear">🛡️ 장비</button><button class="btn small" data-act="reroll" ${M.canReroll(save) && save.coins >= M.META.reroll ? '' : 'disabled'}>🎲 스킬 바꾸기 💰${M.META.reroll}</button>${sc ? `<button class="btn small" data-act="star" ${M.canStar(save, s.id) ? '' : 'disabled'}>★ 별 올리기</button>` : ''}</div>${M.canReroll(save) ? '' : `<p class="hint">스킬 바꾸기는 ${REGIONS[M.META.skillRegion].name}이 열리면 할 수 있어요</p>`}<button class="btn big" data-act="ok">이 공룡으로 사냥!</button>`}
    <p class="msg" data-k="msg"></p>`;
}
/** 머지 연출: 카드 두 장이 부딪쳐 다음 단계가 튀어나온다 */
function mergeShow(id: string, top: number, unlocked: boolean, n: number) {
  const e = document.createElement('div'); e.className = 'mergeShow' + (unlocked ? ' big' : '');
  const ic = unlocked ? '🔓' : M.STAGE_ICON[top], nm = unlocked ? '공룡 획득!' : `${M.STAGE_NAME[top]}!`;
  e.innerHTML = `<div class="ms-in"><span class="ms-a"><img src="${dinoThumb(id)}" alt=""></span><span class="ms-b"><img src="${dinoThumb(id)}" alt=""></span><div class="ms-out"><i>${ic}</i><img src="${dinoThumb(id)}" alt=""><b>${speciesById(id).name}</b><span>${nm}${n > 1 ? ` (머지 ${n}번)` : ''}</span></div>${Array.from({ length: 18 }, (_, i) => `<u style="--a:${i * 20}deg;--c:${['#ffc42e', '#ff8fc0', '#6cc04a', '#5fb2ff'][i % 4]}"></u>`).join('')}</div>`;
  ui().append(e); sfx(unlocked ? 'level' : 'rare'); e.addEventListener('click', () => e.remove()); setTimeout(() => e.remove(), unlocked ? 2600 : 1700);
}
export function dinoScreen(app: AppApi, dex: boolean) {
  let id = dex || save.owned[save.dino] ? save.dino : Object.keys(save.owned)[0], f: Diet | 'all' = 'all';
  const list = () => {
    const l = SPECIES.filter(s => (dex || save.owned[s.id]) && (f === 'all' || s.diet === f));
    return dex ? l.sort((a, b) => +M.canMergeAny(save, b.id) - +M.canMergeAny(save, a.id) || +!!save.owned[b.id] - +!!save.owned[a.id]) : l;
  };
  const card = (s: Species) => { const o = save.owned[s.id], mg = dex && M.canMergeAny(save, s.id); return `<button class="card ${s.diet}${s.id === id ? ' on' : ''}${o ? '' : ' locked'}${mg ? ' mg' : ''}" data-act="pick" data-v="${s.id}"><img src="${dinoThumb(s.id)}" alt=""><b>${s.name}</b><small>${o ? stars(o.star) || `<span class="tag ${s.diet}">${DIET_NAME[s.diet]}</span>` : `🥚 ${M.valueOf(save, s.id)}/${M.NEED}`}</small>${mg ? '<em class="mgb">머지!</em>' : ''}</button>`; };
  const title = () => dex ? `공룡 도감 <small>${Object.keys(save.owned).length}/${SPECIES.length}</small>` : '공룡 선택';
  const d = mount('select', `${head(title())}<div class="sbody"><aside class="detail">${dinoDetail(speciesById(id), dex)}</aside><div class="pane"><div class="tabs">${([['all', '모두'], ['carn', '육식'], ['herb', '초식']] as const).map(([v, n]) => `<button data-act="filter" data-v="${v}" class="${v === f ? 'on' : ''}">${n}</button>`).join('')}${dex ? `<button class="mall" data-act="mergeAll" ${M.mergeables(save).length ? '' : 'disabled'}>✨ 모두 머지</button>` : ''}</div>${dex ? `<div class="buywild"><span>🃏 만능 카드 ${save.wild}장 · 상점에서 살 수 있어요</span><button class="btn small" data-act="shop">🛒 상점</button></div>` : ''}<div class="cards">${list().map(card).join('')}</div></div></div>`, {
    back: () => app.go('menu'), demo: () => app.demo(), ok: () => { save.dino = id; persist(); app.play(M.nextPlan(save)); }, shop: () => app.go('shop'),
    gear: () => bagScreen(app, speciesById(save.dino).diet, 'helmet', () => app.go('select')),
    filter: (v, e) => { f = v as Diet | 'all'; d.querySelectorAll('.tabs button[data-act=filter]').forEach(x => x.classList.toggle('on', x === e)); redraw(false); },
    pick: v => { id = v; if (!dex && save.owned[v]) { save.dino = v; persist(); } redraw(false); app.preview(v); },
    merge: () => { const r = M.mergeAll(save, id); if (r.n) { persist(); mergeShow(id, r.top, r.unlocked, r.n); if (r.unlocked) app.preview(id); } redraw(true); },
    mergeAll: () => { let last = '', n = 0, un = 0, top = 0; for (const k of M.mergeables(save)) { const r = M.mergeAll(save, k); n += r.n; if (r.unlocked) un++; if (r.n) { last = k; top = r.top; } } if (n) { persist(); mergeShow(last, top, un > 0, n); if (un) msg(`새 공룡 ${un}마리를 얻었어요!`); } redraw(true); },
    wild: () => { const k = M.useWild(save, id, save.wild); if (k) { persist(); sfx('pop'); } redraw(true); msg(`만능 카드 ${k}장을 ${speciesById(id).name} 공룡 알 카드로 바꿨어요`); },
    star: () => { if (M.starUp(save, id)) { persist(); sfx('level'); app.preview(id); redraw(true); msg('별이 올랐어요! 체력·공격력 +6%'); } },
    recycle: () => { const n = M.recycle(save, id); if (n) { persist(); redraw(true); msg(`만능 카드 ${n}장을 받았어요`); } },
    reroll: () => { const k = M.reroll(save, id); if (k) { persist(); sfx('rare'); app.preview(id); redraw(true); msg(`새 스킬: ${speciesById(k).special.name}!`); } },
  });
  const msg = (t: string) => { const e = d.querySelector('[data-k=msg]'); if (e) e.textContent = t; };
  const redraw = (all: boolean) => {
    d.querySelector('.detail')!.innerHTML = dinoDetail(speciesById(id), dex); d.querySelector('.cards')!.innerHTML = list().map(card).join('');
    if (all) { d.querySelector('.top h2')!.innerHTML = title(); d.querySelector('.wal')!.innerHTML = wallet(); const b = d.querySelector('.buywild span'); if (b) b.textContent = `🃏 만능 카드 ${save.wild}장 · 상점에서 살 수 있어요`; const ma = d.querySelector<HTMLButtonElement>('.mall'); if (ma) ma.disabled = !M.mergeables(save).length; }
  };
  app.preview(id);
}

// ───────────────── 지도: 지역 5곳 × 테마 10종 + ??? 보스 ─────────────────
export function mapScreen(app: AppApi) {
  let r = Math.min(save.region, M.topRegion(save));
  const draw = () => {
    const top = M.topRegion(save), ct = M.curTheme(save), br = M.bossReady(save) && r === top, R = REGIONS[r];
    const cards = THEMES.map((t, i) => {
      const open = M.themeOpen(save, r, i), now = r === top && i === ct && !M.bossReady(save) && !M.allClear(save), done = open && !now, lv0 = r * PER_REGION + i * PER_THEME;
      const st = !open ? '🔒 잠겨 있어요' : now ? `도전 중 ${save.map.lv - lv0}/${PER_THEME}` : '✔ 완료 · 연습';
      return `<button class="tcard${now ? ' now' : ''}${done ? ' done' : ''}" data-act="play" data-v="${i}" ${open ? '' : 'disabled'} style="--c:${t.color}"><span class="pic"><img src="${dinoThumb(t.boss)}" alt=""></span><b>${themeName(r, i)}</b><small>${st}</small><small>Lv.${lv0 + 1}~${lv0 + PER_THEME}</small></button>`;
    }).join('');
    const rb = REGION_BOSS[r], beat = save.map.boss > r;
    const boss = `<button class="tcard boss${br ? ' now' : ''}" data-act="play" data-v="-1" ${br ? '' : 'disabled'}><span class="pic">${beat || br ? `<img src="${dinoThumb(rb.boss)}" alt="">` : '<i>?</i>'}</span><b>${beat ? rb.name : '???'}</b><small>${beat ? '✔ 물리쳤어요' : br ? '보스가 나타났어요!' : `테마 10개를 모두 끝내면 나와요`}</small></button>`;
    d.querySelector('.rinfo')!.innerHTML = `<b style="color:${R.color}">${R.name}</b> <span>${R.desc} · 코인 ×${R.coin}</span><span class="mlv">맵 레벨 ${save.map.lv}</span>`;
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
function weaponPanel(host: HTMLElement, changed: () => void) {
  const list = WEAPONS; let id = save.weapon, msg = '';
  const draw = () => {
    const w = weaponById(id), o = save.weapons[id], G = GRADES[o?.grade ?? 0], on = save.weapon === id, top = host.querySelector('.wgrid')?.scrollTop ?? 0;
    host.innerHTML = `<div class="wdetail"><div class="wd-h"><img src="${weaponThumb(id)}" alt=""><div><h3>${w.name}${o?.lv ? ` +${o.lv}` : ''}</h3><p>${o ? `<span class="grade" style="background:${G.css}">${G.name}</span>` : ''}${w.gold ? '<span class="grade" style="background:#e0a020">최강 황금</span>' : ''}</p><p>${w.desc}</p></div></div>
        ${meter('공격력', ownPower(w), 70, ownPower(w))}${meter('공격 속도', w.speed, 1.5, w.speed.toFixed(2))}${meter('넉백', w.kb, 1.7, w.kb.toFixed(1))}
        <div class="row">${o ? `<button class="btn small" data-act="eq" ${on ? 'disabled' : ''}>${on ? '장착 중' : '장착하기'}</button>${o.lv >= CFG.maxWeaponLv ? '<span>최고 강화!</span>' : `<button class="btn small" data-act="dup" ${canUpDup(id) ? '' : 'disabled'}>중복으로 강화 (${o.dup}/${dupCost(o.lv)})</button><button class="btn small" data-act="mat" ${canUpMat(id) ? '' : 'disabled'}>재료로 강화</button>`}` : ''}<button class="btn small" data-act="craft" ${canCraft(w) ? '' : 'disabled'}>${o ? '하나 더 만들기' : '무기 만들기'}</button></div>
        ${o && o.lv < CFG.maxWeaponLv ? `<div class="costs">강화: ${costHtml(matCost(w, o.lv))}</div>` : ''}<div class="costs">만들기: ${costHtml(w.recipe)}</div><p class="msg">${msg}</p></div>
      <div class="wgrid">${list.map((x, i) => { const q = save.weapons[x.id]; return `<button class="wcard${x.id === id ? ' on' : ''}${q ? '' : ' no'}${x.gold ? ' gold' : ''}" data-act="w" data-v="${x.id}" style="--g:${q ? GRADES[q.grade].css : '#b9a98a'}"><i class="no">${i + 1}</i><img src="${weaponThumb(x.id)}" alt=""><b>${x.name}</b><small>${q ? `${GRADES[q.grade].name}${q.lv ? ` +${q.lv}` : ''}${save.weapon === x.id ? ' · 장착' : ''}` : canCraft(x) ? '만들 수 있어요!' : '아직 없어요'}</small></button>`; }).join('')}</div>`;
    host.querySelector('.wgrid')!.scrollTop = top; msg = '';
  };
  bind(host, {
    w: v => { id = v; draw(); }, eq: () => { equip(id); changed(); draw(); },
    dup: () => { if (upgrade(id, 'dup')) { sfx('up'); msg = '강화 성공!'; changed(); } draw(); }, mat: () => { if (upgrade(id, 'mat')) { sfx('up'); msg = '강화 성공!'; changed(); } draw(); },
    craft: () => { const g = weaponById(id).gold ? 4 : rollGrade(0.5), r = craft(id, g); if (r) { sfx('rare'); msg = `[${GRADES[g].name}] 무기를 만들었어요!${r === 'dup' ? ' 강화 재료로 모았어요.' : ''}`; changed(); } draw(); },
  });
  draw();
}
function gearPanel(host: HTMLElement, changed: () => void) {
  const list = GEAR; let id = save.wear.armor || save.wear.helmet || list[0].id, msg = '';
  const draw = () => {
    const w = gearById(id)!, slot = w.slot, o = save.gear[id], G = GRADES[o?.grade ?? 0], on = save.wear[slot] === id, top = host.querySelector('.wgrid')?.scrollTop ?? 0, st = gearStat(w, o ?? { grade: 0, lv: 0 });
    host.innerHTML = `<div class="wdetail"><div class="wd-h"><img src="${gearThumb(id)}" alt=""><div><h3>${w.name}${o?.lv ? ` +${o.lv}` : ''}</h3><p><span class="tag">${SLOT_NAME[slot]}</span>${o ? `<span class="grade" style="background:${G.css}">${G.name}</span>` : ''}${w.gold ? '<span class="grade" style="background:#e0a020">최강 황금</span>' : ''}</p><p>${w.desc}</p></div></div>
        ${meter('방어력', st.def, 40, '+' + Math.round(st.def))}${meter('체력', st.hp, 160, '+' + Math.round(st.hp))}
        <div class="row">${o ? `<button class="btn small" data-act="eq">${on ? '벗기' : '입기'}</button>${o.lv >= CFG.maxWeaponLv ? '<span>최고 강화!</span>' : `<button class="btn small" data-act="dup" ${canUpGearDup(id) ? '' : 'disabled'}>중복으로 강화 (${o.dup}/${dupCost(o.lv)})</button><button class="btn small" data-act="mat" ${canUpGearMat(id) ? '' : 'disabled'}>재료로 강화</button>`}` : ''}<button class="btn small" data-act="craft" ${canCraftGear(w) ? '' : 'disabled'}>${o ? '하나 더 만들기' : `${SLOT_NAME[slot]} 만들기`}</button></div>
        ${o && o.lv < CFG.maxWeaponLv ? `<div class="costs">강화: ${costHtml(gearMatCost(w, o.lv))}</div>` : ''}<div class="costs">만들기: ${costHtml(w.recipe)}</div><p class="msg">${msg}</p></div>
      <div class="wgrid">${list.map((x, i) => { const q = save.gear[x.id]; return `<button class="wcard${x.id === id ? ' on' : ''}${q ? '' : ' no'}${x.gold ? ' gold' : ''}" data-act="w" data-v="${x.id}" style="--g:${q ? GRADES[q.grade].css : '#b9a98a'}"><i class="no">${i + 1}</i><img src="${gearThumb(x.id)}" alt=""><b>${x.name}</b><small>${q ? `${GRADES[q.grade].name}${q.lv ? ` +${q.lv}` : ''}${save.wear[x.slot] === x.id ? ' · 입는 중' : ''}` : canCraftGear(x) ? '만들 수 있어요!' : SLOT_NAME[x.slot]}</small></button>`; }).join('')}</div>`;
    host.querySelector('.wgrid')!.scrollTop = top; msg = '';
  };
  bind(host, {
    w: v => { id = v; draw(); }, eq: () => { const s = gearById(id)!.slot; wear(s, save.wear[s] === id ? '' : id); sfx('pop'); changed(); draw(); },
    dup: () => { if (upgradeGear(id, 'dup')) { sfx('up'); msg = '강화 성공!'; changed(); } draw(); }, mat: () => { if (upgradeGear(id, 'mat')) { sfx('up'); msg = '강화 성공!'; changed(); } draw(); },
    craft: () => { const gd = gearById(id)!, g = gd.gold ? 4 : rollGrade(0.5), r = craftGear(id, g); if (r) { sfx('rare'); msg = `[${GRADES[g].name}] ${SLOT_NAME[gd.slot]}를 만들었어요!${r === 'dup' ? ' 강화 재료로 모았어요.' : ''}`; if (!save.wear[gd.slot] || r === 'new') { wear(gd.slot, id); msg += ' 바로 입었어요!'; } changed(); } draw(); },
  });
  draw();
}
const ownedN = (o: Record<string, unknown>, l: { id: string }[]) => l.filter(x => o[x.id]).length;
export function weaponDex(app: AppApi, gear: boolean) {
  const d = mount('dexw', `${head(gear ? `장비 도감 <small>${ownedN(save.gear, GEAR)}/${GEAR.length}</small>` : `무기 도감 <small>${ownedN(save.weapons, WEAPONS)}/${WEAPONS.length}</small>`)}<p class="hint">${gear ? '황금 용왕 갑옷' : '황금 티라노 대검'}은 보스가 주는 💰금화를 모아 만들어요 (금화 ${matCount('gold')}개)</p><div class="slot"></div>`, { back: () => app.go('menu') });
  const h = document.createElement('div'); h.className = 'wpanel'; d.querySelector('.slot')!.replaceChildren(h);
  if (gear) gearPanel(h, () => app.bagChanged()); else weaponPanel(h, () => app.bagChanged());
}

// ───────────────── 미션 · 출석 · 상점 ─────────────────
export function missionScreen(app: AppApi) {
  const draw = () => {
    const row = (k: 'daily' | 'weekly', m: import('../save/SaveManager').Mission) => `<div class="mis${m.got ? ' got' : ''}"><span>${M.missionText(m)}</span><i><b style="width:${m.n / m.goal * 100}%"></b></i><em>${m.n}/${m.goal}</em><button class="btn small" data-act="claim" data-v="${k}:${m.id}" ${M.ready(m) ? '' : 'disabled'}>${m.got ? '받음' : '받기'}</button></div>`;
    const all = save.daily.list.every(m => m.n >= m.goal);
    d.querySelector('.mbody')!.innerHTML = `<h3>오늘의 미션 <small>하나에 🥚카드 ${M.META.daily.cards}장 + 💰${M.META.daily.coins}</small></h3>${save.daily.list.map(m => row('daily', m)).join('')}
      <div class="mis all"><span>오늘 미션 모두 끝내기 → 🃏 만능 카드 ${M.META.daily.allWild}장</span><button class="btn small" data-act="all" ${all && !save.daily.all ? '' : 'disabled'}>${save.daily.all ? '받음' : '받기'}</button></div>
      <h3>이번 주 미션 <small>하나에 🥚${M.META.weekly.cards} + 🃏${M.META.weekly.wild} + 💰${M.META.weekly.coins}</small></h3>${save.weekly.list.map(m => row('weekly', m)).join('')}`;
    d.querySelector('.wal')!.innerHTML = wallet();
  };
  const d = mount('missions', `${head('미션')}<div class="panel mbody"></div>`, {
    back: () => app.go('menu'),
    claim: v => { const [k, id] = v.split(':'); const g = M.claim(save, k as 'daily' | 'weekly', id); if (g) { persist(); sfx('rare'); pop(`<b>미션 보상!</b><br>${giftHtml(g)}`); } draw(); },
    all: () => { const g = M.claimAll(save); if (g) { persist(); sfx('level'); pop(`<b>오늘 미션 완료!</b><br>${giftHtml(g)}`); } draw(); },
  });
  M.refresh(save); persist(); draw();
}
const giftName = (g: M.Gift) => g.cards ? `🥚 카드 ${g.cards}장` : g.wild ? `🃏 만능 ${g.wild}장` : `💰 ${g.coins}`;
export function attendScreen(app: AppApi) {
  const draw = () => {
    const can = M.canAttend(save), at = save.attend.count % 7;
    d.querySelector('.abody')!.innerHTML = `<p>매일 한 번! 7일마다 처음부터 다시 받아요. 3일 연속부터 카드 +1 (최대 +${M.META.streak.max})</p><div class="days">${M.META.attend.map((g, i) => `<div class="day${i < at || (!can && i === at - 1) ? ' got' : ''}${can && i === at ? ' today' : ''}"><b>${i + 1}일</b><span>${giftName(g)}</span></div>`).join('')}</div>
      <p>지금까지 ${save.attend.count}일 출석 · 연속 ${save.attend.streak}일</p><button class="btn big" data-act="go" ${can ? '' : 'disabled'}>${can ? '출석하기' : '내일 또 만나요!'}</button>`;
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
    d.querySelector('.sbox')!.innerHTML = `<div class="item"><span class="big">🃏</span><div><b>만능 카드</b><small>원하는 공룡의 공룡 알 카드 1장으로 바꿔 써요 · 오늘 ${wl}/${s.perDay}번 남음</small></div><button class="btn small" data-act="wild" ${wl > 0 && save.coins >= s.coins ? '' : 'disabled'}>💰 ${s.coins}</button></div>
      <div class="item"><span class="big">💠</span><div><b>공룡 비늘 ${s.scale.n}개</b><small>무기·장비 강화와 황금 장비 재료 · 오늘 ${sl}/${s.scale.perDay}번 남음</small></div><button class="btn small" data-act="scale" ${sl > 0 && save.coins >= s.scale.coins ? '' : 'disabled'}>💰 ${s.scale.coins}</button></div>
      <div class="item"><span class="big">📈</span><div><b>능력치 포인트</b><small>${M.upCap(save) ? `지금 지역에서 ${save.buys}/${M.upCap(save)}개 샀어요` : `${REGIONS[1].name}부터 살 수 있어요`}</small></div><button class="btn small" data-act="up" ${M.canBuyUp(save) ? '' : 'disabled'}>💰 ${M.upCost(save)}</button></div>
      <p class="hint">💰 코인은 사냥을 하면 받아요. 높은 지역일수록 더 많이 받아요.</p>`;
    d.querySelector('.wal')!.innerHTML = wallet();
  };
  const d = mount('shop', `${head('상점')}<div class="panel sbox"></div>`, {
    back: () => app.go('menu'),
    wild: () => { if (M.buyWild(save)) { persist(); sfx('pop'); } draw(); }, scale: () => { if (M.buyScale(save)) { persist(); sfx('pop'); } draw(); }, up: () => { if (M.buyUp(save)) { persist(); sfx('up'); } draw(); },
  });
  draw();
}

// ───────────────── 설정 · 일시정지 · 가방 ─────────────────
function settingsBody() {
  const s = save.set;
  return `<label>배경음악 <input type="range" min="0" max="1" step="0.05" value="${s.bgm}" data-s="bgm"></label><label>효과음 <input type="range" min="0" max="1" step="0.05" value="${s.sfx}" data-s="sfx"></label>
    <div class="opt"><span>화면 흔들림</span><button class="btn small" data-act="shake">${s.shake ? '켜짐' : '꺼짐'}</button></div><div class="opt"><span>그래픽</span><button class="btn small" data-act="quality">${s.quality === 'high' ? '좋음' : '가볍게'}</button></div>`;
}
function bindSettings(d: HTMLElement) { d.querySelectorAll<HTMLInputElement>('[data-s]').forEach(i => i.addEventListener('input', () => { save.set[i.dataset.s as 'bgm' | 'sfx'] = +i.value; applyVolume(); persist(); })); }
const setActs = (app: AppApi): Acts => ({
  shake: (_, e) => { save.set.shake = !save.set.shake; e.textContent = save.set.shake ? '켜짐' : '꺼짐'; persist(); },
  quality: (_, e) => { save.set.quality = save.set.quality === 'high' ? 'low' : 'high'; e.textContent = save.set.quality === 'high' ? '좋음' : '가볍게'; persist(); app.quality(); },
});
export function settingsScreen(app: AppApi) {
  let sure = false;
  const d = mount('settings', `${head('게임 설정')}<div class="panel">${settingsBody()}<h3>조작 방법</h3>${KEYS}<button class="btn small warn" data-act="reset">처음부터 다시 하기</button></div>`, {
    ...setActs(app), back: () => app.go('menu'),
    reset: (_, e) => { if (!sure) { sure = true; e.textContent = '정말요? 한 번 더 누르면 기록이 지워져요'; return; } resetSave(); e.textContent = '기록을 지웠어요'; sure = false; },
  });
  bindSettings(d);
}
const KEYS = `<ul class="keys"><li><kbd>왼쪽 원</kbd>이동 (끝까지 밀면 달리기)</li><li><kbd>🍖</kbd>일반 공격</li><li><kbd>💥</kbd>강한 공격</li><li><kbd>🌀</kbd>회전 공격</li><li><kbd>⭐</kbd>특수 능력</li><li><kbd>✋</kbd>아이템 줍기</li><li><kbd>키보드</kbd>WASD · J K · Space · Q · E</li></ul>`;
export function pauseScreen(app: AppApi) {
  const d = mount('overlay', `<div class="panel"><h2>잠깐 쉬어요</h2><button class="btn big" data-act="resume">계속하기</button>${settingsBody()}${KEYS}<button class="btn small" data-act="quit">메뉴로 나가기</button></div>`, { ...setActs(app), resume: () => app.resume(), quit: () => app.quit() });
  bindSettings(d);
}
const STATS: [StatId, string, string, string][] = [['hp', '❤️', '최대 체력', '+22'], ['atk', '⚔️', '공격력', '+7%'], ['def', '🛡️', '방어력', '+2'], ['spd', '👟', '이동 속도', '+3%'], ['crit', '🎯', '크리티컬', '+2.5%']];
function statsHtml() {
  return `<p>헌터 레벨 <b>${save.level}</b> · 다음 레벨까지 경험치 ${xpNeed(save.level) - save.xp}</p><p class="pts">남은 포인트 <b>${save.points}</b> <small>레벨이 오르면 1개씩 받아요</small></p>${STATS.map(([s, ic, n, v]) => `<div class="stat"><span>${ic} ${n}</span><em>${save.stats[s]}단계</em><button class="btn small" data-act="stat" data-v="${s}" ${save.points > 0 && !(s === 'spd' && save.stats.spd >= 12) ? '' : 'disabled'}>${v}</button></div>`).join('')}
    <div class="stat buy"><span>💰 코인으로 포인트 사기<br><small>${M.upCap(save) ? `${save.buys}/${M.upCap(save)}개 (지역이 열리면 한도가 늘어요)` : `${REGIONS[1].name}부터 살 수 있어요`}</small></span><em></em><button class="btn small" data-act="buy" ${M.canBuyUp(save) ? '' : 'disabled'}>💰${M.upCost(save)}</button></div>`;
}
const statActs = (again: () => void, changed: () => void): Acts => ({
  stat: v => { if (save.points <= 0) return; const s = v as StatId; if (s === 'spd' && save.stats.spd >= 12) return; save.points--; save.stats[s]++; persist(); sfx('up'); changed(); again(); },
  buy: () => { if (M.buyUp(save)) { persist(); sfx('up'); again(); } },
});
/** 능력치 찍기 (로비의 능력치 아이콘) */
export function statScreen(app: AppApi) {
  const draw = () => { d.querySelector('.stats')!.innerHTML = statsHtml(); d.querySelector('.wal')!.innerHTML = wallet(); };
  const d = mount('statscr', `${head('능력치')}<div class="panel"><div class="stats"></div></div>`, { back: () => app.go('menu'), ...statActs(() => draw(), () => app.bagChanged()) });
  draw();
}
export function bagScreen(app: AppApi, _diet: Diet, startTab: 'weapon' | 'helmet' | 'armor' | 'mats' | 'stats', close?: () => void) {
  const d = mount('overlay bag', `<div class="panel wide"><header class="top"><button class="btn small" data-act="resume">${close ? '← 돌아가기' : '← 사냥터로'}</button><h2>가방</h2><span></span></header><div class="tabs"><button data-act="tab" data-v="weapon">무기</button><button data-act="tab" data-v="helmet">장비</button><button data-act="tab" data-v="stats">능력치</button><button data-act="tab" data-v="mats">재료</button></div><div class="slot"></div></div>`, {
    resume: () => close ? close() : app.resume(), tab: v => tab(v), ...statActs(() => tab('stats'), () => app.bagChanged()),
  });
  const tab = (t: string) => {
    if (t === 'armor') t = 'helmet';
    d.querySelectorAll<HTMLElement>('.tabs button').forEach(x => x.classList.toggle('on', x.dataset.v === t)); const h = document.createElement('div'); d.querySelector('.slot')!.replaceChildren(h);
    if (t === 'weapon') { h.className = 'wpanel'; weaponPanel(h, () => app.bagChanged()); }
    else if (t === 'helmet') { h.className = 'wpanel'; gearPanel(h, () => app.bagChanged()); }
    else if (t === 'mats') { h.className = 'matgrid'; h.innerHTML = MAT_IDS.map(m => `<div class="${matCount(m) ? '' : 'no'}"><span>${MATS[m].icon}</span><b>${MATS[m].name}</b><em>${matCount(m)}</em></div>`).join(''); }
    else { h.className = 'stats'; h.innerHTML = statsHtml(); }
  };
  tab(startTab);
}

// ───────────────── 결과 ─────────────────
export function resultScreen(app: AppApi, r: HuntResult, rw: M.HuntReward | null, coop = false) {
  const rare = r.weapons.some(w => w.grade >= 2), mats = MAT_IDS.filter(k => r.mats[k]);
  const mm = `${Math.floor(r.time / 60)}분 ${Math.floor(r.time % 60)}초`;
  const extra = !rw ? '' : `<div class="rwd"><p><b>사냥 보상</b> ${giftHtml(rw.gift)}${rw.event ? ' <span class="ev">주말 카드 +1</span>' : ''}</p>
    ${rw.mapUp ? `<p class="up">맵 레벨 ${save.map.lv}!${rw.themeGift ? ` 새 테마가 열렸어요 → ${giftHtml(rw.themeGift)}` : ''}${M.bossReady(save) ? ' <b>??? 보스가 나타났어요!</b>' : ''}</p>` : ''}
    ${rw.bossGift ? `<p class="up"><b>지역 보스를 물리쳤어요!</b> ${giftHtml(rw.bossGift)} · 금화 +${rw.gold}${M.allClear(save) ? ' · 모든 지역 정복!' : ` · <b>${REGIONS[rw.region].name}</b>이 열렸어요!`}</p>` : ''}</div>`;
  const d = mount('result', `<div class="panel"><h1>사냥 성공!</h1><p class="who">${r.plan.bossName}${rare ? ' · 희귀 무기 획득!' : ''}</p>
    <div class="nums"><div><b data-n="${r.xp}">0</b>경험치</div><div><b data-n="${r.score}">0</b>점수${r.best ? ' 신기록!' : ''}</div><div><b data-n="${r.combo}">0</b>최대 콤보</div></div>${extra}
    <p class="small">${mm} 동안 ${r.kills + 1}마리 사냥${r.levels ? ` · 레벨 ${r.levels} 상승` : ''}</p>
    ${r.weapons.length || r.gear.length ? `<h3>얻은 무기·장비</h3><div class="rw">${r.weapons.map(w => `<div style="--g:${GRADES[w.grade].css}"><img src="${weaponThumb(w.id)}" alt=""><b>${weaponById(w.id).name}</b><em>${GRADES[w.grade].name}</em></div>`).join('')}${r.gear.map(w => `<div style="--g:${GRADES[w.grade].css}"><img src="${gearThumb(w.id)}" alt=""><b>${gearById(w.id)!.name}</b><em>${GRADES[w.grade].name}</em></div>`).join('')}</div>` : ''}
    ${mats.length ? `<h3>모은 재료</h3><p class="rm">${mats.map(k => `${MATS[k].icon}${r.mats[k]}`).join(' ')}</p>` : ''}
    <div class="row">${coop ? '<button class="btn big" data-act="lobby">대기실로</button><button class="btn" data-act="menu">방 나가기</button>' : `<button class="btn big" data-act="again">${M.bossReady(save) ? '??? 보스에게!' : '다음 사냥!'}</button><button class="btn" data-act="maps">지도</button><button class="btn" data-act="menu">로비</button>`}</div></div>${Array.from({ length: 30 }, (_, i) => `<i class="conf" style="left:${i * 3.3}%;--d:${(i * 0.37) % 2.4}s;--c:${['#ffc42e', '#f0562b', '#6cc04a', '#5fb2ff', '#ff8fc0'][i % 5]}"></i>`).join('')}`,
    { again: () => app.play(M.nextPlan(save)), maps: () => app.go('maps'), menu: () => app.go('menu'), lobby: () => app.lobby() });
  d.querySelectorAll<HTMLElement>('[data-n]').forEach(e => { const n = +e.dataset.n!, t0 = performance.now(); const f = () => { const u = Math.min(1, (performance.now() - t0) / 900); e.textContent = Math.round(n * u).toLocaleString('ko-KR'); if (u < 1 && e.isConnected) requestAnimationFrame(f); }; f(); });
}
