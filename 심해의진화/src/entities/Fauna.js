// 먹이 물고기 떼와 공격 생물. 먹이는 종류마다 한 번의 그리기(InstancedMesh)로 처리합니다.
import * as THREE from 'three';
import { PREY, ENEMIES } from '../data/fauna.js';
import { CONFIG } from '../data/config.js';
import { faunaModel, createFauna } from '../creatures/factory.js';
import { makeCreatureMaterial } from '../creatures/material.js';

const CAP = 90, R = Math.random, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const inRange = (d, s) => s + 1 >= d.from && s + 1 <= d.to;
export const canEat = (def, stage) => stage + 1 >= def.eat;

export class Fauna {
  // hooks: ate(def, x, y), tooBig(def, x, y), hitEnemy(e, dmg), killed(e), attack(e)
  constructor(scene, world, hooks, mobile) {
    this.scene = scene; this.world = world; this.hooks = hooks; this.max = mobile ? CONFIG.fauna.preyMobile : CONFIG.fauna.prey;
    this.kinds = new Map(); this.prey = []; this.schools = []; this.enemies = []; this.pool = new Map(); this.spawnT = 0; this.enemyT = 3; this.tags = new Map(); this.showTags = true;
    this.o = new THREE.Object3D(); this.o.rotation.order = 'YXZ'; this.m = new THREE.Vector2(); this.frenzy = 0; this.bigT = 0;
    this.makeAir();
  }
  kind(def) {
    if (!this.kinds.has(def.id)) {
      const { built, look } = faunaModel(def), g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(built.geo.attributes)) g.setAttribute(n, a); g.setIndex(built.geo.index);
      const inst = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aInst', inst);
      const mesh = new THREE.InstancedMesh(g, makeCreatureMaterial(look, built, { instanced: true }), CAP); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.count = 0; this.scene.add(mesh);
      this.kinds.set(def.id, { mesh, inst, scale: def.len / (built.geo.boundingBox.max.x - built.geo.boundingBox.min.x), n: 0 });
    }
    return this.kinds.get(def.id);
  }

  // ── 공기방울(산소 회복)
  makeAir() {
    this.air = []; const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec3 n,v; void main(){ vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-p.xyz); gl_Position=projectionMatrix*p; }', fragmentShader: 'varying vec3 n,v; void main(){ float f=pow(1.-max(0.,dot(n,v)),2.); float h=smoothstep(.93,.97,dot(n,normalize(vec3(-.4,.6,.7)))); gl_FragColor=vec4(mix(vec3(.6,.95,1.),vec3(1.),h+f*.5),.14+f*.75+h); }' });
    this.airMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), m, 40); this.airMesh.frustumCulled = false; this.airMesh.count = 0; this.airMesh.renderOrder = 5; this.scene.add(this.airMesh);
  }
  updateAir(dt, player, view, onAir) {
    const k = .8 + player.len * .08;
    for (const v of this.world.vents) { v.t -= dt; if (v.t <= 0 && Math.abs(v.x - view.x) < view.hw + 12) { v.t = 2.6 + R() * 1.6; if (this.air.length < 40) this.air.push({ x: v.x, y: v.y, r: (.3 + R() * .16) * k, ph: R() * 6, t: 0 }); } }
    const m = player.mouth(this.m); let n = 0;
    this.air = this.air.filter(a => {
      a.t += dt; a.y += dt * (1.5 + a.r); a.x += Math.sin(a.t * 2 + a.ph) * dt * .5;
      if (!player.dead && (Math.hypot(a.x - m.x, a.y - m.y) < player.eatR + a.r || Math.hypot(a.x - player.pos.x, a.y - player.pos.y) < player.bodyR + a.r)) { onAir(a); return false; }
      return a.y < -.3 && a.t < 40;
    });
    for (const a of this.air) { const s = a.r * Math.min(1, a.t * 2); this.o.position.set(a.x, a.y, .3); this.o.rotation.set(0, 0, 0); this.o.scale.set(s * (1 + Math.sin(a.t * 5) * .06), s * (1 - Math.sin(a.t * 5) * .06), s); this.o.updateMatrix(); this.airMesh.setMatrixAt(n++, this.o.matrix); }
    this.airMesh.count = n; this.airMesh.instanceMatrix.needsUpdate = true;
  }

  // ── 먹이
  pick(stage) {
    let list = PREY.filter(d => inRange(d, stage)), sum = 0; if (this.frenzy > 0) list = list.filter(d => canEat(d, stage)).slice(-3);
    const w = list.map(d => { const v = d.w * (canEat(d, stage) ? (d.eat < stage - 2 ? .55 : 1.25) : .22); sum += v; return v; }); let r = R() * sum; return list[w.findIndex(v => (r -= v) <= 0)] || list[0];
  }
  spawnSchool(stage, view, anywhere) {
    const def = this.pick(stage), k = this.kind(def), side = R() < .5 ? -1 : 1, n = Math.round(def.school[0] + R() * (def.school[1] - def.school[0])), H = this.world.map.half;
    let x = view.x + (anywhere ? (R() * 2 - 1) * view.hw * 1.5 : side * (view.hw + 3 + R() * 7)); if (Math.abs(x) > H) x = view.x - (x - view.x); if (Math.abs(x) > H + 4) return;
    const fl = this.world.floorY(x) + def.len; let y = def.deep ? fl + .4 + R() * 1.5 : clamp(view.y + (R() * 2 - 1) * view.hh * 1.25, fl + .5, -1 - def.len * .4);
    const s = { def, x, y, dir: anywhere ? Math.sign(R() - .5) : -side, t: R() * 5, n: 0, speed: def.speed * (.28 + R() * .18) }; this.schools.push(s);
    for (let i = 0; i < n && this.count(def) < CAP; i++) { const sp = def.len * (.9 + Math.sqrt(n) * .42), ox = (R() * 2 - 1) * sp * 1.35, oy = (R() * 2 - 1) * sp * .62; this.prey.push({ def, k, s, ox, oy, x: x + ox, y: y + oy, z: (R() - .6) * 1.6, vx: s.dir * s.speed, vy: 0, ph: R() * 9, yaw: s.dir > 0 ? -.2 : -2.94, pitch: 0, size: .86 + R() * .3, gone: 0, scare: 0 }); s.n++; k.n++; }
  }
  count(def) { return this.kinds.get(def.id)?.n || 0; }
  drop(f) { f.k.n--; f.s.n--; f.dead = true; }

  updatePrey(dt, player, view) {
    this.spawnT -= dt; this.frenzy -= dt; this.bigT -= dt; const goal = this.frenzy > 0 ? this.max * 1.4 : this.max;
    if (this.spawnT <= 0 && this.prey.length < goal) { this.spawnT = this.frenzy > 0 ? .12 : .3; this.spawnSchool(player.stage, view, false); }
    for (const s of this.schools) { s.t += dt; s.x += s.dir * s.speed * dt; s.y += Math.sin(s.t * .5) * dt * .35; if (Math.abs(s.x) > this.world.map.half + 3) s.dir = -Math.sign(s.x); s.y = clamp(s.y, this.world.floorY(s.x) + (s.def.deep ? .7 : 1.2) + s.def.len * .5, s.def.deep ? this.world.floorY(s.x) + 3.5 : -.9 - s.def.len * .35); }
    const m = player.mouth(this.m), er = player.eatR * (player.creature.biteT > 0 ? 1.45 : 1) * (player.dashT > 0 ? 1.2 : 1), danger = 1.6 + player.len * .85; let near = 0;
    for (const f of this.prey) {
      const dx = f.x - player.pos.x, dy = f.y - player.pos.y;
      if (f.gone) { f.gone += dt * 7; f.x += (m.x - f.x) * Math.min(1, dt * 16); f.y += (m.y - f.y) * Math.min(1, dt * 16); if (f.gone >= 2) this.drop(f); continue; }
      if (Math.abs(f.x - view.x) > view.hw * 1.7 + 14 || Math.abs(f.y - view.y) > view.hh * 2 + 16) { this.drop(f); continue; }
      const d = Math.hypot(dx, dy) + .001, md = Math.hypot(f.x - m.x, f.y - m.y); let tx, ty, k = 2.2;
      f.scare -= dt; if (d < danger && !player.dead) f.scare = .7 + R() * .4;
      if (f.scare > 0) { const v = (f.def.speed * .9 + player.speed * .28); tx = dx / d * v + Math.sin(f.ph * .3) * 1.2; ty = dy / d * v * .8; k = 5; }
      else { const gx = f.s.x + f.ox, gy = f.s.y + f.oy + Math.sin(f.ph * .2 + f.ox) * .18; tx = clamp((gx - f.x) * 1.3, -f.def.speed, f.def.speed) + f.s.dir * f.s.speed; ty = clamp((gy - f.y) * 1.3, -f.def.speed * .6, f.def.speed * .6); }
      const q = 1 - Math.exp(-k * dt); f.vx += (tx - f.vx) * q; f.vy += (ty - f.vy) * q; f.x += f.vx * dt; f.y += f.vy * dt;
      const top = -.25 - f.def.len * .25, fl = this.world.floorY(f.x) + f.def.len * .35; if (f.y > top) { f.y = top; f.vy = Math.min(0, f.vy); } if (f.y < fl) { f.y = fl; f.vy = Math.max(0, f.vy); }
      if (Math.abs(f.vx) > .25) { const w = f.vx > 0 ? -.2 : -2.94; f.yaw += (w - f.yaw) * Math.min(1, dt * 8); } f.pitch += (clamp(Math.atan2(f.vy, Math.abs(f.vx) + .8), -.8, .8) - f.pitch) * Math.min(1, dt * 6); f.ph += dt * (5 + Math.hypot(f.vx, f.vy) * 2.6);
      if (player.dead) continue;
      if (canEat(f.def, player.stage)) { if (md < er * 2.3) near = 1; if (md < er + f.def.len * .22) { f.gone = 1; player.creature.bite(); this.hooks.ate(f.def, f.x, f.y); } }
      else if (this.bigT <= 0 && md < er * .9) { this.bigT = 2.5; this.hooks.tooBig(f.def, f.x, f.y); }
    }
    player.hungry = near; this.prey = this.prey.filter(f => !f.dead); this.schools = this.schools.filter(s => s.n > 0); this.render();
  }
  render() {
    const i = new Map(); for (const k of this.kinds.values()) i.set(k, 0);
    for (const f of this.prey) { const n = i.get(f.k); if (n >= CAP) continue; const s = f.k.scale * f.size * (f.gone ? Math.max(.05, 2 - f.gone) : 1); this.o.position.set(f.x, f.y, f.z); this.o.rotation.set(0, f.yaw, f.pitch); this.o.scale.setScalar(s); this.o.updateMatrix(); f.k.mesh.setMatrixAt(n, this.o.matrix); f.k.inst.setXYZ(n, f.ph, 0, 0); i.set(f.k, n + 1); }
    for (const [k, n] of i) { k.mesh.count = n; k.mesh.visible = n > 0; k.mesh.instanceMatrix.needsUpdate = true; k.inst.needsUpdate = true; }
  }

  // ── 공격 생물
  tag(def) {
    if (!this.tags.has(def.id)) {
      const c = document.createElement('canvas'); c.width = 320; c.height = 92; const g = c.getContext('2d'); g.font = '38px Jua, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 9; g.lineJoin = 'round'; g.strokeStyle = 'rgba(60,6,14,.9)'; g.fillStyle = '#ffd9d2';
      const t = def.eat > 10 ? '물어서 쓰러뜨려요' : `Lv.${(def.eat - 1) * 10}부터 먹기`; g.strokeText(t, 160, 46, 305); g.fillText(t, 160, 46, 305); this.tags.set(def.id, new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false, fog: false }));
    } return this.tags.get(def.id);
  }
  spawnEnemy(def, view) {
    const H = this.world.map.half, side = R() < .5 ? -1 : 1; let x = view.x + side * (view.hw + 3 + def.len); if (Math.abs(x) > H) x = view.x - side * (view.hw + 3 + def.len); if (Math.abs(x) > H + 2) return null;
    const fl = this.world.floorY(x); let e = this.pool.get(def.id)?.pop();
    if (!e) {
      const c = createFauna(def); c.group.rotation.order = 'YXZ'; e = { def, c, tag: new THREE.Sprite(this.tag(def)), bar: new THREE.Sprite(new THREE.SpriteMaterial({ color: '#ff5a4d', depthTest: false, fog: false })), back: new THREE.Sprite(new THREE.SpriteMaterial({ color: '#2a0d16', depthTest: false, fog: false, opacity: .7, transparent: true })) };
      e.tag.renderOrder = 8; e.back.renderOrder = 8; e.bar.renderOrder = 9;
    }
    Object.assign(e, { x, y: def.ai === 'crab' ? fl + def.len * .22 : clamp(view.y + (R() * 2 - 1) * view.hh, fl + def.len * .4, -1.2 - def.len * .3), vx: 0, vy: 0, dir: -side, hp: def.hp, state: 'roam', t: 2 + R() * 2, yaw: side > 0 ? -2.94 : -.2, pitch: 0, gone: 0, hitT: 0, dead: false, ph: R() * 6 });
    this.scene.add(e.c.group, e.tag, e.bar, e.back); this.enemies.push(e); return e;
  }
  remove(e) { for (const o of [e.c.group, e.tag, e.bar, e.back]) this.scene.remove(o); e.dead = true; if (!this.pool.has(e.def.id)) this.pool.set(e.def.id, []); this.pool.get(e.def.id).push(e); }
  updateEnemies(dt, player, view) {
    this.enemyT -= dt; const st = player.stage, goal = CONFIG.fauna.enemies[st];
    if (this.enemyT <= 0 && this.enemies.length < goal) {
      this.enemyT = 2.2 + R() * 2.5; const list = ENEMIES.filter(d => inRange(d, st) && this.enemies.filter(e => e.def === d).length < 2 && (d.ai !== 'crab' || this.world.floorY(view.x) > view.y - view.hh - 8)); if (list.length) this.spawnEnemy(list[Math.floor(R() * list.length)], view);
    }
    const m = player.mouth(this.m).clone(), px = player.pos.x, py = player.pos.y;
    for (const e of this.enemies) {
      const D = e.def, dx = px - e.x, dy = py - e.y, d = Math.hypot(dx, dy) + .001, food = canEat(D, st); e.t -= dt; e.hitT -= dt;
      if (e.gone) { e.gone += dt * 5; e.x += (m.x - e.x) * Math.min(1, dt * 14); e.y += (m.y - e.y) * Math.min(1, dt * 14); e.c.mesh.scale.setScalar(e.c.scale * Math.max(.05, 2 - e.gone)); e.c.group.position.set(e.x, e.y, 0); if (e.gone >= 2) { e.c.setLength(D.len); this.remove(e); } continue; }
      if (Math.abs(e.x - view.x) > view.hw * 1.9 + 18 || Math.abs(e.y - view.y) > view.hh * 2.4 + 20) { this.remove(e); continue; }
      const see = d < D.sight + player.len && !player.dead && py < .6; let tx = e.dir * D.speed * .35, ty = Math.sin(e.ph += dt) * .5, k = 2, rage = 0;
      if (food) { if (see && d < 3 + player.len) { tx = -dx / d * D.speed; ty = -dy / d * D.speed * .7; k = 4; } }
      else if (D.ai === 'crab') { tx = see ? Math.sign(dx) * D.speed : e.dir * D.speed * .4; if (see && d < 3.4 && e.t <= 0) { e.vy = 6.2; e.t = 2; this.hooks.attack(e); } }
      else if (e.state === 'roam') { if (see && e.t <= 0) { e.state = 'chase'; e.t = 5.5; this.hooks.attack(e); } }
      else if (e.state === 'chase') { rage = .5; const s = D.speed * (D.ai === 'chase' ? .92 : .7); tx = dx / d * s; ty = dy / d * s; k = 2.6; if (D.ai === 'lunge' && d < D.len + player.len * .6 + 3.2) { e.state = 'aim'; e.t = .62; } else if (D.ai === 'chase' && d < D.len * .6 + player.len * .5 + 1) { e.c.bite(); } if (e.t <= 0 || !see) { e.state = 'rest'; e.t = 3.2; } }
      else if (e.state === 'aim') { rage = 1; tx = -dx / d * .8; ty = -dy / d * .8; k = 6; if (e.t <= 0) { e.state = 'lunge'; e.t = .55; e.vx = dx / d * D.speed * 2.5; e.vy = dy / d * D.speed * 2.5; e.c.bite(); } }
      else if (e.state === 'lunge') { rage = 1; tx = e.vx; ty = e.vy; k = 0; if (e.t <= 0) { e.state = 'rest'; e.t = 2; } }
      else if (e.t <= 0) { e.state = 'roam'; e.t = .6; }
      const q = 1 - Math.exp(-k * dt), fl = this.world.floorY(e.x) + (D.ai === 'crab' ? D.len * .22 : D.len * .28); e.vx += (tx - e.vx) * q;
      if (D.ai === 'crab') e.vy -= 11 * dt; else e.vy += (ty - e.vy) * q;
      e.x += e.vx * dt; e.y += e.vy * dt; if (e.y < fl) { e.y = fl; if (e.vy < 0) e.vy = 0; } if (e.y > -.5 - D.len * .12) { e.y = -.5 - D.len * .12; e.vy = Math.min(0, e.vy); } if (Math.abs(e.x) > this.world.map.half) e.dir = -Math.sign(e.x);
      // 부딪힘
      if (!player.dead) {
        const er = player.eatR, near = Math.hypot(e.x - m.x, e.y - m.y);
        if (food && near < er + D.len * .3) { e.gone = 1; player.creature.bite(); this.hooks.ate(D, e.x, e.y); continue; }
        const r = D.len * .3 + player.bodyR; if (!food && d < r) { if (player.dashT > 0 && e.hitT <= 0) this.damage(e, player.biteDamage * .7, player); if (!e.dead && player.hurt(D.dmg, e.x, e.y)) e.c.bite(); }
      }
      if (e.dead) continue;
      const c = e.c, f = D.ai === 'crab' ? 0 : 1; if (f && Math.abs(e.vx) > .3) e.yaw += ((e.vx > 0 ? -.25 : -2.89) - e.yaw) * Math.min(1, dt * 7); e.pitch += (f * clamp(Math.atan2(e.vy, Math.abs(e.vx) + .6), -.9, .9) - e.pitch) * Math.min(1, dt * 6);
      c.group.position.set(e.x + (e.state === 'aim' ? Math.sin(e.t * 70) * .06 * D.len * .4 : 0), e.y, 0); c.group.rotation.set(0, f ? e.yaw : Math.sin(e.ph) * .2, e.pitch); c.update(dt, { speed: Math.hypot(e.vx, e.vy) / D.speed, hungry: rage * .8 }); c.u.uFlash.value = e.state === 'aim' ? .25 + .25 * Math.sin(e.t * 40) : 0;
      const ty2 = e.y + c.size.y * c.scale * .5 + .35 + player.len * .06, sc = .55 + player.len * .16; e.tag.visible = this.showTags && !food && d < D.sight + 6; e.tag.position.set(e.x, ty2 + sc * .42, 1); e.tag.scale.set(sc * 3.1, sc * .89, 1);
      const hurt = e.hp < D.hp; e.bar.visible = e.back.visible = hurt; if (hurt) { const w = sc * 2; e.back.position.set(e.x, ty2, 1); e.back.scale.set(w + .1, sc * .24, 1); e.bar.position.set(e.x - w * (1 - e.hp / D.hp) / 2, ty2, 1.05); e.bar.scale.set(w * e.hp / D.hp, sc * .15, 1); }
    }
    this.enemies = this.enemies.filter(e => !e.dead);
  }
  damage(e, dmg, player) {
    e.hp -= dmg; e.hitT = .35; e.c.hurt(); const a = Math.atan2(e.y - player.pos.y, e.x - player.pos.x), k = 7 / (1 + e.def.len * .12); e.vx = Math.cos(a) * k; e.vy = Math.sin(a) * k; if (e.state === 'lunge' || e.state === 'aim') { e.state = 'rest'; e.t = 1.1; }
    this.hooks.hitEnemy(e, dmg); if (e.hp <= 0) { this.hooks.killed(e); this.remove(e); }
  }
  bite(player) { // 공격 버튼: 입 앞의 적을 모두 묾
    const m = player.mouth(this.m); for (const e of [...this.enemies]) if (!e.gone && !e.dead && !canEat(e.def, player.stage) && Math.hypot(e.x - m.x, e.y - m.y) < player.eatR * 1.7 + e.def.len * .34) this.damage(e, player.biteDamage, player);
    this.enemies = this.enemies.filter(e => !e.dead);
  }
  clear() { for (const e of this.enemies) { e.c.setLength(e.def.len); this.remove(e); } this.enemies = []; for (const f of this.prey) f.k.n--; this.prey = []; this.schools = []; this.air = []; this.airMesh.count = 0; this.frenzy = 0; this.enemyT = 4; this.render(); }
  fill(stage, view) { for (let i = 0; i < 40 && this.prey.length < this.max * .85; i++) this.spawnSchool(stage, view, true); }
}
