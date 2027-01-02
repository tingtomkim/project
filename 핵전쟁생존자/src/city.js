// 1부: 핵폭탄이 떨어지기 전에 물품을 모아 벙커로 대피
import * as T from 'three';
import { josa, ITEMS, ESSENTIAL, BAG_SIZE, PACK_BONUS, ROLES } from './data.js';
import { distRect, pick, SIZE } from './world.js';
import { Geo, GLOW, Person, label, dispose } from './geo.js';
import { sfx } from './sound.js';
import { el, toast, mmss, hold } from './dom.js';

const WALK = 4.8, RUN = 7.6, RAD = 0.42;

export class City {
  constructor({ world, view, diff, scene, camera, input, onEnd }) {
    Object.assign(this, { world, view, diff, scene, camera, input, onEnd });
    this.root = new T.Group(); scene.add(this.root);
    this.time = diff.min * 60; this.t = 0; this.stash = []; this.bag = []; this.cap = BAG_SIZE; this.saved = []; this.shells = []; this.fires = []; this.parts = []; this.shake = 0; this.done = false;
    this.grid = {}; for (const s of world.solids) for (let j = Math.floor(s.z / 6); j <= (s.z + s.d) / 6; j++) for (let i = Math.floor(s.x / 6); i <= (s.x + s.w) / 6; i++) (this.grid[i + ',' + j] ??= []).push(s);
    this.p = { x: world.start.x, z: world.start.z, hp: 100, st: 100, inv: 0, rig: new Person({ ...ROLES.me, pack: 0x6b7340 }), dir: 0, tired: false };
    this.root.add(this.p.rig.root);
    this.npcs = [];
    for (let k = 0; k < diff.rivals; k++) this.addRival(); for (let k = 0; k < diff.raiders; k++) this.addRaider();
    this.addSurvivors();
    for (const f of view.fires) this.addFire(f.x, f.z, Infinity, f.y);
    // 아직 안 뒤진 곳 표시
    this.marks = new T.InstancedMesh(new T.OctahedronGeometry(0.2), new T.MeshBasicMaterial({ color: 0xffc93c, toneMapped: false }), 40); this.marks.frustumCulled = false; this.root.add(this.marks);
    this.arrow = new Geo().add('cone', 0xffc93c, 0, 0, 0.55, 0.3, 0.7, 0.12, Math.PI / 2).mesh(GLOW); this.root.add(this.arrow);
    this.arrow.material = new T.MeshBasicMaterial({ color: 0xffc93c, transparent: true, depthTest: false, toneMapped: false }); this.arrow.renderOrder = 8;
    this.hud(); this.camPos = new T.Vector3(this.p.x, 0, this.p.z);
  }
  load() { return this.bag.reduce((a, id) => a + ITEMS[id].size, 0); }
  inBunker(p = this.p) { const b = this.world.bunker; return Math.hypot(p.x - b.x, p.z - b.z) < b.r; }

