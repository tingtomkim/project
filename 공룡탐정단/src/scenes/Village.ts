import * as THREE from 'three';
import { Geo, sharedMat, shade, toon } from '../core/geo';
import { TAU, rand } from '../core/util';
import { REGIONS, regionPos, tilePos, TILES } from '../data/board';

/** 마을 풍경 (정적인 부분은 지역마다 한 덩어리로 합쳐 그린다) */
export interface Village { group: THREE.Group; lava: THREE.Mesh; waters: THREE.Mesh[]; balloon: THREE.Group; fish: THREE.Group; flags: THREE.Mesh[]; smoke: [number, number, number]; fountain: [number, number] }

const mk = (g: Geo, x = 0, z = 0, ry = 0) => { const m = new THREE.Mesh(g.build(), sharedMat); m.position.set(x, 0, z); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; return m; };
function tree(g: Geo, x: number, z: number, s = 1, leaf = 0x4caf50, kind: 'round' | 'pine' | 'palm' = 'round') {
  if (kind === 'palm') {
    for (let i = 0; i < 5; i++) g.cyl(0.18 * s, 0.22 * s, 0.7 * s, i % 2 ? 0x9c6b3c : 0x8a5a30, x + i * 0.05 * s, 0.35 * s + i * 0.65 * s, z, 0, 0, -0.05);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.box(1.9 * s, 0.1, 0.55 * s, i % 2 ? leaf : shade(leaf, 0.15), x + 0.25 * s + Math.cos(a) * 0.8 * s, 3.4 * s, z + Math.sin(a) * 0.8 * s, 0, -a, -0.35, 0.3); }
    g.ball(0.18 * s, 0.18 * s, 0.18 * s, 0x6b4a2a, x + 0.3 * s, 3.2 * s, z + 0.2 * s);
    return;
  }
  g.cyl(0.2 * s, 0.28 * s, 1.4 * s, 0x8a5a30, x, 0.7 * s, z);
  if (kind === 'pine') for (let i = 0; i < 3; i++) g.cone((1.3 - i * 0.3) * s, 1.4 * s, shade(leaf, i * 0.08), x, 1.6 * s + i * 0.75 * s, z, 0, 0, 0, 7);
  else { g.ball(1.1 * s, 1 * s, 1.1 * s, leaf, x, 2.1 * s, z).ball(0.75 * s, 0.7 * s, 0.75 * s, shade(leaf, 0.12), x + 0.5 * s, 2.6 * s, z + 0.2 * s).ball(0.7 * s, 0.65 * s, 0.7 * s, shade(leaf, -0.08), x - 0.5 * s, 2.4 * s, z - 0.3 * s); }
}
const flower = (g: Geo, x: number, z: number, c: number) => { g.cyl(0.03, 0.03, 0.35, 0x3f8a3c, x, 0.18, z, 0, 0, 0, 4).ball(0.12, 0.08, 0.12, c, x, 0.38, z).ball(0.05, 0.05, 0.05, 0xffe14a, x, 0.43, z); };
const bush = (g: Geo, x: number, z: number, s = 1, c = 0x4fa846) => { g.ball(0.7 * s, 0.55 * s, 0.7 * s, c, x, 0.35 * s, z).ball(0.5 * s, 0.45 * s, 0.5 * s, shade(c, 0.12), x + 0.45 * s, 0.4 * s, z + 0.2 * s); };
const rock = (g: Geo, x: number, z: number, s = 1, c = 0xa59d94) => g.rock(0.7 * s, c, x, 0.3 * s, z, 0.7);
/** 지역 안의 점이 길(고리) 위에 있지 않은지 */
function free(cx: number, cz: number, x: number, z: number, pad = 2.2) {
  for (let t = 0; t < TILES; t++) { const [a, b] = tilePos(t); if (Math.hypot(cx + x - a, cz + z - b) < pad) return false; }
  return true;
}

