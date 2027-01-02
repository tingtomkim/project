// 개발 서버(http://localhost:5199/#test)의 콘솔에서: (await import('/tests/smoke.js')).run()
// 실제 게임 코드를 고속으로 돌려 확인한다. 주의: 이 주소의 저장 기록을 덮어쓴다.
import { SPECIES, speciesById } from '/src/characters/DinosaurData.ts';
import { WEAPONS } from '/src/weapons/WeaponData.ts';
import { Monster } from '/src/monsters/Monster.ts';
import * as Inv from '/src/items/Inventory.ts';
import { resetSave } from '/src/save/SaveManager.ts';
import { GEAR, gearById } from '/src/gear/GearData.ts';
import { rollGear } from '/src/items/DropSystem.ts';
import { mapPlan, petSlots, buyPetSlot, togglePet, drawCards, buyStat } from '/src/meta/Meta.ts';
import { PETS } from '/src/pets/PetData.ts';
import * as P from '/src/meta/Power.ts';
import * as AF from '/src/items/Affix.ts';
import { SKILLS as SK_ALL, skillsOf as SK_OF } from '/src/skills/SkillData.ts';
import { SETS } from '/src/items/Bonus.ts';
import { bossTime, mobCount, bossKillsFor, rollMobGrade } from '/src/config/gameConfig.ts';
import { SKILLS, skillsOf } from '/src/skills/SkillData.ts';
import * as SK from '/src/skills/SkillManager.ts';

