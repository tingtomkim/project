import { STAGES } from './stages.js';
import * as THREE from 'three';
import { Geo, mesh, glowMat } from '../core/Geo.js';
import { CavemanModel } from '../player/CavemanModel.js';
import { foodModel } from '../items/Food.js';
import { seeded, damp, rand } from '../core/util.js';
import { sfx } from '../audio/SoundManager.js';
import { playMusic } from '../core/AudioManager.js';
import { save, persist } from '../core/SaveManager.js';

/**
 * 최종 목적지: 아내와 아기가 기다리는 동굴 (따뜻한 모닥불).
 * 도착하면 엔딩 컷신: 카메라가 가족을 비춤 → 아내가 발견하고 달려옴 → 아기가 웃음
 *  → 모은 음식을 바구니에 전달 → 음식 양에 따라 다른 가족 반응 → 엔딩 화면
 */
export const ENDINGS = [
  { id: 'C', min: 0, title: '무사히 돌아왔어요', line: '배는 조금 고프지만… 당신이 돌아와서 다행이에요!', mood: 'hug' },
  { id: 'B', min: 15, title: '맛있는 저녁 잔치', line: '이렇게 많이! 오늘 밤은 잔치를 열어요!', mood: 'cheer' },
  { id: 'A', min: 45, title: '최고의 사냥꾼 축제', line: '세상에서 제일 멋진 사냥꾼! 온 가족이 춤을 춰요!', mood: 'party' },
];
export const endingFor = (score) => [...ENDINGS].reverse().find((e) => score >= e.min);

