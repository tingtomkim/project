import * as THREE from 'three';
import { GRADES, WEAPONS, weaponById, weaponPower, type SourceKind } from '../weapons/WeaponData';
import { haloTex, makeWeapon } from '../weapons/WeaponModel';
import { MATS, type MatId } from './Item';
import { addGear, addMat, addWeapon, equip, equipped, gearScore, wear, worn } from './Inventory';
import { GEAR, SLOT_NAME, gearById } from '../gear/GearData';
import { makeGear } from '../gear/GearModel';
import { pick, rand, randInt } from '../core/util';
import type { Diet } from '../characters/DinosaurData';
import type { GameScene } from '../scenes/GameScene';
import { sfx } from '../audio/AudioManager';
import { save } from "../save/SaveManager";

/** 등급 추첨. luck 이 높을수록 희귀 등급이 잘 나온다 */
export function rollGrade(luck = 0, min = 0) {
  const w = [55, 25 + luck * 4, 13 + luck * 6, 5.5 + luck * 5, 1.5 + luck * 3];
  let r = Math.random() * w.reduce((a, b) => a + b);
  for (let i = 0; i < 5; i++) if ((r -= w[i]) < 0) return Math.max(i, min);
  return min;
}
/** 육식/초식에 맞는 무기 중 해당 사물과 어울리는 것을 우선 추첨 */
export function rollWeapon(_diet?: Diet, src?: SourceKind) {
  const all = WEAPONS.filter(w => !w.gold), p = src ? all.filter(w => w.from.includes(src)) : all;
  return pick(p.length ? p : all).id;
}
/** 황금이 아닌 투구·갑옷 중 하나 */
export const rollGear = () => pick(GEAR.filter(g => !g.gold)).id;
type MatRoll = [mat: MatId, min: number, max: number, chance: number];
export const DROPS: Record<SourceKind, { mats: MatRoll[]; weapon: number }> = {
  rock: { mats: [['stone', 1, 2, 1], ['bone', 1, 1, 0.4]], weapon: 0.08 }, tree: { mats: [['branch', 1, 3, 1], ['leaf', 1, 1, 0.4]], weapon: 0.08 },
  fruitTree: { mats: [['fruit', 1, 2, 1], ['branch', 1, 1, 0.5]], weapon: 0.12 }, grass: { mats: [['leaf', 1, 2, 1]], weapon: 0.06 },
  flower: { mats: [['petal', 1, 2, 1]], weapon: 0.07 }, pumpkin: { mats: [['pumpkin', 1, 2, 1]], weapon: 0.1 }, carrot: { mats: [['carrot', 1, 2, 1]], weapon: 0.1 },
  mushroom: { mats: [['mushroom', 1, 2, 1]], weapon: 0.1 }, cactus: { mats: [['cactus', 1, 2, 1]], weapon: 0.1 }, fossil: { mats: [['bone', 2, 3, 1], ['stone', 1, 1, 0.5]], weapon: 0.16 },
  corn: { mats: [['corn', 1, 2, 1]], weapon: 0.1 }, burntTree: { mats: [['branch', 1, 2, 1]], weapon: 0.1 }, fishPool: { mats: [['fish', 1, 2, 1]], weapon: 0.12 },
  bench: { mats: [['branch', 1, 2, 1], ['metal', 1, 1, 0.4]], weapon: 0.08 }, hydrant: { mats: [['metal', 1, 2, 1], ['fish', 1, 1, 0.4]], weapon: 0.1 },
  vending: { mats: [['fruit', 1, 2, 1], ['corn', 1, 2, 0.7], ['metal', 1, 1, 0.6], ['gold', 1, 1, 0.08]], weapon: 0.14 }, car: { mats: [['metal', 2, 3, 1], ['hide', 1, 1, 0.3]], weapon: 0.14 },
  lamp: { mats: [['metal', 1, 2, 1]], weapon: 0.08 }, trash: { mats: [['fruit', 1, 1, 0.6], ['metal', 1, 1, 0.6], ['bone', 1, 1, 0.4]], weapon: 0.1 },
  crate: { mats: [['metal', 2, 3, 1], ['gold', 1, 2, 0.7], ['scale', 1, 2, 0.6]], weapon: 0.6 },
  bigTree: { mats: [['branch', 2, 4, 1], ['leaf', 1, 2, 0.8], ['fruit', 1, 1, 0.25]], weapon: 0.12 },
  chest: { mats: [['gold', 2, 3, 1], ['sk1', 2, 4, 1], ['sk2', 1, 2, 0.6], ['sk3', 1, 1, 0.2], ['bone', 1, 2, 0.6], ['scale', 1, 2, 0.8]], weapon: 0.5 },
  person: { mats: [['fruit', 1, 2, 1], ['corn', 1, 1, 0.5], ['gold', 1, 1, 0.05]], weapon: 0.1 }, dog: { mats: [['bone', 1, 2, 1], ['wool', 1, 1, 0.5]], weapon: 0.12 },
  cat: { mats: [['fish', 1, 2, 1], ['wool', 1, 1, 0.5]], weapon: 0.12 }, chick: { mats: [['corn', 1, 2, 1], ['petal', 1, 1, 0.5]], weapon: 0.1 },
  goat: { mats: [['wool', 1, 2, 1], ['meat', 1, 1, 0.5]], weapon: 0.12 }, cow: { mats: [['hide', 1, 1, 1], ['meat', 1, 3, 1]], weapon: 0.14 }, rabbit: { mats: [['wool', 1, 1, 1], ['carrot', 1, 1, 0.6]], weapon: 0.1 },
  boar: { mats: [['meat', 1, 2, 1], ['hide', 1, 1, 0.5]], weapon: 0.12 }, camel: { mats: [['hide', 1, 2, 1], ['meat', 1, 1, 0.6]], weapon: 0.12 }, bird: { mats: [['meat', 1, 1, 1], ['fish', 1, 1, 0.6]], weapon: 0.12 },
};
const mats = new Map<string, THREE.SpriteMaterial>();
function iconMat(icon: string) {
  let m = mats.get(icon);
  if (!m) {
    const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d')!;
    x.fillStyle = 'rgba(255,244,214,.95)'; x.beginPath(); x.arc(48, 48, 44, 0, 7); x.fill(); x.lineWidth = 5; x.strokeStyle = '#2b1d14'; x.stroke();
    x.font = '50px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#2b1d14'; x.fillText(icon, 48, 53);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; mats.set(icon, m = new THREE.SpriteMaterial({ map: t }));
  }
  return m;
}
const beamGeo = new THREE.CylinderGeometry(0.35, 0.5, 6, 12, 1, true);
interface Drop { o: THREE.Object3D; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; mat?: MatId; weapon?: string; gear?: string; grade: number; heart?: boolean; taken: boolean }

