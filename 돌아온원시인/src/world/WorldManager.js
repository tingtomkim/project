import * as THREE from 'three';
import { Platform, Solid } from './Platform.js';
import { Checkpoint } from './Checkpoint.js';
import { Environment } from './Environment.js';
import { Geo, mesh } from '../core/Geo.js';

/**
 * 월드: 발판·막는 바위·물·덩굴·체크포인트를 만들고 2.5D 충돌을 처리한다.
 * 몸(body)은 { x, y(발 높이), vx, vy, hw(반폭), hh(키), onGround, ground, dropT } 모양이면
 * 플레이어·공룡·튕겨 나간 음식 모두 같은 move() 로 움직인다.
 */
export class WorldManager {
  constructor(game, data) {
    this.game = game; this.data = data; this.t = 0;
    this.platforms = []; this.solids = []; this.checkpoints = []; this.signs = [];
    this.water = data.water; this.vines = data.vines; this.sections = data.sections;
  }
  build() {
    const s = this.game.scene, d = this.data;
    for (const [x0, x1, top, style] of d.ground) this.platforms.push(new Platform({ x0, x1, top, style: style ?? 'grass', kind: 'ground' }));
    for (const [x0, x1, top, kind, style] of d.ledges) this.platforms.push(new Platform({ x0, x1, top, oneWay: true, kind, style: style ?? 'rock' }));
    for (const [x0, x1, top, amp, period] of d.logs) this.platforms.push(new Platform({ x0, x1, top, oneWay: true, kind: 'log', move: { amp, period, phase: x0 } }));
    if (d.ceiling) this.platforms.push(new Platform({ x0: d.ceiling.x0, x1: d.ceiling.x1, top: 60, bottom: d.ceiling.y, kind: 'ceiling' }));
    for (const p of this.platforms) p.build(s);
    for (const o of d.solids) { const q = new Solid(o); q.build(s); this.solids.push(q); }
    d.checkpoints.forEach((x, i) => { const c = new Checkpoint(i, x, this.groundBelow(x, 50)); c.build(s); this.checkpoints.push(c); });
    for (const v of this.vines) this.buildVine(v);
    for (const sg of d.signs) this.buildSign(sg);
    this.env = new Environment(this.game, this);
    this.env.build();
  }
  buildVine(v) {
    const g = new Geo();
    for (let y = v.y0; y < v.y1 + 0.6; y += 0.35) {
      g.cyl(0.05, 0.05, 0.4, 0x3f7a28, v.x + Math.sin(y * 2) * 0.05, y, 0.15, 0, 0, Math.sin(y * 3) * 0.15, 5);
      if (Math.round(y * 3) % 2) g.ball(0.16, 0.08, 0.12, 0x5fae3e, v.x + (Math.round(y * 7) % 2 ? 0.15 : -0.15), y, 0.2, 0, 0, 0.5);
    }
    g.ball(0.8, 0.4, 0.6, 0x4f9a3a, v.x, v.y1 + 0.6, 0);
    this.game.scene.add(mesh(g));
  }
  buildSign(sg) {
    const y = this.groundBelow(sg.x, 50), g = new Geo();
    g.cyl(0.08, 0.1, 1.5, 0x6e4524, sg.x, y + 0.75, -0.6).box(2.4, 1.1, 0.12, 0xa8794a, sg.x, y + 1.6, -0.6, 0, 0, 0.03, 0.2);
    this.game.scene.add(mesh(g));
    // 글자는 캔버스 텍스처
    const c = document.createElement('canvas'); c.width = 512; c.height = 234; const x = c.getContext('2d');
    x.fillStyle = '#f3e2c0'; x.fillRect(0, 0, 512, 234); x.fillStyle = '#4a2c14'; x.font = '34px Jua, "Malgun Gothic", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const lines = sg.text.split('\n'); lines.forEach((l, i) => x.fillText(l, 256, 117 + (i - (lines.length - 1) / 2) * 46, 490));
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.0), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    m.position.set(sg.x, y + 1.6, -0.53); this.game.scene.add(m);
    // 폰트가 늦게 로드되면 다시 그린다
    document.fonts?.ready.then(() => { x.fillStyle = '#f3e2c0'; x.fillRect(0, 0, 512, 234); x.fillStyle = '#4a2c14'; x.font = '34px Jua, "Malgun Gothic", sans-serif'; lines.forEach((l, i) => x.fillText(l, 256, 117 + (i - (lines.length - 1) / 2) * 46, 490)); tex.needsUpdate = true; });
  }

  update(dt) {
    this.t += dt;
    for (const p of this.platforms) p.update(this.t);
    for (const s of this.solids) s.update(dt);
    this.env.update(dt);
  }
  section(x) { return this.sections.find((s) => x >= s.x0 && x < s.x1) ?? this.sections[this.sections.length - 1]; }
  sectionIndex(x) { const i = this.sections.findIndex((s) => x >= s.x0 && x < s.x1); return i < 0 ? this.sections.length - 1 : i; }
  get length() { return this.data.bounds[1] - this.data.bounds[0]; }

  /** x 위치에서 y 아래로 가장 높은 발판 윗면 (없으면 -99) */
  groundBelow(x, y = 99, oneWay = true) {
    let best = -99;
    for (const p of this.platforms) {
      if (p.kind === 'ceiling' || (!oneWay && p.oneWay)) continue;
      if (x >= p.x0 && x <= p.x1 && p.top <= y + 0.1 && p.top > best) best = p.top;
    }
    for (const s of this.solids) if (s.alive && x >= s.x0 && x <= s.x1 && s.y1 <= y + 0.1 && s.y1 > best) best = s.y1;
    return best;
  }
  /** 점이 단단한 곳(땅 속·바위 속) 안에 있는가 */
  solidAt(x, y) {
    for (const p of this.platforms) if (!p.oneWay && x > p.x0 && x < p.x1 && y < p.top && y > p.bottom) return true;
    for (const s of this.solids) if (s.alive && x > s.x0 && x < s.x1 && y > s.y0 && y < s.y1) return true;
    return false;
  }
  inWater(x, y) { return this.water.find((w) => x > w.x0 && x < w.x1 && y < w.y + 0.2) ?? null; }
  vineAt(x, y) { return this.vines.find((v) => Math.abs(v.x - x) < 0.7 && y >= v.y0 - 0.2 && y <= v.y1) ?? null; }

  /** 2.5D 충돌 이동. 반환: 부딪힌 벽(바위) */
  move(b, dt, opts = {}) {
    const step = opts.step ?? 0.45;
    if (b.onGround && b.ground?.dx) b.x += b.ground.dx; // 움직이는 통나무에 실려 간다
    const px = b.x, py = b.y; let hitWall = null;
    // ── 가로
    b.x += b.vx * dt;
    const [L, R] = this.data.bounds;
    if (b.x - b.hw < L) { b.x = L + b.hw; b.vx = 0; hitWall = 'bound'; }
    if (b.x + b.hw > R) { b.x = R - b.hw; b.vx = 0; hitWall = 'bound'; }
    for (const p of this.platforms) {
      if (p.oneWay) continue;
      if (b.x + b.hw <= p.x0 || b.x - b.hw >= p.x1 || b.y >= p.top - 0.02 || b.y + b.hh <= p.bottom) continue;
      if (p.kind !== 'ceiling' && b.onGround && p.top - b.y <= step) { b.y = p.top; continue; } // 낮은 턱은 저절로 올라간다
      if (px <= b.x) b.x = p.x0 - b.hw - 0.001; else b.x = p.x1 + b.hw + 0.001;
      b.vx = 0; hitWall = hitWall ?? p;
    }
    for (const s of this.solids) {
      if (!s.alive || b.x + b.hw <= s.x0 || b.x - b.hw >= s.x1 || b.y >= s.y1 - 0.02 || b.y + b.hh <= s.y0) continue;
      if (px <= b.x) b.x = s.x0 - b.hw - 0.001; else b.x = s.x1 + b.hw + 0.001;
      b.vx = 0; hitWall = s;
    }
    // ── 세로
    b.y += b.vy * dt; b.onGround = false; b.ground = null;
    if (b.vy <= 0) {
      let top = -Infinity, hit = null;
      const half = b.hw * 0.7;
      for (const p of this.platforms) {
        if (p.kind === 'ceiling') continue;
        if (b.x + half < p.x0 || b.x - half > p.x1) continue;
        if (p.oneWay && (b.dropT > 0 || opts.noOneWay)) continue;
        if (py >= p.top - 0.05 && b.y <= p.top && p.top > top) { top = p.top; hit = p; }
      }
      for (const s of this.solids) {
        if (!s.alive || b.x + half < s.x0 || b.x - half > s.x1) continue;
        if (py >= s.y1 - 0.05 && b.y <= s.y1 && s.y1 > top) { top = s.y1; hit = s; }
      }
      if (hit) { b.y = top; b.vy = 0; b.onGround = true; b.ground = hit; }
    } else {
      for (const p of this.platforms) {
        if (p.oneWay || b.x + b.hw * 0.6 < p.x0 || b.x - b.hw * 0.6 > p.x1) continue;
        if (b.y + b.hh > p.bottom && py + b.hh <= p.bottom + 0.05) { b.y = p.bottom - b.hh; b.vy = 0; }
      }
      for (const s of this.solids) {
        if (!s.alive || b.x + b.hw * 0.6 < s.x0 || b.x - b.hw * 0.6 > s.x1) continue;
        if (b.y + b.hh > s.y0 && py + b.hh <= s.y0 + 0.05) { b.y = s.y0 - b.hh; b.vy = 0; }
      }
    }
    if (b.dropT > 0) b.dropT -= dt;
    return hitWall;
  }
  /** 바로 앞(dir 방향)이 낭떠러지인가 — 공룡이 떨어지지 않게 */
  ledgeAhead(x, y, dir, dist = 1.2) {
    const g = this.groundBelow(x + dir * dist, y + 0.5);
    return g < y - 1.2;
  }
}