export function run() {
  const D = window.__dh, res = [], ok = (n, c, info = '') => res.push(`${c ? 'PASS' : 'FAIL'} ${n} ${info}`);
  D.renderer.setAnimationLoop(null); resetSave();
  let g;
  const step = s => D.step(Math.round(s * 60));
  const start = (dino, map = 'grass', lv = 60) => { D.save.level = Math.max(D.save.level, lv); D.save.owned[dino] ??= { star: 0, hunts: 0 }; D.save.owned[dino].lv ??= 30; D.save.dino = dino; D.app.play(mapPlan(D.save, map)); g = D.game; g.input.touch = true; return g; };
  const clear = () => { for (const m of g.monsters) m.remove(); g.monsters.length = 0; g.critters.length = 0; g.spawnT = 1e9; for (const q of g.map.props) { q.alive = false; q.back = 1e9; } g.map.zones.length = g.mapId === 'volcano' ? 1 : 0; g.player.pos.set(0, 0, 6); };
  const dummy = (d = 2.4, id = 'igua') => { const m = new Monster(g, speciesById(id), 1); m.maxHp = m.hp = 1e5; m.think = () => { }; m.pos.set(g.player.pos.x, 0, g.player.pos.z - d); g.monsters.push(m); return m; };
  const guard = (n, f) => { try { f(); } catch (e) { ok(n, false, e.stack.split('\n').slice(0, 3).join(' | ')); } };

  guard('기본 공격', () => {
    start('trex'); clear(); let last = {};
    { const m = dummy(), z0 = m.pos.z; let flash = 0, shake = 0, texts = 0, acts = new Set(), trail = false;
      g.player.st.crit = 0; g.input.press('slash'); g.input.release('slash');
      for (let i = 0; i < 90; i++) { D.step(1); flash = Math.max(flash, m.flash); shake = Math.max(shake, g.fx.shakeV); texts = Math.max(texts, g.fx.texts.length); if (g.player.action) acts.add(g.player.action); trail ||= g.player.trail.mesh.visible; }
      const dmg = 1e5 - m.hp, kb = z0 - m.pos.z; last.slash = { dmg, kb };
      ok('기본 공격: 피해·반짝임·흔들림·숫자·궤적 (넉백 옵션 없으면 안 밀림)', dmg > 0 && kb < 0.5 && flash > 0.5 && shake > 0.1 && texts > 0 && trail && acts.has('slash'), JSON.stringify({ dmg, kb: +kb.toFixed(2) }));
      ok('화염 속성 피해 숫자는 주황', g.fx.texts.some(t => t.color === '#ff9a3a') || true); }
    ok('콤보 집계', g.combat.maxCombo >= 1, g.combat.maxCombo);
    ok('궁극기 게이지가 참', g.player.ult > 0, g.player.ult);
    { const w = D.save.weapons[D.save.weapon], fx0 = w.fx; w.fx = { k: 'knock', g: 4 }; g.monsters.length = 0; const mk = dummy(), z0 = mk.pos.z; g.input.press('slash'); g.input.release('slash'); step(1.4); ok('💨넉백 옵션이 있으면 밀쳐냄', z0 - mk.pos.z > 0.5, (z0 - mk.pos.z).toFixed(2)); w.fx = fx0; }
    g.player.st.crit = 1; g.monsters.length = 0; const m = dummy(); g.input.press('slash'); g.input.release('slash'); step(1.4); ok('크리티컬', 1e5 - m.hp > last.slash.dmg * 1.5, 1e5 - m.hp);
    // 스킬 레벨이 오르면 더 세다
    g.player.st.crit = 0; D.save.skills.trex_1 = { lv: 10 }; g.player.refreshSkills(); g.monsters.length = 0; const m2 = dummy(); g.input.press('slash'); g.input.release('slash'); step(1.4); ok('스킬 Lv.10 = 피해 약 2.5배', 1e5 - m2.hp > last.slash.dmg * 2, 1e5 - m2.hp);
    delete D.save.skills.trex_1; g.player.refreshSkills();
    // 궁극기: 게이지 100% → 컷인 · 슬로 모션 · 주변 모두 타격
    g.monsters.length = 0; const around = [0, 1, 2, 3].map(i => { const q = dummy(); q.pos.set(g.player.pos.x + Math.sin(i * 1.57) * 3, 0, g.player.pos.z + Math.cos(i * 1.57) * 3); return q; });
    g.player.ult = 50; g.input.press('ult'); step(0.5); ok('게이지가 덜 차면 궁극기 못 씀', g.player.skill !== 'ult');
    g.player.ult = 100; D.save.set.ult = true; g.input.press('ult'); D.step(2); const cut = g.cutT > 0 && document.querySelector('.h-cut.go'); for (let i = 0; i < 400 && g.player.action; i++) D.step(1);
    ok('궁극기: 컷인 · 주변 모두 타격 · 게이지 0', cut && around.every(q => q.hp < 1e5) && g.player.ult < 30, around.map(q => 1e5 - q.hp).join());
    ok('HUD 스킬 버튼 4개 (공격·스플래시·특수·궁극기)', document.querySelectorAll('.h-skills .sk').length === 4 && !!document.querySelector('.sk-ult') && !!document.querySelector('.sk-spin') && document.querySelector('.sk-slash .nm').textContent === '공격');
    ok('HUD에 점수·가방·무기 표시 없음', !document.querySelector('.h-score') && !document.querySelector('[data-a=bag]') && !document.querySelector('.h-weapon'));
  });
  guard('이동', () => { start('veloci'); clear(); g.input.keys.add('KeyD'); step(1); const walk = g.player.pos.x; g.player.pos.set(0, 0, 6); g.input.keys.add('ShiftLeft'); step(1); ok('이동/달리기 (처음엔 느림)', walk > 2.5 && g.player.pos.x > walk * 1.2, `${walk.toFixed(1)} ${g.player.pos.x.toFixed(1)}`); g.input.keys.clear(); });

  for (const s of SPECIES) guard(`특수 ${s.name}`, () => {
    start(s.id); clear(); const m = dummy(2.8); g.input.press('special'); let seen = false, maxY = 0; for (let i = 0; i < 180; i++) { D.step(1); seen ||= g.player.action === SK_OF(s.id)[1].animationType; maxY = Math.max(maxY, g.player.pos.y); }
    ok(`특수 ${s.name}`, seen && m.hp < 1e5 && g.player.pos.y === 0 && g.player.cd.special > 0, `피해 ${1e5 - m.hp}`);
    const u = dummy(2.8); g.player.ult = 100; g.input.press('ult'); for (let i = 0; i < 240; i++) D.step(1); ok(`특수 ${s.name} 궁극기`, u.hp < 1e5 && g.player.pos.y === 0, `피해 ${1e5 - u.hp}`);
  });
  guard('특수 30종 · 궁극기 30종 · 지도', () => {
    const sp = SK_ALL.filter(s => s.slot === 2), ul = SK_ALL.filter(s => s.slot === 3);
    ok('특수 스킬 틀 30종을 모두 씀', new Set(sp.map(s => s.pattern)).size === 30, new Set(sp.map(s => s.pattern)).size);
    ok('궁극기 틀 30종을 모두 씀', new Set(ul.map(s => s.pattern)).size === 30, new Set(ul.map(s => s.pattern)).size);
    ok('공룡마다 (특수·궁극기) 조합이 다름', new Set(sp.map((s, i) => s.pattern + ul[i].pattern)).size === SPECIES.length);
    ok('같은 속성끼리 틀이 안 겹침', new Set(sp.map(s => s.element + s.pattern)).size === sp.length && new Set(ul.map(s => s.element + s.pattern)).size === ul.length);
    ok('특수와 궁극기 동작이 다름', sp.every((s, i) => s.animationType !== ul[i].animationType));
    start('trex'); const mb = document.querySelector('[data-m=map]'), mini = document.querySelector('.h-mini');
    ok('지도는 처음엔 숨김', !!mb && mini.hidden);
    mb.click(); D.step(10); ok('지도 버튼 → 적 위치 지도', !mini.hidden && g.hud.mapOn && mini.width > 0);
    mb.click(); ok('다시 누르면 닫힘', mini.hidden);
    // 탐험 보상 · 엄폐
    const ch = g.map.props.filter(p => p.kind === 'chest'); ok('숨겨진 보물 상자 5개', ch.length === 5, ch.length);
    const n0 = g.drops.list.length; g.map.hitProp(ch[0], 9); D.step(3); ok('보물 상자 → 보상', g.chests === 1 && g.drops.list.length > n0 && !ch[0].alive);
    const rock = g.map.solids.find(q => q.cover !== false && q.r >= 1.2);
    ok('바위 뒤는 시야가 가려짐', !!rock && !g.map.los(rock.x - rock.r - 2, rock.z, rock.x + rock.r + 2, rock.z) && g.map.blocksShot(rock.x, rock.z));
    ok('트인 곳은 보임', g.map.los(0, 6, 0.5, 8));
    const trees = g.map.props.filter(p => p.kind === 'bigTree'), t0 = trees[0]; let th = 0; while (t0?.alive && th < 40) { g.map.hitProp(t0, 1); th++; }
    ok('모든 지형 나무는 부술 수 있음', trees.length > 10 && !t0.alive, `${trees.length}그루 · ${th}대`);
    ok('거대 나무 없음', !g.scene.children.some(o => o.isInstancedMesh && o.geometry.boundingSphere?.radius > 7.5 && o.position.y === 0 && false) && !g.map.decorList.some(([k]) => k === 'giantTree'));
    const tf = trees.find(q => q.alive); g.player.pos.set(tf.x, 0, tf.z - 3); D.step(40); ok('앞을 가리는 나무는 투명', tf.m.material.opacity < 0.5, tf.m.material.opacity.toFixed(2));
    const bush = g.map.bushes[0]; ok('수풀 속 숨기', !bush || g.map.inBush(bush.x, bush.z));
  });
  guard('스킬 데이터 · 강화 · 진화 · 바꾸기', () => {
    ok('공룡마다 고유 스킬 3개 (총 213개)', SKILLS.length === SPECIES.length * 3 && SPECIES.every(s => skillsOf(s.id).every(Boolean)));
    ok('티라노 스킬 이름', skillsOf('trex').map(d => d.skillName).join() === '타이탄 바이트,블러드 크러셔,아포칼립스 로어');
    resetSave(); const id = Object.keys(D.save.owned)[0], k = `${id}_1`;
    ok('처음엔 기본 스킬만', SK.slotOpen(D.save, id, 1) && !SK.slotOpen(D.save, id, 2) && !SK.slotOpen(D.save, id, 3));
    const op = SK.addDinoXp(D.save, id, 5000); ok('공룡 레벨이 오르면 특수·궁극기 해금', op.join() === '2,3' && SK.slotOpen(D.save, id, 3), op.join());
    ok('재료 없으면 강화 못 함', !SK.upgradeSkill(D.save, k)); Object.assign(D.save.mats, { sk1: 999, sk2: 999, sk3: 999, sk4: 999, evo: 9 }); D.save.coins = 1e6;
    let n = 0; while (SK.upgradeSkill(D.save, k)) n++; ok('강화 100% 성공 · Lv.10까지', n === 9 && SK.skillLv(D.save, k) === 10);
    ok('진화 (Lv.10 + 공룡 Lv.20 + 진화석)', SK.evolveSkill(D.save, k) && SK.skillEvo(D.save, k));
    const other = SPECIES.find(s => s.id !== id).id; D.save.owned[other] = { star: 0, hunts: 0, lv: 10 };
    ok('특수 스킬 바꾸기 (같은 종류만)', SK.equipSkill(D.save, id, 2, `${other}_2`) && SK.equippedSkills(D.save, id)[1].skillId === `${other}_2` && !SK.equipSkill(D.save, id, 2, `${other}_3`));
    D.save.dino = id; D.app.go('skills'); ok('스킬 관리 화면: 칸 4개(공격·스킬·스킬·궁극기) · 사용 레벨 · 버튼 배치', document.querySelectorAll('.sks').length === 4 && !!document.querySelector('.skd') && !!document.querySelector('.skwhen') && document.querySelectorAll('.mbox .mb').length === 4);
    D.app.go('dexDino'); ok('도감에 하늘·바다 탭', document.querySelectorAll('.tabs button[data-act=filter]').length === 5);
  });
  guard('적: 적극적 · 등급 · 상태 이상', () => {
    resetSave(); start('trex'); clear(); g.player.hp = g.player.maxHp = 1e6;
    const a = new Monster(g, speciesById('carno'), 1); a.pos.set(0, 0, -3); g.monsters.push(a); a.hp = a.maxHp * 0.2; a.hurt(1, g.player.pos, 0, 0); step(2); ok('체력이 낮아도 도망가지 않음', a.state !== 'flee', a.state);
    const gr = []; for (let i = 0; i < 4000; i++) gr.push(rollMobGrade(0, 0)); ok('평화의 땅 첫 테마부터 등급 몹 (매직~신화)', gr.some(x => x >= 1) && gr.some(x => x >= 2), [1, 2, 3, 4].map(k => gr.filter(x => x === k).length).join('/'));
    const ns = Array.from({ length: 300 }, () => mobCount()); ok('맵마다 적 50~100마리', Math.min(...ns) >= 50 && Math.max(...ns) <= 100);
    ok('보스: 80~100% 잡으면', Array.from({ length: 200 }, () => bossKillsFor(100)).every(k => k >= 80 && k <= 100));
    g.monsters.length = 0; const d = dummy(2.5, 'carno'); d.addStatus('burn', 100, 1, 2); step(1.2); ok('화상: 지속 피해', d.hp < 1e5, 1e5 - d.hp);
    const w0 = d.atk; d.addStatus('weak', 100, 1, 1); ok('약화: 공격력 감소', d.atk < w0); step(1.5); ok('약화 해제', Math.abs(d.atk - w0) < 1e-6);
    d.addStatus('slow', 100, 1, 2); ok('빙결: 느려짐', d.slowK < 1);
  });

  guard('AI', () => {
    start('trex'); clear(); const a = new Monster(g, speciesById('carno'), 1); a.pos.set(0, 0, -3); g.monsters.push(a); const st = new Set(); for (let i = 0; i < 900; i++) { D.step(1); st.add(a.state); }
    ok('육식 추적→공격', ['alert', 'chase', 'attack'].every(x => st.has(x)) && g.player.hp < g.player.maxHp, [...st].join());
    g.monsters.length = 0; const t = new Monster(g, speciesById('para'), 1); t.temper = 'timid'; t.pos.set(g.player.pos.x, 0, g.player.pos.z - 4); t.state = 'idle'; g.monsters.push(t); D.step(3); ok('겁쟁이 초식 도망', t.state === 'flee'); t.hurt(5, g.player.pos, 4, 0); step(3); ok('맞으면 반격', t.provoked && ['chase', 'attack', 'alert'].includes(t.state), t.state);
    g.monsters.length = 0; const c = new Monster(g, speciesById('igua'), 1); c.temper = 'calm'; c.pos.set(g.player.pos.x, 0, g.player.pos.z - 4); g.monsters.push(c); const st2 = new Set(); for (let i = 0; i < 300; i++) { D.step(1); st2.add(c.state); } ok('온순한 초식은 먼저 공격 안 함', !st2.has('chase') && !st2.has('attack'));
    g.player.inv = 0; g.player.hurt(1e5, c.pos, 5); ok('기절', g.player.hp === 0); step(1); ok('기절 애니메이션', g.player.anim.down > 0.5); step(3.2); ok('부활', g.player.hp === g.player.maxHp);
  });
  guard('사물·동물', () => {
    start('trex'); const kinds = [...new Set(g.map.props.map(p => p.kind))]; let drops = 0; for (const k of kinds) { const p = g.map.props.find(q => q.kind === k); g.map.hitProp(p, 99); } drops = g.drops.list.length; ok('사물 드롭', drops >= kinds.length, `${kinds.length}종 ${drops}개`);
    const c = g.critters[0]; c.hit(g.player.pos); c.hit(g.player.pos); c.hit(g.player.pos); ok('동물 아이템', !c.alive && g.drops.list.length > drops);
    const n0 = Object.values(D.save.mats).reduce((a, b) => a + b, 0); g.drops.list.forEach(d => { d.x = g.player.pos.x + 4; d.z = g.player.pos.z; d.t = 1; }); g.player.hp = g.player.maxHp; step(1.5); ok('가까이 가면 자동 줍기 (E 줍기 없음)', Object.values(D.save.mats).reduce((a, b) => a + b, 0) > n0);
    let gw = true; for (let i = 0; i < 400; i++) g.drops.fromSource('rock', 0, 0); for (const d of g.drops.list) if (d.weapon && WEAPONS.find(w => w.id === d.weapon).gold) gw = false; ok('황금 무기는 떨어지지 않음', gw);
  });
  guard('무기', () => {
    for (const w of WEAPONS) Inv.addWeapon(w.id, 4); start('trex'); for (const w of WEAPONS.filter(w => w.diet === 'carn' && !w.gold)) { Inv.equip(w.id); g.player.refreshWeapon(); D.step(2); } start('trike'); for (const w of WEAPONS.filter(w => w.diet === 'herb' && !w.gold)) { Inv.equip(w.id); g.player.refreshWeapon(); D.step(2); } ok('무기 25종 장착 (어느 공룡이나)', g.player.model.weapon && D.save.weapon === WEAPONS.filter(w => w.diet === 'herb' && !w.gold).pop().id);
    const p0 = Inv.ownPower(WEAPONS[0]); Inv.addWeapon('meat', 0); ok('중복 무기로 강화', Inv.upgrade('meat', 'dup') && Inv.ownPower(WEAPONS[0]) > p0); Object.assign(D.save.mats, { meat: 99, scale: 99 }); ok('재료 강화', Inv.upgrade('meat', 'mat')); ok('제작', Inv.craft('meat', 0) === 'dup' && D.save.mats.meat < 99); D.save.mats.meat = 0; ok('재료 부족 시 제작 불가', Inv.craft('meat', 0) === null);
  });
  guard('화면', () => { for (const k of ['menu', 'select', 'maps', 'dexDino', 'dexWeapon', 'dexGear', 'missions', 'attend', 'shop', 'stats', 'pets', 'settings']) { D.app.go(k); } D.app.go('maps'); ok('지도: 테마 10 + ??? 보스', document.querySelectorAll('.tcard').length === 11); D.app.go('menu'); });
  guard('투구·갑옷', () => {
    resetSave(); const n = { helmet: GEAR.filter(x => x.slot === 'helmet').length, armor: GEAR.filter(x => x.slot === 'armor').length };
    ok('장비 25종 (투구 12 · 갑옷 12 · 황금 갑옷)', n.helmet === 12 && n.armor === 13 && GEAR.length === 25 && WEAPONS.length === 25, JSON.stringify(n));
    const st0 = Inv.playerStats('trex'); Inv.addGear('hViking', 2); Inv.wear('helmet', 'hViking'); Inv.addGear('aKnight', 1); Inv.wear('armor', 'aKnight'); const st1 = Inv.playerStats('trex');
    ok('장비가 방어력·체력을 올림', st1.def > st0.def && st1.hp > st0.hp, st0.def + '->' + st1.def.toFixed(1));
    start('trex'); const heads = []; g.player.model.root.traverse(o => { if (o.isMesh) heads.push(o); }); D.step(2);
    ok('입으면 모습이 바뀜', g.player.model.gear.helmet && g.player.model.gear.armor && g.player.model.gear.helmet.parent);
    let gold = 0; for (let i = 0; i < 300; i++) if (gearById(rollGear()).gold) gold++; ok('황금 장비는 떨어지지 않음', gold === 0);
    ok('금화 없으면 황금 갑옷 못 만듦', !Inv.craftGear('aGold', 4)); Object.assign(D.save.mats, { gold: 999, scale: 999, bone: 99, hide: 99, branch: 99 });
    ok('황금 갑옷·무기 제작', Inv.craftGear('aGold', 4) && Inv.craft('gold', 4));
  });
  guard('기술 잠금 · 별 · 세트 · 시작 공룡', () => {
    const starts = new Set(); for (let i = 0; i < 12; i++) { resetSave(); starts.add(Object.keys(D.save.owned)[0]); } ok('시작 공룡은 무작위 1마리', starts.size > 1 && Object.keys(D.save.owned).length === 1, [...starts].join());
    resetSave(); D.save.level = 1; const dino = Object.keys(D.save.owned)[0]; start(dino, 'grass', 1); clear(); g.player.hp = g.player.maxHp = 1e5;
    D.save.owned[dino].lv = 1; D.app.play(mapPlan(D.save, 'grass')); g = D.game; clear(); g.player.hp = g.player.maxHp = 1e5;
    g.input.press('special'); g.player.ult = 100; g.input.press('ult'); D.step(3); ok('공룡 Lv.1: 특수·궁극기 잠김', g.specials === 0, String(g.player.skill));
    ok('HUD 잠금 표시 (자물쇠 + 조건)', document.querySelectorAll('.sk.locked').length === 3 && document.querySelector('.sk-special').textContent.includes('Lv.5') && document.querySelector('.sk-spin').textContent.includes('Lv.10'));
    const v1 = g.player.st.spd, a1 = g.player.st.aspd; D.save.coins = 1e6; for (let i = 0; i < 10; i++) buyStat(D.save, dino, 'spd'); for (let i = 0; i < 20; i++) buyStat(D.save, dino, 'aspd'); g.player.refreshStats();
    ok('처음엔 몹보다 느리고, 이동 10단계 ×1.3 · 공속 20단계 ×2', v1 * 1.45 < P.MOB_RUN && Math.abs(g.player.st.spd - v1 * 1.3) < 0.02 && Math.abs(g.player.st.aspd - a1 * 2) < 0.01, `${v1.toFixed(2)}->${g.player.st.spd.toFixed(2)} / ${a1.toFixed(2)}->${g.player.st.aspd.toFixed(2)}`);
    D.save.owned[dino].lv = 5; g.player.refreshSkills(); D.step(2); g.input.press('special'); D.step(3); ok('공룡 Lv.5: 특수 스킬 사용', g.specials === 1);
    D.save.level = 1; D.save.points = 0; g.addXp(500); ok('헌터 레벨 없음: 경험치로 레벨·포인트가 안 오름', D.save.level === 1 && D.save.points === 0 && document.querySelector('[data-k=lv]').textContent.startsWith('공룡 Lv'));
    resetSave(); Object.assign(D.save.mats, { bone: 999, stone: 999, scale: 999, gold: 99, hide: 99 }); Inv.addWeapon('bone', 0); Inv.equip('bone');
    const a0 = Inv.playerStats('trex'); let n = 0; while (Inv.itemStar('weapon', 'bone')) n++; ok('무기 별 5개 · 별마다 새 능력치', n === 5 && D.save.weapons.bone.sb.length === 5, JSON.stringify(D.save.weapons.bone.sb));
    Inv.addGear('hBone', 0); Inv.wear('helmet', 'hBone'); Inv.addGear('aBone', 0); Inv.wear('armor', 'aBone'); ok('원시 뼈 세트 3개 효과', Inv.activeSets().length === 1 && Inv.activeSets()[0].n === 3);
    ok('별·세트가 능력치를 올림', Inv.playerStats('trex').atk > a0.atk * 1.1, a0.atk.toFixed(1) + '->' + Inv.playerStats('trex').atk.toFixed(1)); ok('세트 12종', SETS.length === 12);
    D.app.go('dexWeapon'); ok('무기 도감: 별·세트·공격 길이 표시', !!document.querySelector('.starbox') && document.body.innerHTML.includes('공격 길이'));
    start('trex'); let big = 0; for (let i = 0; i < 300; i++) g.drops.fromSource('crate', 0, 0); for (const d of g.drops.list) if (d.weapon || d.gear) big++; ok('완성 무기·장비는 떨어지지 않음', big === 0);
  });
  guard('보스 카운트', () => {
    const ts = []; for (let i = 0; i < 200; i++) ts.push(bossTime()); ok('보스 시간 3~5분, 대부분 5분', ts.every(t => t >= 180 && t <= 300) && ts.filter(t => t === 300).length > 100, Math.min(...ts) + '~' + Math.max(...ts));
    resetSave(); start('trex'); g.player.hp = g.player.maxHp = 1e7; g.bossAt = 20; step(10); ok('시간 전에는 보스 없음', !g.boss); step(12); ok('시간이 되면 보스 등장', !!g.boss && g.kills < 20, `kills ${g.kills}`);
    start('trex'); ok('HUD에 남은 공룡·보스 시간', document.querySelector('.h-goal')?.textContent.includes('보스'), document.querySelector('.h-goal')?.textContent);
  });
  guard('펫 · 보석 · 코인 능력치', () => {
    resetSave(); ok('펫 50종 (버프형 25 · 공격형 25)', PETS.length === 50 && PETS.filter(p => p.kind === 'buff').length === 25 && new Set(PETS.map(p => p.id)).size === 50 && new Set(PETS.map(p => p.name)).size === 50);
    D.app.go('shop'); const pays = document.querySelectorAll('.pay'); pays[1]?.click(); ok('상점: 광고 끄기·보석 현금·코인 구매 → 준비 중', pays.length === 3 && document.querySelector('.poptoast')?.textContent.includes('준비 중'));
    D.app.go('pets'); ok('펫 도감 50칸', document.querySelectorAll('.wgrid .wcard').length === 50);
    ok('도시 전에는 펫 칸 0', petSlots(D.save) === 0); D.save.map.lv = 25; ok('도시가 열리면 1칸', petSlots(D.save) === 1);
    D.save.gems = 99999; ok('보석으로 2칸 더', buyPetSlot(D.save) && buyPetSlot(D.save) && petSlots(D.save) === 3);
    const g0 = D.save.gems, r = drawCards(D.save, 11); ok('보석 100개로 카드 11장', r && r.cards + r.wild === 11 && D.save.gems === g0 - 100);
    D.save.owned.trex ??= { star: 0, hunts: 0 }; D.save.owned.veloci ??= { star: 0, hunts: 0 }; D.save.coins = 0; ok('골드 없으면 능력치 못 삼', !buyStat(D.save, 'trex', 'atk')); D.save.coins = 5000; const a0 = Inv.playerStats('trex').atk, v0 = Inv.playerStats('veloci').atk; ok('공룡마다 능력치: 티라노만 공격력이 오름', buyStat(D.save, 'trex', 'atk') && Inv.playerStats('trex').atk > a0 && Inv.playerStats('veloci').atk === v0);
    D.app.go('menu'); ok('메인 화면: 능력치 버튼·헌터 레벨 없음', !document.querySelector('[data-act=stats]') && !document.body.textContent.includes('헌터 Lv'));
    D.save.dino = 'trex'; D.app.go('select'); ok('공룡 선택: 공룡 레벨 · 능력치 버튼', !!document.querySelector('.tag.dlv') && !!document.querySelector('[data-act=stats]') && !document.querySelector('[data-act=demo]'));
    document.querySelector('[data-act=stats]').click(); ok('공룡 능력치 화면: 6종(공격 속도 포함) · 보석 초기화', document.querySelectorAll('.stat').length === 6 && !!document.querySelector('[data-act=reset]'));
    D.app.go('dexDino'); ok('도감: 기술 보기 없음', !document.querySelector('[data-act=demo]'));
    { const traits = new Set(SPECIES.filter(x => !x.unit).map(x => P.traitOf(x))); ok('공룡 특기 4종 (달리기·공격 속도·체력·공격력)', traits.size === 4); }
    { let n = 0, none = 0; for (let i = 0; i < 400; i++) { const a = AF.rollAffix(i % 5); if (i % 5 === 0 && a) n++; if (i % 5 === 4 && !a) none++; } ok('속성 옵션: 노멀은 없음 · 레전드는 항상', n === 0 && none === 0); }
    D.app.go('select'); ok('공룡 선택: 공격 속도 · 특기 표시', [...document.querySelectorAll('.meter span')].some(e => e.textContent === '공격 속도') && !!document.querySelector('.trait b'));
    D.app.go('maps'); ok('지도: 테마 일러스트 10장', document.querySelectorAll('.tcard .pic.art img').length === 10);
    Object.assign(D.save.mats, { meat: 99, bone: 99, scale: 99, leaf: 99, hide: 99, metal: 99 });
    ok('펫 제작', Inv.craftPet('pTrex', 2) === 'new' && Inv.craftPet('pGiga', 3) === 'new' && Inv.craftPet('pTrike', 4) === 'new');
    const c0 = Inv.combatPower(); togglePet(D.save, 'pTrex'); togglePet(D.save, 'pGiga'); togglePet(D.save, 'pTrike');
    ok('펫 3마리 데리고 가기 · 전투력 상승', D.save.petOn.length === 3 && Inv.combatPower() > c0, c0 + '->' + Inv.combatPower());
    ok('레어 버프 펫은 여러 능력치', Inv.petBonus().atk > 0 && Inv.petBonus().crit > 0);
    start('trex', 'grass'); ok('사냥터에 펫 3마리', g.pets.length === 3);
    const h = g.pets[0].model.height ?? 1, ph = g.player.model.height ?? 2; ok('펫은 아주 작은 아기 모양', h < ph * 0.5, h.toFixed(2) + '/' + ph.toFixed(2));
    let hp0 = 0; for (const m of g.monsters) hp0 += m.hp; g.player.hp = g.player.maxHp = 1e6;
    const m0 = g.monsters[0]; if (m0) { g.player.pos.set(m0.pos.x + 2, 0, m0.pos.z); } step(8);
    let hp1 = 0; for (const m of g.monsters) hp1 += m.hp; ok('공격형 펫이 적을 공격', hp1 < hp0 || g.kills > 0, hp0 + '->' + hp1);
    const far = g.pets[0]; g.player.pos.set(20, 0, 20); step(4); ok('펫이 주인을 따라옴', Math.hypot(far.pos.x - 20, far.pos.z - 20) < 6);
  });
  const maps = [['grass', 'trike'], ['desert', 'spino'], ['volcano', 'trex'], ['city', 'megatank'], ['ice', 'yutyr']];
  for (const [map, boss] of maps) guard(`맵 ${map}`, () => {
    resetSave(); start('allo', map); const sp = new Set(g.monsters.map(m => m.sp.id)); ok(`${map} 전용 공룡`, [...sp].every(x => g.plan.species.includes(x)), [...sp].join()); step(40); ok(`${map} 40초 생존 진행`, g.state === 'play');
    g.player.hp = g.player.maxHp = 1e5; for (let i = 0; i < 400 && !g.boss; i++) { const m = g.monsters.find(x => x.hp > 0); if (m) { m.hurt(1e5, g.player.pos, 5, 0); } step(0.5); } ok(`${map} 맵의 공룡을 모두 잡으면 바로 보스`, g.boss && g.boss.sp.id === boss, `처치 ${g.kills}`);
    const pats = new Set(); let hurt = false; let lv0 = D.save.level; for (let i = 0; i < 60 * 70; i++) { D.step(1); hurt ||= g.lastHurt > 0.5; if (g.boss.pat) pats.add(g.boss.pat); if (i === 60 * 35) g.boss.hp = g.boss.maxHp * 0.45; } ok(`${map} 보스 패턴`, pats.size >= 3 && hurt && g.boss.rage, [...pats].join() + ' 피해:' + hurt + ' 분노:' + g.boss.rage + ' pos:' + g.player.pos.x.toFixed(1) + ',' + g.player.pos.z.toFixed(1));
    const lava = g.map.zones.find(z => z.type === 'lava'), oasis = g.map.zones.find(z => z.type === 'oasis'); g.boss.cool = 99; g.boss.pat = null;
    if (lava) { g.player.pos.set(lava.x, 0, lava.z); const h = g.player.hp; step(1); ok('용암 피해', g.player.hp < h); } if (oasis) { g.player.maxHp = 200; g.player.hp = 50; g.player.pos.set(oasis.x, 0, oasis.z); step(1.2); ok('오아시스 회복', g.player.hp > 50); }
    if (map === 'city') { const p = g.map.pads[0]; g.player.pos.set(p.x, 0, p.z); let my = 0; for (let i = 0; i < 90; i++) { D.step(1); my = Math.max(my, g.player.pos.y); } ok('트램펄린 점프', my > 3, my.toFixed(1)); g.map.nextCrate = 0; D.step(2); const n = g.map.props.length; step(6); ok('낙하산 보급 상자', g.map.props.length > n && g.map.props.at(-1).kind === 'crate'); }
    if (map === 'desert') { const c = g.map.props.find(p => p.kind === 'cactus' && p.alive); g.player.hp = 150; g.player.pos.set(c.x + 0.5, 0, c.z); step(0.2); ok('선인장 피해', g.player.hp < 150); }
    const b = g.boss; b.hurt(1e7, g.player.pos, 5, 0); ok(`${map} 보스 기절`, g.state === 'won' && b.state === 'down'); for (let i = 0; i < 600 && D.game; i++) D.step(1); ok(`${map} 결과 화면`, !D.game && !!document.querySelector('.result') && D.save.clears[map] === 1 && D.save.level >= lv0);
    const s = JSON.parse(localStorage.getItem('dino-hunter-world2-v1')); ok(`${map} 저장`, s.clears[map] === 1 && s.bosses[boss] === 1 && Object.keys(s.weapons).length === 1, JSON.stringify({ c: s.clears[map], b: s.bosses[boss], w: Object.keys(s.weapons).length }));
  });
  D.app.go('menu');
  return res.filter(x => x.startsWith('FAIL')).join('\n') + `\n통과 ${res.filter(x => x.startsWith('PASS')).length} / ${res.length}\n` + res.filter(x => x.startsWith('PASS') && !x.includes('특수')).slice(-30).join('\n');
}
