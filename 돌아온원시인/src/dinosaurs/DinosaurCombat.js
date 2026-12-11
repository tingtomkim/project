import * as THREE from 'three';
import { Geo, mesh } from '../core/Geo.js';
import { sign, rand, clamp } from '../core/util.js';
import { sfx } from '../audio/SoundManager.js';

/**
 * 공룡 공격 패턴.
 *  일반: 돌진(뿔을 낮추고 준비 → 질주) / 박치기(가까울 때)
 *  보스: 돌진 · 발구르기(땅을 타고 퍼지는 충격파: 점프로 피한다) · 포효(하늘에서 바위가 떨어진다)
 */
const BOSS_PLAN = ['charge', 'stomp', 'charge', 'roar', 'stomp', 'charge'];

export function startAttack(d) {
  const p = d.game.player, dist = Math.abs((p.riding ? p.riding.x : p.x) - d.x);
  let kind = dist < d.hw + 1.0 ? 'bite' : 'charge';
  if (d.boss) { d.plan = ((d.plan ?? -1) + 1) % BOSS_PLAN.length; kind = BOSS_PLAN[d.plan]; if (kind === 'charge' && dist < d.hw + 0.8) kind = 'stomp'; }
  d.attackKind = kind; d.hitDone = false; d.attackP = 0;
  d.face = sign((p.riding ? p.riding.x : p.x) - d.x);
  if (kind === 'charge') d.set('windup');
  else if (kind === 'bite') d.set('bite');
  else if (kind === 'stomp') d.set('stomp');
  else if (kind === 'roar') { d.set('roar'); sfx('roarBig'); d.game.cam.shake(0.5, 1.0); }
}

export function updateAttack(d, dt) {
  const g = d.game, p = g.player, rage = d.boss && d.hp <= d.maxHp / 2 ? 1.35 : 1;
  const tx = p.riding ? p.riding.x : p.x;
  switch (d.state) {
    case 'windup': {
      const T = (d.boss ? 0.75 : d.gradeIdx === 0 ? 0.5 : 0.62) / rage;
      d.vx = 0; d.face = sign(tx - d.x);
      if (Math.random() < 0.4) g.fx.dust(d.x - d.face * d.hw * 0.6, d.y, 0.3, 1, 0xc9b48a);
      if (d.t > T) { d.set('charge'); sfx('charge'); d.chargeDir = d.face; }
      break;
    }
    case 'charge': {
      const T = d.boss ? 1.1 : 0.8;
      d.vx = d.chargeDir * d.st.speed * 2.7 * rage; d.face = d.chargeDir;
      if (Math.random() < 0.6) g.fx.dust(d.x - d.face * d.hw, d.y, 0.3, 1);
      if (d.t > 0.12 && Math.random() < 0.15) sfx('stepBig');
      // 상자는 부수며 지나간다
      g.items.hitBreakables(d.x + d.face * d.hw, d.y + 0.8, 0.4, 2, d.face, 'dino');
      const blocked = Math.abs(d.vx) < 0.1 || g.world.ledgeAhead(d.x, d.y, d.face, d.hw + 0.3);
      if (blocked) { d.vx = 0; if (d.boss) { g.cam.shake(0.5, 0.4); sfx('boulder'); spawnRocks(d, 3); } }
      if (d.t > T || blocked) { d.set('recover'); d.vx *= 0.3; }
      break;
    }
    case 'recover':
      d.vx *= 0.9;
      if (d.t > (d.boss ? 0.6 : 0.8) / rage) { d.cool = d.st.cooldown / rage + rand(0, 0.6); d.set('chase'); }
      break;
    case 'bite': {
      d.attackP = clamp(d.t / 0.6, 0, 1); d.vx *= 0.8;
      if (!d.hitDone && d.t > 0.3) {
        d.hitDone = true; sfx('swing');
        const reach = d.hw + d.st.range * 0.6;
        if (Math.abs(tx - d.x) < reach && sign(tx - d.x) === d.face) g.hurtPlayer(d.st.attack, d.x, d);
      }
      if (d.t > 0.65) { d.cool = d.st.cooldown + rand(0, 0.5); d.set('chase'); }
      break;
    }
    case 'stomp': {
      const T = 1.2 / rage; d.attackP = clamp(d.t / T, 0, 1); d.vx = 0;
      if (!d.hitDone && d.attackP > 0.72) {
        d.hitDone = true; g.cam.shake(0.8, 0.5); sfx('boulder'); g.fx.dust(d.x, d.y, 0.5, 20, 0xc9b48a);
        for (const dir of [-1, 1]) spawnWave(d, dir, rage);
        g.hud?.hint('wave', '충격파가 와요! 점프로 피해요');
      }
      if (d.t > T) { d.cool = 0.8 / rage; d.set('chase'); }
      break;
    }
    case 'roar': {
      d.vx = 0;
      if (d.t > 0.5 && !d.hitDone) { d.hitDone = true; spawnRocks(d, d.hp <= d.maxHp / 2 ? 6 : 4); }
      if (d.t > 1.3) { d.cool = 1; d.set('chase'); }
      break;
    }
  }
}

