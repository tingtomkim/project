import { CFG, xpNeed } from '../config/gameConfig';
import { DIET_NAME, SPECIES, speciesById, type Diet, type Species } from '../characters/DinosaurData';
import { canCraft, canCraftGear, canUpDup, canUpGearDup, canUpGearMat, canUpMat, costHtml, craft, craftGear, dupCost, equip, gearMatCost, matCost, matCount, ownPower, playerStats, upgrade, upgradeGear, wear } from '../items/Inventory';
import { GEAR, SLOT_NAME, gearById, gearStat, type Slot } from '../gear/GearData';
import { MATS, MAT_IDS } from '../items/Item';
import { MAPS } from '../maps/GameMap';
import { persist, resetSave, save, type MapId, type StatId } from '../save/SaveManager';
import { GRADES, WEAPONS, weaponById } from '../weapons/WeaponData';
import { rollGrade } from '../items/DropSystem';
import { applyVolume, sfx } from '../audio/AudioManager';
import { dinoThumb, gearThumb, weaponThumb } from './Thumbs';
import type { HuntResult } from '../scenes/GameScene';

export interface AppApi {
  go(s: 'menu' | 'select' | 'maps' | 'dexDino' | 'dexWeapon' | 'settings' | 'friends'): void;
  coopPlay(map: MapId, seed: number): void; coopLost(text: string): void; lobby(): void;
  play(map: MapId, seed?: number): void; preview(id: string): void; demo(): void; quality(): void;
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
const MAX_STARS = Math.max(...MAPS.map(m => m.stars));
const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(Math.max(0, MAX_STARS - n));
const head = (t: string, back = 'back') => `<header class="top"><button class="btn small" data-act="${back}">← 뒤로</button><h2>${t}</h2><span class="lv">헌터 Lv.${save.level}</span></header>`;

export function menuScreen(app: AppApi) {
  mount('menu', `<div class="title"><h1><span>DINOSAUR</span><span>HUNTER</span><span>WORLD</span></h1><p>공룡 헌터 월드</p></div>
    <nav><button class="btn big" data-act="select">게임 시작</button><button class="btn friends" data-act="friends">👫 친구와 함께하기</button><button class="btn" data-act="dexDino">공룡 도감</button><button class="btn" data-act="dexWeapon">무기 도감</button><button class="btn" data-act="settings">게임 설정</button></nav>
    <p class="rec">헌터 레벨 ${save.level}${save.best ? ` · 최고 점수 ${save.best.toLocaleString('ko-KR')}점` : ''}</p>`,
    { select: () => app.go('select'), friends: () => app.go('friends'), dexDino: () => app.go('dexDino'), dexWeapon: () => app.go('dexWeapon'), settings: () => app.go('settings') });
  app.preview(save.dino);
}
const meter = (n: string, v: number, max: number, t: string | number) => `<div class="meter"><span>${n}</span><i><b style="width:${Math.min(100, v / max * 100)}%"></b></i><em>${t}</em></div>`;
function dinoDetail(s: Species, dex: boolean) {
  const b = playerStats(s.id);
  return `<div class="dd-h"><h3>${s.name}</h3><span class="tag ${s.diet}">${DIET_NAME[s.diet]}</span></div>
    ${meter('체력', s.hp, 220, b.hp)}${meter('공격력', s.atk, 19, Math.round(b.atk))}${meter('방어력', s.def, 18, Math.round(b.def))}${meter('이동 속도', s.spd, 7.6, b.spd.toFixed(1))}${meter('공격 속도', s.aspd, 1.5, s.aspd.toFixed(2))}
    <p class="sp"><b>⭐ ${s.special.name}</b> ${s.special.desc}</p>
    ${dex ? `<p class="sp">사냥한 수 <b>${save.hunted[s.id] ?? 0}</b>마리${save.bosses[s.id] ? ` · 보스 ${save.bosses[s.id]}번 승리` : ''}<br>만나는 곳: ${MAPS.filter(m => m.species.includes(s.id)).map(m => m.name).join(', ') || '플레이어 전용'}</p>` : ''}
    <div class="row"><button class="btn small" data-act="demo">기술 보기</button>${dex ? '' : '<button class="btn small" data-act="gear">🪖 장비 바꾸기</button><button class="btn big" data-act="ok">이 공룡으로!</button>'}</div>`;
}
/** 공룡 선택 / 공룡 도감 */
export function dinoScreen(app: AppApi, dex: boolean) {
  let id = save.dino, f: Diet | 'all' = 'all';
  const card = (s: Species) => `<button class="card ${s.diet}${s.id === id ? ' on' : ''}" data-act="pick" data-v="${s.id}"><img src="${dinoThumb(s.id)}" alt=""><b>${s.name}</b><small><span class="tag ${s.diet}">${DIET_NAME[s.diet]}</span>${dex ? `사냥 ${save.hunted[s.id] ?? 0}` : `공격 ${s.atk} 방어 ${s.def} 속도 ${s.spd.toFixed(1)}`}</small><small class="spn">⭐ ${s.special.name}</small></button>`;
  const grid = () => SPECIES.filter(s => f === 'all' || s.diet === f).map(card).join('');
  const d = mount('select', `${head(dex ? '공룡 도감' : '공룡을 골라요')}<div class="sbody"><div class="pane"><div class="tabs">${([['all', '모두'], ['carn', '육식'], ['herb', '초식']] as const).map(([v, n]) => `<button data-act="filter" data-v="${v}" class="${v === f ? 'on' : ''}">${n}</button>`).join('')}</div><div class="cards">${grid()}</div></div><aside class="detail">${dinoDetail(speciesById(id), dex)}</aside></div>`, {
    back: () => app.go('menu'), demo: () => app.demo(), ok: () => app.go('maps'), gear: () => bagScreen(app, speciesById(save.dino).diet, 'helmet', () => app.go('select')),
    filter: (v, e) => { f = v as Diet | 'all'; d.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x === e)); d.querySelector('.cards')!.innerHTML = grid(); },
    pick: (v, e) => { id = v; if (!dex) { save.dino = v; persist(); } d.querySelectorAll('.card').forEach(x => x.classList.toggle('on', x === e)); d.querySelector('.detail')!.innerHTML = dinoDetail(speciesById(v), dex); app.preview(v); },
  });
  app.preview(id); if (getComputedStyle(d.querySelector('.sbody')!).display === 'contents') d.querySelector('.card.on')?.scrollIntoView({ block: 'nearest' });
}
export function mapScreen(app: AppApi) {
  mount('maps', `${head('어디로 사냥을 갈까요?')}<div class="mapcards">${MAPS.map(m => `<button class="mapcard m-${m.id}" data-act="play" data-v="${m.id}"><span class="pic"><img src="${dinoThumb(m.boss)}" alt=""></span><span class="txt"><b>${m.name}</b><em>${stars(m.stars)} 난이도</em><span>${m.desc}</span><small>보스: ${m.bossName}</small><small>${save.clears[m.id] ? `${save.clears[m.id]}번 성공 · 몬스터 레벨 ${m.lv + save.clears[m.id]}` : `몬스터 레벨 ${m.lv}`}</small></span></button>`).join('')}</div>`,
    { back: () => app.go('select'), play: v => app.play(v as MapId) });
}
/** 무기 목록 + 상세 (도감과 가방이 함께 사용) */
function weaponPanel(host: HTMLElement, diet: Diet | 'all', changed: () => void) {
  const list = WEAPONS.filter(w => diet === 'all' || w.diet === diet); let id = diet === 'all' ? list[0].id : save.equip[diet], msg = '';
  const draw = () => {
    const w = weaponById(id), o = save.weapons[id], G = GRADES[o?.grade ?? 0], on = save.equip[w.diet] === id, top = host.querySelector('.wgrid')?.scrollTop ?? 0;
    host.innerHTML = `<div class="wgrid">${list.map(x => { const q = save.weapons[x.id]; return `<button class="wcard${x.id === id ? ' on' : ''}${q ? '' : ' no'}${x.gold ? ' gold' : ''}" data-act="w" data-v="${x.id}" style="--g:${q ? GRADES[q.grade].css : '#b9a98a'}"><img src="${weaponThumb(x.id)}" alt=""><b>${x.name}</b><small>${q ? `${GRADES[q.grade].name}${q.lv ? ` +${q.lv}` : ''}${save.equip[x.diet] === x.id ? ' · 장착' : ''}` : canCraft(x) ? '만들 수 있어요!' : '아직 없어요'}</small></button>`; }).join('')}</div>
      <div class="wdetail"><img src="${weaponThumb(id)}" alt=""><h3>${w.name}${o?.lv ? ` +${o.lv}` : ''}</h3><p><span class="tag ${w.diet}">${DIET_NAME[w.diet]} 전용</span>${o ? `<span class="grade" style="background:${G.css}">${G.name}</span>` : ''}</p><p>${w.desc}</p>
        ${meter('공격력', ownPower(w), 60, ownPower(w))}${meter('공격 속도', w.speed, 1.5, w.speed.toFixed(2))}${meter('넉백', w.kb, 1.7, w.kb.toFixed(1))}${meter('사거리', w.reach, 1.5, w.reach.toFixed(2))}
        ${o ? `<button class="btn" data-act="eq" ${on ? 'disabled' : ''}>${on ? '장착 중' : '장착하기'}</button>${o.lv >= CFG.maxWeaponLv ? '<p>최고 단계까지 강화했어요!</p>' : `<button class="btn small" data-act="dup" ${canUpDup(id) ? '' : 'disabled'}>중복 무기로 강화 (${o.dup}/${dupCost(o.lv)})</button><button class="btn small" data-act="mat" ${canUpMat(id) ? '' : 'disabled'}>재료로 강화</button><div class="costs">${costHtml(matCost(w, o.lv))}</div>`}` : ''}
        <button class="btn small" data-act="craft" ${canCraft(w) ? '' : 'disabled'}>${o ? '하나 더 만들기' : '무기 만들기'}</button><div class="costs">${costHtml(w.recipe)}</div><p class="msg">${msg}</p></div>`;
    host.querySelector('.wgrid')!.scrollTop = top; msg = '';
  };
  bind(host, {
    w: v => { id = v; draw(); }, eq: () => { equip(id); changed(); draw(); },
    dup: () => { if (upgrade(id, 'dup')) { sfx('up'); msg = '강화 성공!'; changed(); } draw(); }, mat: () => { if (upgrade(id, 'mat')) { sfx('up'); msg = '강화 성공!'; changed(); } draw(); },
    craft: () => { const g = rollGrade(0.5), r = craft(id, g); if (r) { sfx('rare'); msg = `[${GRADES[g].name}] 무기를 만들었어요!${r === 'dup' ? ' 강화 재료로 모았어요.' : ''}`; changed(); } draw(); },
  });
  draw();
}
/** 투구·갑옷 목록 + 상세 (도감과 가방이 함께 사용) */
function gearPanel(host: HTMLElement, slot: Slot, changed: () => void, dex = false) {
  const list = GEAR.filter(g => g.slot === slot); let id = save.wear[slot] || list[0].id, msg = '';
  const draw = () => {
    const w = gearById(id)!, o = save.gear[id], G = GRADES[o?.grade ?? 0], on = save.wear[slot] === id, top = host.querySelector('.wgrid')?.scrollTop ?? 0, st = gearStat(w, o ?? { grade: 0, lv: 0 });
    host.innerHTML = `<div class="wgrid">${list.map(x => { const q = save.gear[x.id]; return `<button class="wcard${x.id === id ? ' on' : ''}${q ? '' : ' no'}${x.gold ? ' gold' : ''}" data-act="w" data-v="${x.id}" style="--g:${q ? GRADES[q.grade].css : '#b9a98a'}"><img src="${gearThumb(x.id)}" alt=""><b>${x.name}</b><small>${q ? `${GRADES[q.grade].name}${q.lv ? ` +${q.lv}` : ''}${save.wear[slot] === x.id ? ' · 입는 중' : ''}` : canCraftGear(x) ? '만들 수 있어요!' : '아직 없어요'}</small></button>`; }).join('')}</div>
      <div class="wdetail"><img src="${gearThumb(id)}" alt=""><h3>${w.name}${o?.lv ? ` +${o.lv}` : ''}</h3><p><span class="tag">${SLOT_NAME[slot]}</span>${o ? `<span class="grade" style="background:${G.css}">${G.name}</span>` : ''}${w.gold ? '<span class="grade" style="background:#e0a020">최강 황금</span>' : ''}</p><p>${w.desc}</p>
        ${meter('방어력', st.def, 40, '+' + Math.round(st.def))}${meter('체력', st.hp, 160, '+' + Math.round(st.hp))}
        ${o && !dex ? `<button class="btn" data-act="eq">${on ? '벗기' : '입기'}</button>${o.lv >= CFG.maxWeaponLv ? '<p>최고 단계까지 강화했어요!</p>' : `<button class="btn small" data-act="dup" ${canUpGearDup(id) ? '' : 'disabled'}>중복 장비로 강화 (${o.dup}/${dupCost(o.lv)})</button><button class="btn small" data-act="mat" ${canUpGearMat(id) ? '' : 'disabled'}>재료로 강화</button><div class="costs">${costHtml(gearMatCost(w, o.lv))}</div>`}` : ''}
        ${dex ? '' : `<button class="btn small" data-act="craft" ${canCraftGear(w) ? '' : 'disabled'}>${o ? '하나 더 만들기' : `${SLOT_NAME[slot]} 만들기`}</button>`}<div class="costs">${costHtml(w.recipe)}</div><p class="msg">${msg}</p></div>`;
    host.querySelector('.wgrid')!.scrollTop = top; msg = '';
  };
  bind(host, {
    w: v => { id = v; draw(); }, eq: () => { wear(slot, save.wear[slot] === id ? '' : id); sfx('pop'); changed(); draw(); },
    dup: () => { if (upgradeGear(id, 'dup')) { sfx('up'); msg = '강화 성공!'; changed(); } draw(); }, mat: () => { if (upgradeGear(id, 'mat')) { sfx('up'); msg = '강화 성공!'; changed(); } draw(); },
    craft: () => { const gd = gearById(id)!.gold ? 4 : rollGrade(0.5), r = craftGear(id, gd); if (r) { sfx('rare'); msg = `[${GRADES[gd].name}] ${SLOT_NAME[slot]}를 만들었어요!${r === 'dup' ? ' 강화 재료로 모았어요.' : ''}`; if (!save.wear[slot] || r === 'new') { wear(slot, id); msg += ' 바로 입었어요!'; } changed(); } draw(); },
  });
  draw();
}
export function weaponDex(app: AppApi) {
  const d = mount('dexw', `${head('무기·장비 도감')}<div class="tabs">${([['all', '모두'], ['carn', '육식'], ['herb', '초식'], ['helmet', '투구'], ['armor', '갑옷']] as const).map(([v, n]) => `<button data-act="f" data-v="${v}" class="${v === 'all' ? 'on' : ''}">${n}</button>`).join('')}</div><div class="slot"></div>`, {
    back: () => app.go('menu'), f: (v, e) => { d.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x === e)); open(v as Diet | 'all' | Slot); },
  });
  const open = (f: Diet | 'all' | Slot) => { const h = document.createElement('div'); h.className = 'wpanel'; d.querySelector('.slot')!.replaceChildren(h); if (f === 'helmet' || f === 'armor') gearPanel(h, f, () => { }, true); else weaponPanel(h, f, () => { }); };
  open('all');
}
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
const KEYS = `<ul class="keys"><li><kbd>W A S D</kbd>이동</li><li><kbd>Shift</kbd>달리기</li><li><kbd>마우스 왼쪽</kbd>일반 공격</li><li><kbd>마우스 오른쪽</kbd>강한 공격</li><li><kbd>Space</kbd>회전 공격</li><li><kbd>Q</kbd>특수 능력</li><li><kbd>E</kbd>아이템 줍기</li><li><kbd>I</kbd>가방</li><li><kbd>Esc</kbd>일시정지</li></ul>`;
export function pauseScreen(app: AppApi) {
  const d = mount('overlay', `<div class="panel"><h2>잠깐 쉬어요</h2><button class="btn big" data-act="resume">계속하기</button>${settingsBody()}${KEYS}<button class="btn small" data-act="quit">메뉴로 나가기</button></div>`, { ...setActs(app), resume: () => app.resume(), quit: () => app.quit() });
  bindSettings(d);
}
const STATS: [StatId, string, string, string][] = [['hp', '❤️', '최대 체력', '+22'], ['atk', '⚔️', '공격력', '+7%'], ['def', '🛡️', '방어력', '+2'], ['spd', '👟', '이동 속도', '+3%'], ['crit', '🎯', '크리티컬 확률', '+2.5%']];
export function bagScreen(app: AppApi, diet: Diet, startTab: 'weapon' | 'helmet' | 'armor' | 'mats' | 'stats', close?: () => void) {
  const d = mount('overlay bag', `<div class="panel wide"><header class="top"><button class="btn small" data-act="resume">${close ? '← 돌아가기' : '← 사냥터로'}</button><h2>가방</h2><span></span></header><div class="tabs"><button data-act="tab" data-v="weapon">무기</button><button data-act="tab" data-v="helmet">투구</button><button data-act="tab" data-v="armor">갑옷</button><button data-act="tab" data-v="stats">능력치</button><button data-act="tab" data-v="mats">재료</button></div><div class="slot"></div></div>`, {
    resume: () => close ? close() : app.resume(), tab: v => tab(v),
    stat: v => { if (save.points <= 0) return; const s = v as StatId; if (s === 'spd' && save.stats.spd >= 12) return; save.points--; save.stats[s]++; persist(); sfx('up'); app.bagChanged(); tab('stats'); },
  });
  const tab = (t: string) => {
    d.querySelectorAll<HTMLElement>('.tabs button').forEach(x => x.classList.toggle('on', x.dataset.v === t)); const h = document.createElement('div'); d.querySelector('.slot')!.replaceChildren(h);
    if (t === 'weapon') { h.className = 'wpanel'; weaponPanel(h, diet, () => app.bagChanged()); }
    else if (t === 'helmet' || t === 'armor') { h.className = 'wpanel'; gearPanel(h, t, () => app.bagChanged()); }
    else if (t === 'mats') { h.className = 'matgrid'; h.innerHTML = MAT_IDS.map(m => `<div class="${matCount(m) ? '' : 'no'}"><span>${MATS[m].icon}</span><b>${MATS[m].name}</b><em>${matCount(m)}</em></div>`).join(''); }
    else { h.className = 'stats'; h.innerHTML = `<p>헌터 레벨 <b>${save.level}</b> · 다음 레벨까지 경험치 ${xpNeed(save.level) - save.xp}</p><p class="pts">남은 포인트 <b>${save.points}</b></p>${STATS.map(([s, ic, n, v]) => `<div class="stat"><span>${ic} ${n}</span><em>${save.stats[s]}단계</em><button class="btn small" data-act="stat" data-v="${s}" ${save.points > 0 && !(s === 'spd' && save.stats.spd >= 12) ? '' : 'disabled'}>${v}</button></div>`).join('')}`; }
  };
  tab(startTab);
}
export function resultScreen(app: AppApi, r: HuntResult, coop = false) {
  const m = MAPS.find(x => x.id === r.map)!, rare = r.weapons.some(w => w.grade >= 2), mats = MAT_IDS.filter(k => r.mats[k]);
  const mm = `${Math.floor(r.time / 60)}분 ${Math.floor(r.time % 60)}초`;
  const d = mount('result', `<div class="panel"><h1>사냥 성공!</h1><p class="who">${m.bossName}${rare ? ' · 희귀 무기 획득!' : ''}</p>
    <div class="nums"><div><b data-n="${r.xp}">0</b>경험치</div><div><b data-n="${r.score}">0</b>점수${r.best ? ' 신기록!' : ''}</div><div><b data-n="${r.combo}">0</b>최대 콤보</div></div>
    <p>${mm} 동안 ${Object.entries(r.hunted).map(([k, n]) => `${speciesById(k).name} ${n}`).join(', ')} 사냥${r.levels ? ` · 레벨 ${r.levels} 상승` : ''}</p>
    <h3>얻은 무기</h3><div class="rw">${r.weapons.map(w => `<div style="--g:${GRADES[w.grade].css}"><img src="${weaponThumb(w.id)}" alt=""><b>${weaponById(w.id).name}</b><em>${GRADES[w.grade].name}</em></div>`).join('') || '<p>없어요</p>'}</div>${r.gear.length ? `<h3>얻은 장비</h3><div class="rw">${r.gear.map(w => `<div style="--g:${GRADES[w.grade].css}"><img src="${gearThumb(w.id)}" alt=""><b>${gearById(w.id)!.name}</b><em>${GRADES[w.grade].name}</em></div>`).join('')}</div>` : ''}
    ${mats.length ? `<h3>모은 재료</h3><p class="rm">${mats.map(k => `${MATS[k].icon} ${MATS[k].name} ${r.mats[k]}`).join('　')}</p>` : ''}
    <div class="row">${coop ? '<button class="btn big" data-act="lobby">대기실로</button><button class="btn" data-act="menu">방 나가기</button>' : '<button class="btn big" data-act="again">한 번 더!</button><button class="btn" data-act="maps">다른 사냥터</button><button class="btn" data-act="menu">메뉴</button>'}</div></div>${Array.from({ length: 36 }, (_, i) => `<i class="conf" style="left:${i * 2.8}%;--d:${(i * 0.37) % 2.4}s;--c:${['#ffc42e', '#f0562b', '#6cc04a', '#5fb2ff', '#ff8fc0'][i % 5]}"></i>`).join('')}`,
    { again: () => app.play(r.map), maps: () => app.go('maps'), menu: () => app.go('menu'), lobby: () => app.lobby() });
  d.querySelectorAll<HTMLElement>('[data-n]').forEach(e => { const n = +e.dataset.n!, t0 = performance.now(); const f = () => { const u = Math.min(1, (performance.now() - t0) / 900); e.textContent = Math.round(n * u).toLocaleString('ko-KR'); if (u < 1 && e.isConnected) requestAnimationFrame(f); }; f(); });
}
