// 생물 공장. 게임은 이 파일의 Creature만 사용하므로, 나중에 GLB 모델로 바꿀 때는
// registerModel(종 id, (단계) => 모델) 만 호출하면 됩니다. (docs/캐릭터_모델_교체.md)
import * as THREE from 'three';
import { Geo } from './Geo.js';
import { buildReptile } from './reptile.js';
import { buildMollusk } from './mollusk.js';
import { buildFish, buildShrimp, buildCrab } from './fish.js';
import { makeCreatureMaterial } from './material.js';
import { speciesById } from '../data/species.js';

const BUILD = { reptile: buildReptile, mollusk: buildMollusk, fish: buildFish, shrimp: buildShrimp, crab: buildCrab };
const OVERRIDES = new Map();
export const registerModel = (id, make) => OVERRIDES.set(id, make);

const hsl = (h, s, l) => new THREE.Color().setHSL(((h % 360) + 360) % 360 / 360, s, l);
// 단계별 색 변화: [색상 이동, 채도, 밝기, 배 밝기]
const STAGE_TONE = [[0, .82, .58, .93], [10, .78, .54, .92], [-10, .7, .5, .9], [18, .68, .46, .88], [-18, .7, .42, .86], [26, .64, .38, .84], [-24, .68, .35, .8], [36, .55, .28, .76], [-8, .55, .2, .7], [0, .7, .09, .42]];
const PATTERNS = [6, 2, 3, 7, 5, 8, 4, 9]; // 2~9단계에서 종마다 다른 순서로 사용

export function stageLook(sp, s) {
  const [dh, sat, l0, bl] = STAGE_TONE[s], h = sp.hue + dh, hh = (h + 360) % 360, li = l0 * (hh > 42 && hh < 200 ? .84 : 1), h2 = sp.hue2 + dh * .4;
  const glowHue = s === 9 ? sp.hue2 + 160 : sp.hue + 150;
  return {
    main: hsl(h, sat, li), belly: hsl(h2 + 12, s >= 8 ? .55 : .6, bl), pat: s === 9 ? hsl(glowHue, .9, .5) : hsl(h2, .72, s < 3 ? li * .72 : s >= 7 ? .62 : li * .55),
    fin: hsl(s >= 8 ? glowHue : h2 + (s % 2 ? 18 : -12), .8, s === 9 ? .6 : s >= 6 ? .55 : li * .8), shell: hsl(h2 + dh, .62, s >= 8 ? .36 : .55),
    glow: hsl(glowHue, 1, .58), eye: hsl(s >= 8 ? glowHue : s >= 5 ? 40 : h + 10, .85, .42),
    pattern: s === 0 ? 1 : s === 9 ? 10 : PATTERNS[(s - 1 + sp.n) % 8], patScale: s < 3 ? 1.25 : 1, glowAmt: [0, 0, 0, 0, 0, 0, 0, .12, .5, 1.05][s], cheek: [.75, .6, .4, .2, .1, 0, 0, 0, 0, 0][s], angry: s >= 8 ? .35 : s >= 6 ? .18 : 0,
  };
}

// 모델과 움직임 상태를 묶은 생물 하나
export class Creature {
  constructor(built, look, length) {
    this.meta = built; this.group = new THREE.Group();
    this.material = makeCreatureMaterial(look, built); this.mesh = new THREE.Mesh(built.geo, this.material); this.mesh.frustumCulled = false;
    this.u = this.material.userData.u; this.group.add(this.mesh);
    const b = built.geo.boundingBox; this.size = b.getSize(new THREE.Vector3()); this.center = b.getCenter(new THREE.Vector3());
    this.blinkT = 2 + Math.random() * 3; this.biteT = 0; this.mouthOpen = 0;
    this.setLength(length || 1);
  }
  // 목이나 꼬리가 아주 긴 종은 몸통이 너무 작아지지 않게 조금 더 크게 맞춤
  setLength(len) { this.length = len; this.scale = len / Math.pow(this.size.x, .7) / 1.15; this.mesh.scale.setScalar(this.scale); this.mesh.position.set(-this.center.x * this.scale, -this.center.y * this.scale * .5, 0); }
  get reach() { return this.size.x * this.scale / 2; }
  mouthLocal() { return [(this.meta.mouth[0] - this.center.x) * this.scale, (this.meta.mouth[1] - this.center.y * .5) * this.scale]; }
  bite() { this.biteT = 1; }
  hurt() { this.u.uHurt.value = 1; }
  // speed: 0(멈춤)~1(빠름), 2는 대시
  update(dt, { speed = .4, bend = 0, look = null, hungry = 0 } = {}) {
    const u = this.u; u.uPh.value += dt * (2.6 + speed * 8.5); u.uSwim.value += ((.5 + Math.min(1.6, speed) * .75) - u.uSwim.value) * Math.min(1, dt * 6);
    u.uFlap.value = .7 + Math.min(1.5, speed) * .7; u.uBend.value += (bend - u.uBend.value) * Math.min(1, dt * 7);
    this.blinkT -= dt; if (this.blinkT < -.16) this.blinkT = 1.8 + Math.random() * 3.5;
    if (!this.holdBlink) u.uBlink.value = this.blinkT < 0 ? Math.sin(Math.min(1, -this.blinkT / .16) * Math.PI) : 0;
    this.biteT = Math.max(0, this.biteT - dt * 3.6);
    const want = Math.max(hungry * .4, this.biteT > 0 ? Math.abs(Math.sin(this.biteT * Math.PI * 1.5)) * .62 : 0); this.mouthOpen += (want - this.mouthOpen) * Math.min(1, dt * 22); u.uMouth.value = this.mouthOpen;
    u.uHurt.value = Math.max(0, u.uHurt.value - dt * 2.6);
    if (look) u.uLook.value.lerp(look, Math.min(1, dt * 5));
  }
  dispose(keepGeo) { this.group.removeFromParent(); this.material.dispose(); if (!keepGeo) this.meta.geo.dispose(); }
}

export function createSpecies(id, stage, length = 1) {
  const custom = OVERRIDES.get(id)?.(stage, length); if (custom) return custom;
  const sp = speciesById(id), built = (sp.group === 'mollusk' ? buildMollusk : buildReptile)(sp.shape, stage);
  return new Creature(built, stageLook(sp, stage), length);
}

const faunaGeo = new Map(); // 먹이·적 모델은 한 번 만들어 계속 사용
export function faunaModel(def) {
  if (!faunaGeo.has(def.id)) {
    const sp = def.species && speciesById(def.species);
    if (!def.ai) Geo.q = def.len < 1.6 ? .5 : .75;
    const built = sp ? buildReptile(sp.shape, def.stage) : BUILD[def.builder]({ whorls: 2, ribs: 14, tent: 1, eye: 1, ...def.shape } , 4); Geo.q = 1;
    const look = sp ? { ...stageLook(sp, def.stage), main: def.color[0], belly: def.color[1], pat: def.color[2], fin: def.color[2], angry: .9, glowAmt: .15, cheek: 0, eye: '#ff3b2b' } : { main: def.color[0], belly: def.color[1], pat: def.color[2], fin: def.color[2], shell: def.color[0], eye: def.ai ? '#e04a1f' : '#274b6d', pattern: def.shape.pattern || (def.builder === 'mollusk' ? 6 : 0), patScale: 2.2, angry: def.ai ? .9 : 0, cheek: def.ai ? 0 : .35 };
    faunaGeo.set(def.id, { built, look });
  }
  return faunaGeo.get(def.id);
}
export const createFauna = def => { const { built, look } = faunaModel(def); return new Creature(built, look, def.len); };