/* ── 보스가 만드는 위험물: 충격파, 떨어지는 바위 ── */
let waveGeo = null, rockGeo = null, shadowGeo = null;
function spawnWave(d, dir, rage) {
  const g = d.game;
  if (!waveGeo) { const q = new Geo(); for (let i = 0; i < 5; i++) q.cone(0.28, 0.7 + (i % 2) * 0.3, 0xc9a77a, 0, 0.3, (i - 2) * 0.45, 0, 0, 0, 5); waveGeo = q.build(); }
  const m = mesh(waveGeo); g.scene.add(m);
  g.dinos.hazards.push({ type: 'wave', x: d.x + dir * d.hw, y: d.y, dir, speed: 9 * rage, life: 2.2, m, done: false });
}
function spawnRocks(d, n) {
  const g = d.game, p = g.player, px = p.riding ? p.riding.x : p.x;
  if (!rockGeo) { const q = new Geo(); q.rock(0.6, 0x8b8178, 0, 0, 0, 0.9).rock(0.3, 0x7a716a, 0.3, 0.3, 0.2, 0.9); rockGeo = q.build(); }
  if (!shadowGeo) shadowGeo = new THREE.CircleGeometry(0.8, 16).rotateX(-Math.PI / 2);
  for (let i = 0; i < n; i++) {
    const x = clamp(px + (i === 0 ? 0 : rand(-7, 7)), d.home.range[0] - 4, d.home.range[1] + 4), gy = g.world.groundBelow(x, 30);
    const m = mesh(rockGeo); m.position.set(x, gy + 16 + i * 2, 0); g.scene.add(m);
    const sh = new THREE.Mesh(shadowGeo, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2, depthWrite: false }));
    sh.position.set(x, gy + 0.05, 0); g.scene.add(sh);
    g.dinos.hazards.push({ type: 'rock', x, y: gy + 16 + i * 2, gy, vy: 0, delay: 0.4 + i * 0.25, m, sh, life: 6 });
  }
}
export function updateHazards(g, dt) {
  const p = g.player, list = g.dinos.hazards;
  for (const h of list) {
    h.life -= dt;
    if (h.type === 'wave') {
      h.x += h.dir * h.speed * dt;
      const gy = g.world.groundBelow(h.x, h.y + 1); if (gy < h.y - 0.6) h.life = 0;
      h.m.position.set(h.x, gy, 0); h.m.scale.y = 0.8 + Math.sin(h.life * 30) * 0.2;
      if (Math.random() < 0.6) g.fx.dust(h.x, gy, 0.5, 1, 0xc9a77a);
      const body = p.riding ?? p;
      if (!h.done && Math.abs(body.x - h.x) < 0.7 && body.y < gy + 0.55) { h.done = true; g.hurtPlayer(1, h.x - h.dir, null); }
    } else if (h.type === 'rock') {
      h.delay -= dt; h.sh.scale.setScalar(clamp(1.4 - (h.y - h.gy) / 16, 0.3, 1.3)); h.sh.material.opacity = 0.15 + (1 - (h.y - h.gy) / 18) * 0.3;
      if (h.delay > 0) continue;
      h.vy -= 30 * dt; h.y += h.vy * dt; h.m.position.y = h.y; h.m.rotation.x += dt * 3;
      if (h.y <= h.gy + 0.4) {
        h.life = 0; g.fx.chips(h.x, h.gy + 0.4, 0.3, 0x8b8178, 12, 6); g.fx.dust(h.x, h.gy, 0.3, 6); sfx('hitStone'); g.cam.shake(0.2, 0.15);
        const body = p.riding ?? p;
        if (Math.abs(body.x - h.x) < 1.0 + (p.riding ? p.riding.hw * 0.5 : 0) && body.y < h.gy + 2.5) g.hurtPlayer(1, h.x, null);
        // 떨어진 자리에 돌멩이 (다시 던질 수 있다)
        if (Math.random() < 0.5) g.items.spawnStone(h.x, h.gy + 1);
      }
    }
    if (h.life <= 0) { g.scene.remove(h.m); if (h.sh) g.scene.remove(h.sh); }
  }
  g.dinos.hazards = list.filter((h) => h.life > 0);
}
export function clearHazards(g) { for (const h of g.dinos.hazards) { g.scene.remove(h.m); if (h.sh) g.scene.remove(h.sh); } g.dinos.hazards = []; }