export class FamilyCave {
  constructor(game, data) { this.game = game; this.d = data; this.t = 0; this.scene = null; this.flying = []; }
  build() {
    const s = this.game.scene, d = this.d, r = seeded(777), g = new Geo(), x0 = 384, x1 = 404;
    // 동굴: 뒷벽, 양옆 바위 아치, 위 처마
    g.box(x1 - x0 + 2, 10, 2, 0x5b4a40, (x0 + x1) / 2, 4, -5.5, 0, 0, 0, 0.05);
    for (let y = 0; y < 9; y += 1.3) { g.rock(1.5 + r() * 0.6, 0x6f6259, x0 - 0.5 + r() * 0.6, y + 0.6, -2 + r(), 1); g.rock(1.4 + r() * 0.6, 0x6f6259, x1 + 0.3, y + 0.6, -2 + r(), 1); }
    for (let x = x0; x <= x1; x += 1.6) g.rock(1.4 + r() * 0.7, 0x6f6259, x, 8.2 + r() * 0.8, -2.5 + r() * 1.5, 0.8);
    for (let x = x0 + 1; x < x1; x += 1.3) g.cone(0.25, 0.8 + r() * 0.8, 0x5b4a40, x, 7.6, -3 + r() * 2, Math.PI, 0, 0, 5);
    // 바닥 장식: 나뭇잎 침대, 뼈, 가죽, 물동이
    g.box(3.2, 0.25, 1.6, 0x6a994e, 399.5, 0.12, -3.2, 0, 0, 0, 0.4); for (let i = 0; i < 8; i++) g.ball(0.4, 0.12, 0.3, 0x8ac926, 398.2 + i * 0.38, 0.3, -3.2 + (i % 2) * 0.3);
    g.box(1.6, 1.2, 0.05, 0xc79a62, 402, 2.4, -4.4, 0, 0, 0.1, 0.4).cyl(0.04, 0.04, 2, 0x5e3b1c, 402, 3.05, -4.35, 0, 0, Math.PI / 2);
    g.cyl(0.35, 0.28, 0.5, 0x9c6b3c, 401.2, 0.25, -2.8).cyl(0.36, 0.36, 0.04, 0x4fa3d1, 401.2, 0.48, -2.8);
    // 음식 바구니
    g.cyl(0.7, 0.5, 0.6, 0xb08850, 392.6, 0.3, 0.2, 0, 0, 0, 12).torus(0.7, 0.06, 0x8a6236, 392.6, 0.6, 0.2, Math.PI / 2, 0, 0);
    this.basket = { x: 392.6, y: 0.7, z: 0.2 };
    // 모닥불
    const fx = d.fire;
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.rock(0.22, 0x7a716a, fx + Math.cos(a) * 0.6, 0.12, -1.6 + Math.sin(a) * 0.6, 0.7); }
    for (let i = 0; i < 4; i++) g.cyl(0.08, 0.08, 1.1, 0x5e3b1c, fx, 0.25, -1.6, 0, (i / 4) * Math.PI, 1.2, 6);
    const cm = mesh(g); s.add(cm);
    // 동굴 벽화 (손바닥·공룡·사냥꾼)
    const pc = document.createElement('canvas'); pc.width = 512; pc.height = 256; const x = pc.getContext('2d');
    x.fillStyle = 'rgba(0,0,0,0)'; x.fillRect(0, 0, 512, 256); x.fillStyle = '#c2552f'; x.strokeStyle = '#c2552f'; x.lineWidth = 7; x.lineCap = 'round';
    for (const [hx, hy] of [[60, 80], [110, 60], [460, 90]]) { x.beginPath(); x.arc(hx, hy + 20, 18, 0, 7); x.fill(); for (let f = 0; f < 5; f++) { x.beginPath(); x.moveTo(hx, hy + 15); x.lineTo(hx + (f - 2) * 11, hy - 15 + Math.abs(f - 2) * 5); x.stroke(); } }
    x.beginPath(); x.ellipse(260, 140, 60, 30, 0, 0, 7); x.fill(); x.fillRect(215, 150, 10, 40); x.fillRect(295, 150, 10, 40); x.fillRect(240, 155, 10, 35); x.fillRect(275, 155, 10, 35);
    x.beginPath(); x.moveTo(318, 130); x.lineTo(345, 105); x.stroke(); x.beginPath(); x.moveTo(200, 140); x.lineTo(165, 150); x.stroke();
    for (const sx of [380, 410]) { x.beginPath(); x.arc(sx, 120, 9, 0, 7); x.fill(); x.beginPath(); x.moveTo(sx, 130); x.lineTo(sx, 170); x.moveTo(sx, 170); x.lineTo(sx - 12, 195); x.moveTo(sx, 170); x.lineTo(sx + 12, 195); x.moveTo(sx - 15, 145); x.lineTo(sx + 15, 145); x.stroke(); }
    const tex = new THREE.CanvasTexture(pc); tex.colorSpace = THREE.SRGBColorSpace;
    const art = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), new THREE.MeshLambertMaterial({ map: tex, transparent: true }));
    art.position.set(395, 3.6, -4.45); s.add(art);
    // 불꽃 + 따뜻한 조명
    const fl = new Geo(); fl.cone(0.4, 1.1, 0xff8f00, 0, 0.55, 0).cone(0.26, 0.8, 0xffd166, 0.05, 0.45, 0.1).cone(0.2, 0.6, 0xff6d00, -0.2, 0.35, -0.05);
    this.flame = mesh(fl, glowMat, false); this.flame.position.set(fx, 0.2, -1.6); s.add(this.flame);
    this.light = new THREE.PointLight(0xff9a3c, 9, 14, 1.6); this.light.position.set(fx, 1.6, -0.6); this.light.castShadow = false; s.add(this.light);
    // 가족
    this.wife = new CavemanModel('woman'); this.wife.root.position.set(d.wife, 0, -0.6); this.wife.root.rotation.y = Math.PI / 2 + 0.6; s.add(this.wife.root);
    this.baby = new CavemanModel('baby'); this.baby.root.position.set(d.baby, 0, -0.9); this.baby.root.rotation.y = -0.4; s.add(this.baby.root);
    this.wifeState = 'idle'; this.babyState = 'sit'; this.wx = d.wife; this.wyaw = this.wife.root.rotation.y;
  }

  update(dt) {
    const g = this.game, fx = this.d.fire; this.t += dt;
    if (Math.abs(g.player.x - fx) > 60 && !this.scene) return;
    const f = 1 + Math.sin(this.t * 15) * 0.08 + Math.sin(this.t * 6.3) * 0.06;
    this.flame.scale.set(f, f * (1 + Math.sin(this.t * 9) * 0.12), f); this.light.intensity = 8 + Math.sin(this.t * 13) * 1.5;
    if (Math.random() < 0.7) g.fx.fire(fx, 0.5, -1.6, 1, 1.3);
    this.wife.root.position.x = this.wx; this.wife.root.rotation.y = this.wyaw;
    this.wife.update(dt, { state: this.wifeState, t: this.t, speed: this.wifeState === 'run' ? 1 : 0 });
    this.baby.update(dt, { state: this.babyState, t: this.t });
    if (!this.scene && g.player.x > this.d.trigger && !g.player.dead) this.start();
    if (this.scene) this.play(dt);
    for (const q of this.flying) {
      q.t += dt * 1.8; const k = Math.min(1, q.t);
      q.m.position.set(q.a.x + (this.basket.x - q.a.x) * k, q.a.y + (this.basket.y - q.a.y) * k + Math.sin(k * Math.PI) * 2.2, q.a.z + (this.basket.z - q.a.z) * k);
      q.m.rotation.y += dt * 8;
      if (k >= 1 && !q.done) { q.done = true; g.scene.remove(q.m); sfx('pickup'); g.fx.sparkle(this.basket.x, this.basket.y + 0.3, this.basket.z, 0xfff2a8, 2, 0.3); this.delivered++; g.hud?.ending?.count(this.delivered); }
    }
    this.flying = this.flying.filter((q) => !q.done);
  }

  /** 엔딩 컷신 시작 */
  start() {
    const g = this.game, p = g.player;
    if (p.riding) g.mount.dismount();
    this.scene = { t: 0, step: 0 }; g.cutscene = true; g.input.reset(); this.delivered = 0;
    this.list = p.inventory.familyList(); this.score = p.inventory.familyScore; this.end = endingFor(this.score);
    playMusic('family'); g.hud?.setCinematic(true); p.model.socket.visible = false;
  }
  play(dt) {
    const g = this.game, p = g.player, sc = this.scene, d = this.d; sc.t += dt;
    const cam = g.cam;
    // 1) 원시인이 동굴 입구로 걸어 들어온다
    p.autoWalk = p.x < 389 ? 3.2 : 0; p.face = 1;
    cam.cine = { pos: new THREE.Vector3(392.5, 2.6, 9.5), look: new THREE.Vector3(393.2, 1.2, -0.8), k: 1.6 };
    // 2) 아내가 발견 → 3) 달려옴 → 포옹
    if (sc.t > 1.2 && sc.step < 1) { sc.step = 1; g.hitfx.text(this.wx, 2.3, -0.6, '!', 'alert'); sfx('cheer'); this.wyaw = -Math.PI / 2; }
    if (sc.step >= 1 && sc.t > 1.8 && sc.step < 2) { this.wifeState = 'run'; this.wx = damp(this.wx, p.x + 0.9, 3, dt); this.wyaw = -Math.PI / 2; if (Math.abs(this.wx - (p.x + 0.9)) < 0.15) { sc.step = 2; sc.hug = sc.t; } }
    if (sc.step === 2) { this.wifeState = 'hug'; p.victory = false; p.forceState = 'hug'; this.babyState = 'cheer'; if (sc.t - sc.hug > 0.1 && !sc.baby) { sc.baby = true; sfx('baby'); g.hud?.say('아빠다! 꺄르르~'); } if (sc.t - sc.hug > 2.2) { sc.step = 3; sc.give = sc.t; } }
    // 4) 음식 전달: 원시인 → 바구니로 하나씩 날아간다
    if (sc.step === 3) {
      this.wifeState = 'idle'; this.wyaw = -Math.PI / 2 - 0.4;
      g.hud?.ending?.show(this.score, this.list.length);
      const n = Math.min(this.list.length, 40), every = Math.min(0.18, 3.2 / Math.max(1, n));
      const done = this.list.length === 0 ? true : sc.sent >= this.list.length;
      sc.sent = sc.sent ?? 0; sc.acc = (sc.acc ?? 0) + dt;
      while (sc.sent < this.list.length && sc.acc > every) {
        sc.acc -= every; const id = this.list[sc.sent++];
        if (this.flying.length < 40) { const m = foodModel(id); m.position.set(p.x, p.y + 1.4, 0); g.scene.add(m); this.flying.push({ m, a: { x: p.x, y: p.y + 1.4, z: 0 }, t: 0 }); }
        else this.delivered++;
      }
      if (done && this.flying.length === 0 && sc.t - sc.give > 1) { sc.step = 4; sc.react = sc.t; this.react(); }
    }
    // 5) 음식 양에 따른 반응 → 엔딩 화면
    if (sc.step === 4) {
      const mood = this.end.mood;
      this.wifeState = mood === 'hug' ? 'hug' : 'cheer'; this.babyState = mood === 'party' ? 'cheer' : 'sit'; p.forceState = mood === 'hug' ? 'hug' : 'victory';
      if (mood === 'party' && Math.random() < 0.25) { const c = [0xff4d6d, 0xffd166, 0x4cc9f0, 0x80ffdb][Math.floor(rand(0, 4))]; g.fx.hit(rand(386, 400), rand(4, 7), -1, [c, 0xffffff], 18, 5); }
      if (sc.t - sc.react > 4.5 && sc.step === 4) { sc.step = 5; this.finish(); }
    }
  }
  react() {
    const g = this.game;
    sfx(this.end.mood === 'hug' ? 'baby' : 'clear'); if (this.end.mood !== 'hug') setTimeout(() => sfx('cheer'), 600);
    g.hud?.say(this.end.line);
  }
  finish() {
    const g = this.game, e = this.end;
    save.cleared = (save.cleared ?? 0) + 1; save.bestFood = Math.max(save.bestFood ?? 0, this.score);
    // 스테이지 클리어: 다음 스테이지가 열린다
    const si = save.stage | 0, rk = { A: 3, B: 2, C: 1 };
    save.stageMax = Math.min(STAGES.length - 1, Math.max(save.stageMax | 0, si + 1));
    save.stageBest = save.stageBest ?? {}; if (!save.stageBest[si] || rk[e.id] > rk[save.stageBest[si]]) save.stageBest[si] = e.id;
    const rank = { A: 3, B: 2, C: 1 }; if (!save.bestEnding || rank[e.id] > rank[save.bestEnding]) save.bestEnding = e.id;
    save.lastEnding = { id: e.id, score: this.score, foods: this.list.length, time: g.playTime };
    persist();
    g.menu.ending(e, this.score, this.list.length);
  }
}