  // ---------- 사람들 ----------
  spot(min = 20) { const n = this.world.nav; for (;;) { const x = 2 + Math.random() * (SIZE - 4), z = 2 + Math.random() * (SIZE - 4); if (n.free(Math.floor(x), Math.floor(z)) && Math.hypot(x - this.p.x, z - this.p.z) > min && !this.inBunker({ x, z })) return { x, z }; } }
  npc(o, look) { const n = { ...this.spot(), path: null, wait: Math.random() * 2, stun: 0, bag: [], ...o, rig: new Person(look) }; this.root.add(n.rig.root); this.npcs.push(n); return n; }
  addRival() { this.npc({ kind: 'rival', speed: 4 }, { shirt: pick([0x7a5f8a, 0x8f6a45, 0x4f7f78, 0x9a4f5a]), hair: pick([0x2c2018, 0x6a4a2a, 0x1c1c20]), pack: 0x7a4a36, long: Math.random() < 0.5 }); }
  addRaider() { const n = this.npc({ kind: 'raider', speed: 5.7, cool: 6 }, { shirt: 0x2d2a2c, pants: 0x242226, hair: 0x17151a, hat: 0x17151a, scarf: 0xb3261e }); n.tag = label('약탈자', { bg: '#b3261e', size: 0.6 }); n.tag.position.y = 2.7; n.rig.root.add(n.tag); }
  addSurvivors() {
    const spots = this.world.buildings.filter(b => b.type !== 'tower' && Math.hypot(b.x - this.p.x, b.z - this.p.z) > 24);
    for (const role of ['family', 'doctor', 'engineer', 'soldier']) {
      const b = spots.splice(Math.floor(Math.random() * spots.length), 1)[0], side = b.doors[0], x = b.x + b.w / 2 + (side === 'w' ? -b.w / 2 - 2 : 2.6), z = side === 'n' ? b.z - 1.3 : side === 's' ? b.z + b.d + 1.3 : b.z + b.d / 2;
      const c = this.world.nav.near(x, z), N = this.world.nav.n, R = ROLES[role], n = this.npc({ kind: 'friend', role, speed: 6.6, x: c % N + 0.5, z: Math.floor(c / N) + 0.5 }, { ...R, long: role === 'family', hat: role === 'engineer' ? 0xf0b429 : role === 'soldier' ? 0x4d5a2f : 0 });
      n.tag = label(`${R.job} · 도와주세요!`, { bg: '#1f7a4d', size: 0.62 }); n.tag.position.y = 2.75; n.rig.root.add(n.tag);
    }
  }
  walk(n, dt, speed) {
    const w = n.path?.[0]; if (!w) return 0;
    const dx = w.x - n.x, dz = w.z - n.z, d = Math.hypot(dx, dz), s = speed * dt;
    if (d <= s + 0.05) { n.x = w.x; n.z = w.z; n.path.shift(); } else { n.x += dx / d * s; n.z += dz / d * s; }
    if (d > 0.01) n.rig.turn(Math.atan2(dx, dz), dt); return speed;
  }
  go(n, goal) { n.path = this.world.nav.path(n.x, n.z, goal); return n.path; }
  updateNpc(n, dt) {
    const p = this.p, d = Math.hypot(n.x - p.x, n.z - p.z); let v = 0, mode = '';
    if (n.stun > 0) { n.stun -= dt; mode = 'down'; }
    else if (n.kind === 'rival') {
      if (n.wait > 0) { n.wait -= dt; mode = n.target && !n.target.searched ? 'search' : ''; if (n.wait <= 0 && n.target) this.rivalLoot(n); }
      else if (n.path?.length) { v = this.walk(n, dt, n.speed); if (!n.path.length) n.wait = n.target ? 3.5 : 1.5; }
      else {
        const list = this.world.containers.filter(c => c.loot.length && c.loot[0] !== 'pack');
        n.target = list.length ? pick(list.sort((a, b) => Math.hypot(a.x - n.x, a.z - n.z) - Math.hypot(b.x - n.x, b.z - n.z)).slice(0, 12)) : null;
        const s = n.target ? null : this.spot(0); if (!this.go(n, n.target ? (x, z) => distRect(x, z, n.target) < 1.3 : (x, z) => Math.hypot(x - s.x, z - s.z) < 2)) n.wait = 2;
      }
    } else if (n.kind === 'raider') {
      n.cool -= dt; n.re = (n.re || 0) - dt;
      const chase = !n.bag.length && n.cool <= 0 && d < 13 && this.bag.length && !this.inBunker();
      if (chase) {
        if (!n.seen) { n.seen = true; toast('약탈자가 쫓아와요! 밀치거나 도망가세요', 'bad'); sfx.bad(); }
        if (n.re <= 0) { n.re = 0.45; this.go(n, (x, z) => Math.hypot(x - p.x, z - p.z) < 0.9); }
        if (d < 1.15) { const i = Math.floor(Math.random() * this.bag.length), id = this.bag.splice(i, 1)[0]; n.bag.push(id); n.cool = 12; n.seen = false; n.path = null; toast(`${josa(ITEMS[id].name, '을', '를')} 빼앗겼어요! 밀치면 되찾아요`, 'bad'); sfx.steal(); this.drawBag(); }
      } else if (!n.path?.length) { n.seen = false; const s = this.spot(n.bag.length ? 30 : 0); this.go(n, (x, z) => Math.hypot(x - s.x, z - s.z) < 2); }
      if (n.cool < -40) n.cool = 0;
      v = this.walk(n, dt, chase ? n.speed : n.bag.length ? 5.2 : 2.6);
      if (this.inBunker(n)) n.path = null;
    } else if (n.follow) {
      n.re = (n.re || 0) - dt;
      if (this.inBunker(n)) { this.saved.push(n.role); this.remove(n); toast(`${josa(ROLES[n.role].name, '이', '가')} 벙커에 들어갔어요!`, 'good'); sfx.win(); this.drawBag(); return; }
      if (d > 2 || this.inBunker()) { if (n.re <= 0) { n.re = 0.4; const b = this.world.bunker, q = this.inBunker() ? b : p; this.go(n, (x, z) => Math.hypot(x - q.x, z - q.z) < 1.5); } v = this.walk(n, dt, n.speed); }
    } else { mode = 'wave'; if (d < 14) n.rig.turn(Math.atan2(p.x - n.x, p.z - n.z), dt); }
    n.rig.root.position.set(n.x, mode === 'down' ? 0.3 : 0.08, n.z); n.rig.update(dt, v, mode); n.rig.root.visible = d < 48;
  }
  remove(n) { dispose(n.rig.root); n.rig.root.removeFromParent(); this.npcs = this.npcs.filter(q => q !== n); }
  rivalLoot(n) {
    const c = n.target; n.target = null; if (!c.loot.length) return;
    c.loot.shift(); if (Math.hypot(n.x - this.p.x, n.z - this.p.z) < 12) toast(`다른 생존자가 ${c.name}에서 물품을 가져갔어요`); if (this.open === c) this.drawLoot();
  }