export function buildVillage(theme: string): Village {
  const group = new THREE.Group(), sunset = theme === 'sunset';
  // 섬 모양 보드 (위는 잔디, 옆은 흙)
  const grass = sunset ? 0x8fc25a : 0x86d05a, base = new Geo().box(70, 3, 62, 0xb98a5a, 0, -1.6, 0, 0, 0, 0, 0.08).box(70.4, 0.5, 62.4, grass, 0, -0.2, 0, 0, 0, 0, 0.3);
  for (let i = 0; i < 70; i++) { const x = rand(-33, 33), z = rand(-29, 29); base.cyl(rand(0.8, 2.2), rand(0.8, 2.2), 0.06, i % 2 ? shade(grass, 0.1) : shade(grass, -0.07), x, 0.06, z, 0, 0, 0, 10); }
  const ground = mk(base); ground.castShadow = false; group.add(ground);
  // 길 아래 흙길
  const road = new Geo(); for (let t = 0; t < TILES; t++) { const [x, z] = tilePos(t), [x2, z2] = tilePos(t + 1); road.box(Math.hypot(x2 - x, z2 - z) + 1.2, 0.08, 2.6, 0xe8d3a0, (x + x2) / 2, 0.05, (z + z2) / 2, 0, -Math.atan2(z2 - z, x2 - x), 0, 0); }
  const rm = mk(road); rm.castShadow = false; group.add(rm);

  const deco = new Geo(), waters: THREE.Mesh[] = [], flags: THREE.Mesh[] = [];
  const waterMat = toon({ color: 0x3fc6c9, vertexColors: false, transparent: true, opacity: 0.9 });
  const at = (r: number) => regionPos(r);
  const put = (r: number, f: (x: number, z: number) => void) => { const [cx, cz] = at(r); f(cx, cz); };
  let lava!: THREE.Mesh, smoke: [number, number, number] = [0, 0, 0], fountain: [number, number] = [0, 0];

  // 0 광장: 분수, 벤치, 꽃밭, 가로등
  put(0, (x, z) => {
    deco.cyl(2.3, 2.5, 0.6, 0xd9d2c4, x, 0.3, z, 0, 0, 0, 18).cyl(0.35, 0.45, 1.6, 0xcfc6b6, x, 1, z).cyl(1, 0.6, 0.35, 0xd9d2c4, x, 1.8, z, 0, 0, 0, 14).ball(0.3, 0.4, 0.3, 0x7fe0f0, x, 2.2, z);
    const w = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.1, 20), waterMat); w.position.set(x, 0.62, z); group.add(w); waters.push(w); fountain = [x, z];
    for (const s of [-1, 1]) { deco.box(2, 0.15, 0.6, 0xb07a44, x + s * 4.2, 0.55, z + 2.2).box(2, 0.6, 0.12, 0xb07a44, x + s * 4.2, 0.85, z + 2.5); for (const q of [-0.8, 0.8]) deco.box(0.12, 0.5, 0.5, 0x5b4a3a, x + s * 4.2 + q, 0.25, z + 2.2); }
    for (const s of [-1, 1]) { deco.cyl(0.08, 0.1, 2.6, 0x3a4a5a, x + s * 3.2, 1.3, z - 2.5).ball(0.3, 0.3, 0.3, sunset ? 0xffb347 : 0xfff2b0, x + s * 3.2, 2.7, z - 2.5); }
    for (let i = 0; i < 26; i++) { const a = rand(0, TAU), r = rand(3, 6.5), fx = Math.cos(a) * r, fz = Math.sin(a) * r; if (free(x, z, fx, fz)) flower(deco, x + fx, z + fz, [0xff6b8a, 0xffd23a, 0xb98aff, 0xffffff][i % 4]); }
  });
  // 1 정글: 야자수, 덤불, 바나나
  put(1, (x, z) => {
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.3, r = 2.5 + (i % 3) * 1.6, px = Math.cos(a) * r, pz = Math.sin(a) * r; if (free(x, z, px, pz, 2.6)) tree(deco, x + px, z + pz, rand(0.9, 1.25), i % 2 ? 0x2f9e44 : 0x3cb043, i % 3 ? 'palm' : 'round'); }
    for (let i = 0; i < 8; i++) { const a = rand(0, TAU), r = rand(1, 5.5); if (free(x, z, Math.cos(a) * r, Math.sin(a) * r)) bush(deco, x + Math.cos(a) * r, z + Math.sin(a) * r, rand(0.7, 1.1), 0x2f9e44); }
    for (let i = 0; i < 4; i++) deco.box(0.14, 0.4, 0.14, 0xffd84a, x - 1 + i * 0.18, 0.3, z - 0.6, 0, 0, 0.4, 0.5);
  });
  // 2 화산: 산, 용암, 바위
  put(2, (x, z) => {
    deco.cone(5.5, 6.5, 0x9a6a50, x - 2, 3.25, z, 0, 0, 0, 10).cone(4.2, 5.6, 0xae7a5c, x - 1.6, 2.8, z + 0.6, 0, 0.4, 0, 9);
    for (let i = 0; i < 4; i++) deco.box(0.6, 0.1, 1.6, 0xff8a3a, x - 0.5 + i * 0.3, 2.6 - i * 0.6, z + 1.3 + i * 0.9, 0.5, 0, 0);
    for (let i = 0; i < 7; i++) { const a = rand(0, TAU), r = rand(3.5, 6); if (free(x, z, Math.cos(a) * r, Math.sin(a) * r)) rock(deco, x + Math.cos(a) * r, z + Math.sin(a) * r, rand(0.6, 1.3), 0x6e5a52); }
    lava = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.3, 0.3, 12), new THREE.MeshBasicMaterial({ color: 0xff7a2f })); lava.position.set(x - 2, 6.2, z); group.add(lava);
    smoke = [x - 2, 6.6, z];
  });
  // 3 협곡: 줄무늬 바위 기둥
  put(3, (x, z) => {
    const st = [0xc8a982, 0xb08560, 0xd9b98f, 0xa87550];
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, r = 3 + (k % 2) * 2, px = Math.cos(a) * r, pz = Math.sin(a) * r; if (!free(x, z, px, pz, 3)) continue; const h = rand(3, 5.5), w = rand(1.6, 2.4);
      for (let i = 0; i < 5; i++) deco.box(w - i * 0.15, h / 5, w - i * 0.12, st[i % 4], x + px, h / 10 + i * h / 5, z + pz, 0, k, 0, 0.1); }
    for (let i = 0; i < 6; i++) { const a = rand(0, TAU), r = rand(2, 6); if (free(x, z, Math.cos(a) * r, Math.sin(a) * r)) rock(deco, x + Math.cos(a) * r, z + Math.sin(a) * r, rand(0.5, 1)); }
  });
  // 4 연구소: 건물, 둥근 지붕, 망원경, 현미경
  put(4, (x, z) => {
    deco.box(6, 3, 4, 0xf4f1ea, x, 1.5, z - 1.5).box(6.3, 0.4, 4.3, 0x6fa8dc, x, 3.1, z - 1.5).ball(1.8, 1.6, 1.8, 0x9cc8ea, x - 1, 3.3, z - 1.5).box(1.2, 1.9, 0.1, 0x8a5a30, x + 1.2, 0.95, z + 0.52);
    for (const s of [-1, 1]) deco.box(1, 0.9, 0.1, 0x8fd4ff, x - 1.2 + s * 0.2 + (s > 0 ? -1.2 : 0), 1.9, z + 0.52);
    deco.cyl(0.3, 0.4, 1.8, 0x5a6a7a, x - 1, 5, z - 1.5, 0.9, 0.3, 0).cyl(0.25, 0.25, 0.2, 0x2a3a4a, x - 1, 5.5, z - 0.8, 0.9, 0.3);
    deco.box(1.4, 0.8, 1, 0xb07a44, x + 2.8, 0.4, z + 1.6).cyl(0.12, 0.16, 0.7, 0x4a5a6a, x + 2.8, 1.15, z + 1.6, 0.3).box(0.5, 0.15, 0.5, 0x4a5a6a, x + 2.8, 0.85, z + 1.6);
    tree(deco, x + 3.5, z - 3, 0.9, 0x4caf50, 'pine');
  });
  // 5 둥지: 커다란 둥지, 알, 깃털
  put(5, (x, z) => {
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; deco.box(2.2, 0.22, 0.22, i % 2 ? 0x8a5a30 : 0xa8743e, x + Math.cos(a) * 1.9, 0.5 + (i % 3) * 0.12, z + Math.sin(a) * 1.9, 0, -a + 1.4, 0.2); }
    deco.cyl(2, 1.6, 0.5, 0xc49a5c, x, 0.25, z, 0, 0, 0, 16);
    for (let i = 0; i < 4; i++) { const a = i / 5 * TAU; deco.ball(0.42, 0.55, 0.42, 0xfff6e0, x + Math.cos(a) * 0.9, 0.85, z + Math.sin(a) * 0.9).ball(0.1, 0.1, 0.05, 0x8ac6ff, x + Math.cos(a) * 1.25, 0.95, z + Math.sin(a) * 1.2); }
    for (let i = 0; i < 6; i++) { const a = rand(0, TAU), r = rand(3, 5); if (free(x, z, Math.cos(a) * r, Math.sin(a) * r)) deco.box(0.5, 0.05, 0.16, [0xff6b8a, 0x6fc0ff, 0xffd23a][i % 3], x + Math.cos(a) * r, 0.1, z + Math.sin(a) * r, 0, a, 0, 0.4); }
    tree(deco, x + 3.5, z - 2.5, 1.2, 0x5cb85c); tree(deco, x - 3.8, z - 2, 1, 0x4caf50);
  });
  // 6 호수: 물, 연잎, 갈대, 부두
  let fish!: THREE.Group;
  put(6, (x, z) => {
    deco.cyl(5.2, 5.4, 0.12, 0xf3e1a8, x + 0.5, 0.06, z, 0, 0, 0, 22);
    const w = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 0.1, 24), waterMat); w.position.set(x + 0.5, 0.14, z); w.scale.z = 1.1; group.add(w); waters.push(w);
    for (let i = 0; i < 5; i++) deco.cyl(0.4, 0.4, 0.04, 0x4caf50, x + rand(-2.5, 3), 0.21, z + rand(-3, 3), 0, 0, 0, 10);
    for (let i = 0; i < 10; i++) { const a = rand(0, TAU); deco.cyl(0.05, 0.05, 1.2, 0x6a9a3a, x + 0.5 + Math.cos(a) * 4.9, 0.6, z + Math.sin(a) * 5.3).box(0.12, 0.35, 0.12, 0x8a5a30, x + 0.5 + Math.cos(a) * 4.9, 1.2, z + Math.sin(a) * 5.3); }
    deco.box(1.4, 0.15, 3, 0xb07a44, x + 4, 0.35, z - 1);
    fish = new THREE.Group(); const fg = new Geo().ball(0.3, 0.2, 0.45, 0xff8a3a).cone(0.22, 0.3, 0xff8a3a, 0, 0, -0.5, -Math.PI / 2).ball(0.05, 0.05, 0.05, 0x1b1410, 0.15, 0.06, 0.25);
    fish.add(mk(fg)); fish.position.set(x, -1, z); group.add(fish);
  });
  // 7 먹이 창고: 헛간, 건초, 상자, 과일
  put(7, (x, z) => {
    deco.box(5, 3, 4, 0xd0533a, x - 0.5, 1.5, z - 1.5).add(new THREE.CylinderGeometry(2.9, 2.9, 5.2, 3), 0x7a3a2a, x - 0.5, 3.4, z - 1.5, 0, 0, Math.PI / 2, 1, 0.7, 1)
      .box(1.6, 2, 0.1, 0xfff2e0, x - 0.5, 1, z + 0.52).box(1.4, 0.12, 0.12, 0xd0533a, x - 0.5, 1, z + 0.6, 0, 0, 0.9, 0).box(1.4, 0.12, 0.12, 0xd0533a, x - 0.5, 1, z + 0.6, 0, 0, -0.9, 0);
    for (let i = 0; i < 3; i++) deco.cyl(0.6, 0.6, 1.1, 0xf0d060, x + 3 + (i % 2) * 0.5, 0.6 + (i === 2 ? 1 : 0), z - 1 + i * 0.6, 0, 0, Math.PI / 2, 12);
    for (let i = 0; i < 3; i++) deco.box(0.9, 0.9, 0.9, 0xb98a50, x - 3.6, 0.45 + (i === 2 ? 0.9 : 0), z + (i % 2) * 1 - 0.2);
    for (let i = 0; i < 6; i++) deco.ball(0.18, 0.18, 0.18, [0xff4a4a, 0xffd23a, 0x7ac943][i % 3], x - 3.6 + (i % 3) * 0.2, 1.15, z + 1.2 + Math.floor(i / 3) * 0.2);
  });
  // 가장자리 숲
  for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, px = Math.cos(a) * 31 + rand(-1, 1), pz = Math.sin(a) * 27 + rand(-1, 1); if (Math.abs(px) < 34 && Math.abs(pz) < 30) tree(deco, px, pz, rand(0.8, 1.3), [0x4caf50, 0x3f9b48, 0x5cb85c][i % 3], i % 3 === 0 ? 'pine' : 'round'); }
  // 가운데: 사건 게시판, 큰 나무, 범인이 노리는 열기구
  deco.box(2.6, 1.6, 0.2, 0xb07a44, 2.5, 1.6, 4.5).box(2.2, 1.2, 0.05, 0xfff2d0, 2.5, 1.6, 4.62).box(0.2, 1.4, 0.2, 0x8a5a30, 1.5, 0.7, 4.5).box(0.2, 1.4, 0.2, 0x8a5a30, 3.5, 0.7, 4.5);
  tree(deco, -4, 3, 1.5, 0x4caf50); tree(deco, 5, -3, 1.2, 0x5cb85c);
  for (let i = 0; i < 30; i++) { const a = rand(0, TAU), r = rand(2, 10); flower(deco, Math.cos(a) * r, Math.sin(a) * r * 0.8, [0xff6b8a, 0xffd23a, 0xb98aff, 0xffffff][i % 4]); }
  if (sunset) { // 축제: 등불 줄과 깃발
    for (let t = 0; t < TILES; t += 2) { const [x, z] = tilePos(t), l = Math.hypot(x, z), ox = x / l * 2.3, oz = z / l * 2.3; deco.cyl(0.06, 0.06, 2.4, 0x6b4a2a, x + ox, 1.2, z + oz).ball(0.22, 0.28, 0.22, [0xff8a3a, 0xffd23a, 0xff5a7a][t % 3], x + ox, 2.5, z + oz); }
  }
  group.add(mk(deco));
  // 열기구 (범인의 도망 출구)
  const balloon = new THREE.Group(), bg = new Geo();
  bg.ball(2.2, 2.5, 2.2, sunset ? 0xff7a5a : 0xff6b6b, 0, 5.2, 0);
  for (let i = 0; i < 6; i++) bg.ball(2.23, 2.52, 0.35, [0xffd23a, 0xffffff, 0x6fc0ff][i % 3], 0, 5.2, 0, 0, i / 6 * Math.PI, 0);
  bg.cyl(0.9, 0.7, 0.9, 0xb07a44, 0, 1.5, 0, 0, 0, 0, 10);
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) bg.cyl(0.03, 0.03, 2.4, 0x6b4a2a, a * 0.75, 2.9, b * 0.75);
  balloon.add(mk(bg)); balloon.position.set(-1, 0, -2); group.add(balloon);
  // 지역 이름 표지판 기둥
  for (const r of REGIONS) { const [x, z] = regionPos(r.id), l = Math.hypot(x, z), sx = x - x / l * 4.6, sz = z - z / l * 4.6; const g = new Geo().cyl(0.1, 0.1, 2.2, 0x8a5a30, 0, 1.1, 0).box(1.8, 0.9, 0.12, r.color, 0, 2.1, 0, 0, 0, 0, 0.2); const m = mk(g, sx, sz, Math.atan2(-x, -z) + Math.PI); group.add(m); flags.push(m); }
  return { group, lava, waters, balloon, fish, flags, smoke, fountain };
}