export class DropSystem {
  list: Drop[] = [];
  constructor(private g: GameScene) { }
  private spawn(o: THREE.Object3D, x: number, z: number, e: Partial<Drop>) {
    const a = rand(0, 6.28), s = rand(1.5, 3.5);
    this.g.scene.add(o); this.list.push({ o, x, y: 1, z, vx: Math.sin(a) * s, vy: rand(5, 7.5), vz: Math.cos(a) * s, t: 0, grade: 0, taken: false, ...e });
  }
  mat(m: MatId, x: number, z: number) { const s = new THREE.Sprite(iconMat(MATS[m].icon)); s.scale.setScalar(0.8); this.spawn(s, x, z, { mat: m }); }
  heart(x: number, z: number) { const s = new THREE.Sprite(iconMat('❤️')); s.scale.setScalar(0.85); this.spawn(s, x, z, { heart: true }); }
  weapon(id: string, grade: number, x: number, z: number) {
    const o = new THREE.Group(), w = makeWeapon(id, grade), color = GRADES[grade].color;
    w.scale.multiplyScalar(0.7); w.rotation.z = 0.5; o.add(w);
    const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = 2.5; o.add(beam);
    const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color, depthWrite: false })); h.scale.setScalar(2.2); h.position.y = 0.6; o.add(h);
    this.spawn(o, x, z, { weapon: id, grade });
  }
  gear(id: string, grade: number, x: number, z: number) {
    const o = new THREE.Group(), m = makeGear(id, grade)!, color = GRADES[grade].color;
    m.scale.multiplyScalar(1.1); m.position.y = 0.2; o.add(m);
    const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = 2.5; o.add(beam);
    this.spawn(o, x, z, { gear: id, grade });
  }
  /** 사물/동물에서 떨어지는 아이템 */
  fromSource(src: SourceKind, x: number, z: number) {
    const d = DROPS[src];
    for (const [m, a, b, p] of d.mats) if (Math.random() < p) for (let i = randInt(a, b); i > 0; i--) this.mat(m, x, z);
    // 완성된 무기·장비는 떨어지지 않는다. 대신 가끔 비늘
    if (Math.random() < d.weapon) this.mat('scale', x, z);
  }
  update(dt: number) {
    const p = this.g.player;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const d = this.list[i]; d.t += dt;
      if (d.y > 0.5 || d.vy > 0) {
        d.vy -= 18 * dt; d.y += d.vy * dt; d.x += d.vx * dt; d.z += d.vz * dt;
        if (d.y < 0.5) { d.y = 0.5; d.vy = d.vy < -3 ? d.vy * -0.4 : 0; d.vx *= 0.5; d.vz *= 0.5; }
      }
      const dx = p.pos.x - d.x, dz = p.pos.z - d.z, dist = Math.hypot(dx, dz);
      // 가까이 가면 자동으로 빨려 들어온다 (줍기 버튼 없음)
      if (d.t > 0.5 && p.hp > 0 && dist < 4 + p.radius) d.taken = true;
      if (d.taken) {
        const k = Math.min(1, dt * (8 + d.t)); d.x += dx * k; d.z += dz * k; d.y += (1 - d.y) * k;
        if (dist < 1) { this.take(d); this.remove(i); continue; }
      }
      const big = d.weapon || d.gear;
      if (d.t > 60 && !big) { this.remove(i); continue; }
      d.o.position.set(d.x, this.g.map.hAt(d.x, d.z) + d.y + (big ? 0 : Math.sin(d.t * 3) * 0.12), d.z); if (big) d.o.rotation.y = d.t * 1.5;
    }
    while (this.list.length > 70) { const i = this.list.findIndex(d => !d.weapon && !d.gear); this.remove(i < 0 ? 0 : i); }
  }
  private take(d: Drop) {
    const g = this.g, p = g.player.pos;
    if (d.mat) { addMat(d.mat); g.gain(d.mat); sfx('pickup'); g.fx.text(p.x, 2.4, p.z, `${MATS[d.mat].icon}+1`, '#fff4d6', 20); }
    else if (d.heart) { g.player.heal(0.15); sfx('pickup'); }
    else if (d.weapon) {
      const def = weaponById(d.weapon), cur = equipped(def.diet), curP = weaponPower(cur.def, cur.own), r = addWeapon(d.weapon, d.grade), G = GRADES[d.grade];
      sfx('rare'); g.fx.burst(p.x, 1.5, p.z, [G.color, 0xffd23a], 18, 'star', 6);
      g.weaponsGot.push({ id: d.weapon, grade: d.grade });
      let msg = r === 'dup' ? '강화 재료로 모았어요' : r === 'grade' ? '등급이 올랐어요!' : '새 무기를 얻었어요!';
      if (r !== 'dup' && def.id !== cur.def.id && weaponPower(def, save.weapons[def.id]) > curP) { equip(def.id); msg += ' 바로 장착!'; }
      g.player.refreshWeapon(); g.hud.refresh();
      g.hud.toast(`<b style="color:${G.css}">[${G.name}] ${def.name}</b><br>${msg}`, d.weapon);
    } else if (d.gear) {
      const def = gearById(d.gear)!, cur = worn(def.slot), r = addGear(d.gear, d.grade), G = GRADES[d.grade];
      sfx('rare'); g.fx.burst(p.x, 1.5, p.z, [G.color, 0xffd23a], 18, 'star', 6); g.gearGot.push({ id: d.gear, grade: d.grade });
      let msg = r === 'dup' ? '강화 재료로 모았어요' : r === 'grade' ? '등급이 올랐어요!' : `새 ${SLOT_NAME[def.slot]}를 얻었어요!`;
      if (r !== 'dup' && (!cur || (cur.def.id !== def.id && gearScore(def) > gearScore(cur.def)))) { wear(def.slot, def.id); msg += ' 바로 입었어요!'; }
      g.player.refreshStats(); g.player.refreshWeapon(); g.hud.refresh();
      g.hud.toast(`<b style="color:${G.css}">[${G.name}] ${def.name}</b><br>${msg}`, '', '', d.gear);
    }
  }
  private remove(i: number) {
    const d = this.list[i]; d.o.removeFromParent();
    if (d.weapon || d.gear) for (const c of d.o.children.slice(1)) ((c as THREE.Mesh).material as THREE.Material).dispose();
    this.list.splice(i, 1);
  }
}