  // ---------- 진행 ----------
  update(dt) {
    if (this.done) return; this.t += dt; this.time -= dt;
    const p = this.p, I = this.input, mv = I.move(), m = Math.min(1, Math.hypot(mv.x, mv.y));
    const wantRun = (I.run() || (I.stick && m > 0.93)) && m > 0.1; if (p.st <= 0) p.tired = true; if (p.st > 30) p.tired = false;
    const run = wantRun && !p.tired, heavy = 1 - 0.2 * this.load() / this.cap, sp = (run ? RUN : WALK) * heavy * (I.stick ? Math.max(0.4, m) : 1);
    p.st = Math.max(0, Math.min(100, p.st + (run ? -15 : m > 0.1 ? 11 : 20) * dt)); p.inv -= dt;
    if (m > 0.1) {
      const a = Math.atan2(mv.x, mv.y); p.dir = a; p.rig.turn(a, dt); this.step(p, Math.sin(a) * sp * dt, Math.cos(a) * sp * dt);
      if (this.search) { this.search = null; hold(this.$.prog, 0); }
    }
    if (this.search) { const s = this.search; s.t += dt; hold(this.$.prog, s.t / 1.1); if (Math.floor(s.t * 4) !== Math.floor((s.t - dt) * 4)) sfx.rustle(); if (s.t >= 1.1) { this.search = null; hold(this.$.prog, 0); s.c.searched = true; if (s.c.loot.length) { this.openLoot(s.c); sfx.drop(); } else { toast('텅 비어 있어요'); sfx.no(); } } }
    p.rig.root.position.set(p.x, 0.08, p.z); p.rig.update(dt, m > 0.1 ? sp : 0, this.search ? 'search' : ''); p.rig.root.visible = p.inv <= 0 || Math.floor(p.inv * 12) % 2 === 0;
    for (const n of [...this.npcs]) this.updateNpc(n, dt);
    if (this.open && distRect(p.x, p.z, this.open) > 2.1) this.closeLoot();
    this.hazards(dt); this.fx(dt); this.target();
    if (I.hit('act')) this.act(); if (I.hit('shove')) this.shove(); if (I.hit('bag')) this.toggleBag();
    this.view.update(dt, p.x, p.z, this.t); this.cam(dt); this.hudTick(dt);
    if (p.hp <= 0) return this.finish('down');
    if (this.time <= 0) this.finish(this.inBunker() ? 'safe' : 'blast');
  }
  step(p, dx, dz) {
    p.x += dx; p.z += dz;
    for (let k = 0; k < 2; k++) for (const s of this.grid[Math.floor(p.x / 6) + ',' + Math.floor(p.z / 6)] || []) this.push(p, s);
    for (const o of [[6, 0], [-6, 0], [0, 6], [0, -6]]) { const a = Math.floor((p.x + o[0] * 0.1) / 6), b = Math.floor((p.z + o[1] * 0.1) / 6); if (a !== Math.floor(p.x / 6) || b !== Math.floor(p.z / 6)) for (const s of this.grid[a + ',' + b] || []) this.push(p, s); }
    p.x = Math.max(1, Math.min(SIZE - 1, p.x)); p.z = Math.max(1, Math.min(SIZE - 1, p.z));
  }
  push(p, s) {
    const nx = Math.max(s.x, Math.min(p.x, s.x + s.w)), nz = Math.max(s.z, Math.min(p.z, s.z + s.d)), dx = p.x - nx, dz = p.z - nz, d = Math.hypot(dx, dz);
    if (d >= RAD) return; if (d > 1e-5) { p.x = nx + dx / d * RAD; p.z = nz + dz / d * RAD; return; }
    const o = [p.x - s.x, s.x + s.w - p.x, p.z - s.z, s.z + s.d - p.z], i = o.indexOf(Math.min(...o)); if (i === 0) p.x = s.x - RAD; else if (i === 1) p.x = s.x + s.w + RAD; else if (i === 2) p.z = s.z - RAD; else p.z = s.z + s.d + RAD;
  }
  cam(dt) {
    const k = Math.min(1, dt * 7); this.camPos.x += (this.p.x - this.camPos.x) * k; this.camPos.z += (this.p.z - this.camPos.z) * k;
    const z = this.camera.aspect < 0.8 ? 1.2 : 1, s = this.shake; this.shake = Math.max(0, s - dt * 1.6);
    this.camera.position.set(this.camPos.x + (Math.random() - 0.5) * s, 15.5 * z, this.camPos.z + 11.5 * z + (Math.random() - 0.5) * s); this.camera.lookAt(this.camPos.x, 0.9, this.camPos.z - 0.6);
  }
  // 지금 할 수 있는 일
  target() {
    const p = this.p; let best = null, bd = 9;
    for (const n of this.npcs) if (n.kind === 'friend' && !n.follow) { const d = Math.hypot(n.x - p.x, n.z - p.z); if (d < 2.4 && d < bd) { bd = d; best = { type: 'friend', n, text: `${ROLES[n.role].name}(${ROLES[n.role].job}) 데려가기` }; } }
    if (!best) for (const c of this.world.containers) { if (c.searched && !c.loot.length) continue; const d = distRect(p.x, p.z, c); if (d < 1.35 && d < bd) { bd = d; best = { type: 'box', c, text: this.open === c ? '모두 담기' : `${c.name} ${c.searched ? '열기' : '뒤지기'}` }; } }
    if (this.inBunker()) best = this.bag.length ? { type: 'stash', text: '벙커에 짐 내려놓기' } : { type: 'close', text: '문 닫고 들어가기' };
    this.now = this.search ? null : best;
    const t = this.search ? `${this.search.c.name} 뒤지는 중…` : best?.text || ''; if (t !== this.lastT) { this.lastT = t; this.$.act.hidden = !t; this.$.actT.textContent = t; }
  }
  act() {
    const a = this.now; if (!a) return;
    if (a.type === 'friend') { a.n.follow = true; a.n.tag.removeFromParent(); toast(`${ROLES[a.n.role].name}: 고마워요! 벙커까지 따라갈게요`, 'good'); sfx.take(); }
    else if (a.type === 'box') { if (this.open === a.c) this.takeAll(); else if (a.c.searched) this.openLoot(a.c); else { this.closeLoot(); this.search = { c: a.c, t: 0 }; this.p.rig.face = Math.atan2(a.c.x + a.c.w / 2 - this.p.x, a.c.z + a.c.d / 2 - this.p.z); } }
    else if (a.type === 'stash') { const n = this.bag.length; this.stash.push(...this.bag); this.bag = []; toast(`물품 ${n}개를 벙커에 옮겼어요. 시간이 남으면 또 다녀오세요!`, 'good'); sfx.drop(); this.drawBag(); }
    else this.askClose();
  }
  askClose() {
    this.pause = true; const have = new Set(this.stash), miss = ESSENTIAL.filter(k => !have.has(k));
    const m = el(`<div class="modal"><div class="sheet"><h2>벙커 문을 닫을까요?</h2><p>문을 닫으면 다시 나올 수 없어요. 남은 시간 <b>${mmss(this.time)}</b>, 옮긴 물품 <b>${this.stash.length}개</b>, 함께할 사람 <b>${this.saved.length}명</b>.</p>${miss.length ? `<p class="warn">아직 없는 물품: ${miss.map(k => ITEMS[k].name).join(', ')}</p>` : '<p class="ok">생존 물품 10종을 모두 모았어요!</p>'}<div class="row"><button class="btn ghost" data-a="0">더 모으기</button><button class="btn" data-a="1">문 닫기</button></div></div></div>`);
    m.onclick = e => { const a = e.target.dataset.a; if (!a) return; m.remove(); this.pause = false; sfx.tap(); if (a === '1') this.finish('safe'); }; this.$.root.append(m);
  }
  shove() {
    if ((this.shoveT || 0) > this.t) return; this.shoveT = this.t + 0.7; sfx.shove(); const p = this.p; this.puff(p.x + Math.sin(p.rig.face), 1, p.z + Math.cos(p.rig.face), 0xfff3dc, 5, 2);
    for (const n of this.npcs) if (n.kind === 'raider' && (n.stun <= 0 || n.bag.length) && Math.hypot(n.x - p.x, n.z - p.z) < 2.6) {
      n.stun = 3.2; n.cool = 9; n.seen = false; n.path = null; sfx.hit(); this.shake = 0.3;
      if (n.bag.length) { const got = n.bag.splice(0), back = got.filter(id => this.add(id)); toast(back.length ? `${josa(ITEMS[back[0]].name, '을', '를')} 되찾았어요!` : '배낭이 가득 차서 못 되찾았어요', back.length ? 'good' : 'bad'); } else toast('약탈자를 밀쳐 냈어요!', 'good');
    }
  }
  hurt(v, msg) { const p = this.p; if (p.inv > 0 || this.done) return; p.hp = Math.max(0, p.hp - v); p.inv = 1; sfx.hit(); this.$.hurt.classList.remove('on'); void this.$.hurt.offsetWidth; this.$.hurt.classList.add('on'); navigator.vibrate?.(80); if (msg) toast(msg, 'bad'); }

  // ---------- 포탄, 불, 효과 ----------
  hazards(dt) {
    const p = this.p;
    if (this.diff.shell && this.t > 12) {
      this.nextShell = (this.nextShell ?? this.diff.shell) - dt;
      if (this.nextShell <= 0) { this.nextShell = this.diff.shell * (0.6 + Math.random() * 0.8); const a = Math.random() * 6.28, r = Math.random() * 9; this.dropShell(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r); }
    }
    for (const s of [...this.shells]) {
      s.t += dt; const k = s.t / 1.9; s.in.scale.setScalar(Math.min(1, k)); s.body.position.y = 34 * (1 - k) + 0.5;
      if (k < 1) continue;
      this.shells = this.shells.filter(q => q !== s); dispose(s.o); s.o.removeFromParent(); sfx.boom(); this.shake = 0.9; this.puff(s.x, 0.6, s.z, 0xff8a2a, 16, 7); this.puff(s.x, 1, s.z, 0x4a403a, 14, 4);
      if (Math.hypot(p.x - s.x, p.z - s.z) < 3.1 && !this.inBunker()) this.hurt(28, '포탄에 맞았어요!'); this.addFire(s.x, s.z, 9, 0.2);
      for (const n of this.npcs) if (n.kind !== 'friend' && Math.hypot(n.x - s.x, n.z - s.z) < 3) n.stun = 3;
    }
    for (const f of [...this.fires]) {
      f.life -= dt; const near = Math.hypot(f.x - p.x, f.z - p.z);
      f.o.visible = near < 40; f.o.children.forEach((c, i) => { const s = 0.7 + Math.sin(this.t * 9 + i * 2 + f.x) * 0.25; c.scale.set(s, s * 1.3, s); });
      if (near < (f.life === Infinity ? 2.1 : 1.2)) this.hurt(8, '앗 뜨거워! 불에서 떨어지세요');
      if (f.life <= 0) { this.fires = this.fires.filter(q => q !== f); dispose(f.o); f.o.removeFromParent(); }
    }
  }
  dropShell(x, z) {
    x = Math.max(2, Math.min(SIZE - 2, x)); z = Math.max(2, Math.min(SIZE - 2, z)); const o = new T.Group(), M = a => new T.MeshBasicMaterial({ color: 0xff3a1c, transparent: true, opacity: a, depthWrite: false, depthTest: false });
    const ring = new T.Mesh(new T.RingGeometry(2.85, 3.1, 40), M(0.95)), fill = new T.Mesh(new T.CircleGeometry(3, 40), M(0.35)); for (const q of [ring, fill]) { q.rotation.x = -Math.PI / 2; q.position.y = 0.15; q.renderOrder = 5; o.add(q); }
    const body = new Geo().add('cap', 0x2b2b2b, 0, 0, 0, 0.3, 0.6, 0.3).add('cone', 0xff7a2a, 0, 1.5, 0, 0.35, 1.5, 0.35).mesh(GLOW); o.add(body); o.position.set(x, 0, z); this.root.add(o); this.shells.push({ x, z, o, in: fill, body, t: 0 }); sfx.whistle();
  }
  addFire(x, z, life, y) { const o = new T.Group(); for (let k = 0; k < 4; k++) { const c = new Geo().add('cone', [0xff6a1f, 0xffb52e, 0xff8a24, 0xffe07a][k], 0, 0.5, 0, 0.45 - k * 0.06, 1.1 - k * 0.14, 0.45 - k * 0.06).mesh(GLOW); c.position.set(Math.sin(k * 2.2) * 0.4, 0, Math.cos(k * 2.2) * 0.4); o.add(c); } o.position.set(x, y, z); this.root.add(o); this.fires.push({ x, z, life, o }); }
  puff(x, y, z, color, n, v) {
    this.pool ??= (() => { const a = []; for (let i = 0; i < 90; i++) { const o = new T.Mesh(new T.IcosahedronGeometry(0.22, 0), new T.MeshBasicMaterial()); o.visible = false; this.root.add(o); a.push(o); } return a; })();
    while (n-- > 0) { const o = this.pool.pop(); if (!o) return; o.visible = true; o.material.color.set(color); o.position.set(x, y, z); this.parts.push({ o, t: 0, vx: (Math.random() - 0.5) * v * 2, vy: Math.random() * v, vz: (Math.random() - 0.5) * v * 2 }); }
  }
  fx(dt) {
    for (const q of [...this.parts]) { q.t += dt * 1.3; if (q.t >= 1) { q.o.visible = false; this.pool.push(q.o); this.parts.splice(this.parts.indexOf(q), 1); continue; } q.vy -= 6 * dt; q.o.position.x += q.vx * dt; q.o.position.y = Math.max(0.1, q.o.position.y + q.vy * dt); q.o.position.z += q.vz * dt; q.o.scale.setScalar((1 - q.t) * 2); }
    const p = this.p, M = new T.Matrix4(), Q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), this.t * 2); let i = 0;
    for (const c of this.world.containers) { if (i >= 40 || (c.searched && !c.loot.length)) continue; const x = c.x + c.w / 2, z = c.z + c.d / 2, b = c.b; if (Math.hypot(x - p.x, z - p.z) > 20) continue; if (!(p.x > b.x - 0.2 && p.x < b.x + b.w + 0.2 && p.z > b.z - 0.6 && p.z < b.z + b.d + 0.6)) continue; M.compose(new T.Vector3(x, 2.35 + Math.sin(this.t * 3 + x) * 0.12, z), Q, new T.Vector3(1, 1.3, 1)); this.marks.setMatrixAt(i++, M); }
    this.marks.count = i; this.marks.instanceMatrix.needsUpdate = true;
    const b = this.world.bunker, a = Math.atan2(b.x - p.x, b.z - p.z), far = Math.hypot(b.x - p.x, b.z - p.z); this.arrow.visible = far > 9; this.arrow.position.set(p.x + Math.sin(a) * 1.5, 0.2, p.z + Math.cos(a) * 1.5); this.arrow.rotation.y = a;
  }

  // ---------- 배낭과 물품 ----------
  add(id) { if (id === 'pack') { this.cap += PACK_BONUS; toast(`군용 배낭! 배낭 공간이 ${this.cap}칸이 됐어요`, 'good'); this.drawBag(); return true; } if (this.load() + ITEMS[id].size > this.cap) return false; this.bag.push(id); this.drawBag(); return true; }
  take(i) { const c = this.open, id = c?.loot[i]; if (!id) return false; if (!this.add(id)) { toast('배낭이 가득 찼어요. 벙커에 내려놓거나 덜어 내세요', 'bad'); sfx.no(); return false; } c.loot.splice(i, 1); sfx.take(); this.drawLoot(); return true; }
  takeAll() { const c = this.open; let i = 0; while (this.open === c && i < c.loot.length) { if (this.load() + ITEMS[c.loot[i]].size > this.cap) i++; else this.take(i); } if (this.open === c && c.loot.length) { toast('배낭이 가득 차서 다 담지 못했어요', 'bad'); sfx.no(); } }
  openLoot(c) { this.open = c; this.drawLoot(); } closeLoot() { this.open = null; this.$.loot.hidden = true; }
  drawLoot() {
    const c = this.open; if (!c?.loot.length) return this.closeLoot();
    this.$.loot.hidden = false; this.$.loot.innerHTML = `<h3>${c.name}</h3><div class="items">${c.loot.map((id, i) => `<button data-i="${i}"><i>${ITEMS[id].icon}</i><b>${ITEMS[id].name}</b><small>${ITEMS[id].size}칸 · ${ITEMS[id].use}</small></button>`).join('')}</div>`;
  }
  drawBag() {
    const L = this.load(), cnt = {}; for (const id of this.bag) cnt[id] = (cnt[id] || 0) + 1;
    this.$.bagN.textContent = `${L}/${this.cap}`; this.$.bagBar.style.width = `${L / this.cap * 100}%`; this.$.bagBtn.classList.toggle('full', L > this.cap - 1);
    const all = new Set([...this.bag, ...this.stash]), st = new Set(this.stash); this.$.check.innerHTML = ESSENTIAL.map(k => `<span class="${st.has(k) ? 'in' : all.has(k) ? 'has' : ''}" title="${ITEMS[k].name}">${ITEMS[k].icon}</span>`).join('');
    this.$.stash.textContent = `벙커 ${this.stash.length}개 · ${this.saved.length + 1}명`;
    if (!this.$.bag.hidden) this.$.bag.innerHTML = `<h3>배낭 ${L}/${this.cap}칸</h3>${Object.keys(cnt).length ? '' : '<p>비어 있어요. 건물에 들어가 노란 표시가 있는 곳을 뒤져 보세요.</p>'}<div class="items">${Object.entries(cnt).map(([id, n]) => `<div><i>${ITEMS[id].icon}</i><b>${ITEMS[id].name} ×${n}</b><small>${ITEMS[id].use}</small>${id === 'medkit' ? `<button data-use="${id}">치료</button>` : ''}<button data-drop="${id}">버리기</button></div>`).join('')}</div>`;
  }
  toggleBag() { this.$.bag.hidden = !this.$.bag.hidden; this.drawBag(); sfx.tap(); }

  // ---------- 화면 표시 ----------
  hud() {
    const r = el(`<div class="hud">
      <div class="timer"><small>핵폭발까지</small><b></b></div>
      <div class="vital"><div class="bar hp"><span></span><em>체력</em></div><div class="bar st"><span></span><em>달리기</em></div><div class="check"></div><div class="stash"></div></div>
      <canvas class="map" width="300" height="300"></canvas><div class="dist"></div>
      <div class="loot" hidden></div><div class="bag" hidden></div>
      <button class="act" hidden><kbd>E</kbd><span></span><i></i></button>
      <div class="pad"><button class="shove" aria-label="밀치기">✋<small>밀치기</small></button><button class="bagb"><span>🎒</span><small></small><i><u></u></i></button></div>
      <div class="hurt"></div></div>`);
    const q = s => r.querySelector(s); this.$ = { root: r, timer: q('.timer'), time: q('.timer b'), hp: q('.hp span'), st: q('.st span'), check: q('.check'), stash: q('.stash'), map: q('.map'), dist: q('.dist'), loot: q('.loot'), bag: q('.bag'), act: q('.act'), actT: q('.act span'), prog: q('.act i'), bagBtn: q('.bagb'), bagN: q('.bagb small'), bagBar: q('.bagb u'), hurt: q('.hurt') };
    document.getElementById('ui').append(r);
    const tap = (b, k) => b.addEventListener('pointerdown', e => { e.preventDefault(); this.input.press(k); }); tap(this.$.act, 'act'); tap(q('.shove'), 'shove'); tap(this.$.bagBtn, 'bag');
    this.$.loot.onclick = e => { const b = e.target.closest('[data-i]'); if (b) this.take(+b.dataset.i); };
    this.$.bag.onclick = e => { const d = e.target.dataset; if (d.use) { if (this.p.hp >= 100) return toast('체력이 가득해요'); this.bag.splice(this.bag.indexOf(d.use), 1); this.p.hp = Math.min(100, this.p.hp + 60); toast('구급상자로 치료했어요', 'good'); sfx.take(); this.drawBag(); } if (d.drop) { this.bag.splice(this.bag.indexOf(d.drop), 1); sfx.rustle(); this.drawBag(); } };
    // 지도 밑그림
    const m = this.mapBase = document.createElement('canvas'); m.width = m.height = 300; const x = m.getContext('2d'), k = 300 / SIZE; x.fillStyle = '#4a433d'; x.fillRect(0, 0, 300, 300);
    for (const c of this.world.blocks) { x.fillStyle = c.kind === 'park' ? '#5b6d3a' : '#736a5d'; x.fillRect(c.x * k, c.z * k, 28 * k, 28 * k); }
    for (const b of this.world.buildings) { x.fillStyle = { mart: '#e2574a', pharm: '#43b077', army: '#a8b36a', tool: '#e0903a', house: '#e8d3ae', tower: '#564e47' }[b.type]; x.fillRect(b.x * k, b.z * k, b.w * k, b.d * k); }
    x.font = '17px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (const b of this.world.buildings) { const t = { mart: '🛒', pharm: '💊', army: '🎖️', tool: '🔧' }[b.type]; if (t) x.fillText(t, (b.x + b.w / 2) * k, (b.z + b.d / 2) * k); }
    this.drawBag();
  }
  hudTick(dt) {
    const s = Math.ceil(this.time); this.$.hp.style.width = this.p.hp + '%'; this.$.st.style.width = this.p.st + '%';
    if (s !== this.sec) {
      this.sec = s; this.$.time.textContent = mmss(s); this.$.timer.classList.toggle('hot', s <= 60); const b = this.world.bunker; this.$.dist.textContent = `벙커 ${Math.round(Math.hypot(b.x - this.p.x, b.z - this.p.z))}m`;
      if (s === 300 && this.diff.min > 5) toast('5분 남았어요!', 'bad'); if (s === 60) toast('1분 남았어요! 벙커로 뛰세요!', 'bad'); if (s === 20) toast('벙커 문이 곧 닫혀요!', 'bad');
      if (s <= 10) sfx.tick(); if (s % (s < 60 ? 4 : 30) === 0) sfx.siren();
    }
    this.mapT = (this.mapT || 0) - dt; if (this.mapT > 0) return; this.mapT = 0.12;
    const x = this.$.map.getContext('2d'), k = 300 / SIZE, dot = (px, pz, c, r) => { x.fillStyle = c; x.beginPath(); x.arc(px * k, pz * k, r, 0, 7); x.fill(); };
    x.drawImage(this.mapBase, 0, 0); for (const n of this.npcs) if (n.kind === 'friend') dot(n.x, n.z, '#7dffb0', 7); else if (n.kind === 'raider' && Math.hypot(n.x - this.p.x, n.z - this.p.z) < 30) dot(n.x, n.z, '#ff3a2a', 7);
    const b = this.world.bunker; dot(b.x, b.z, '#231a12', 15); dot(b.x, b.z, '#ffc93c', 12); dot(this.p.x, this.p.z, '#1a1614', 11); dot(this.p.x, this.p.z, '#ffffff', 8);
  }
  finish(how) {
    if (this.done) return; this.done = true; if (how === 'safe') { this.stash.push(...this.bag); for (const n of this.npcs) if (n.follow && Math.hypot(n.x - this.p.x, n.z - this.p.z) < 12) this.saved.push(n.role); }
    this.$.root.remove(); this.onEnd(how, { stash: this.stash, saved: this.saved });
  }
  dispose() { this.$.root.remove(); dispose(this.root); this.root.removeFromParent(); }
}
