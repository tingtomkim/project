/** 맵 데이터를 3D 판으로 만든다 */
import * as T from 'three';
import { GeoBuilder } from '../characters/GeoBuilder';
import { PROPS, flower, house, island, mesh, outhouse, shark, tree, type Prop, type SharkModel } from '../obstacles/props';
import { rng } from '../../shared/map.ts';
import type { GameMap, TileKind } from '../../shared/types.ts';

const D = 2.6;
const COLORS: Record<TileKind, number> = {
  start: 0x62d26f, goal: 0xffd23f, normal: 0xfff1cf, sewer: 0x9aa3ad, croc: 0x7cc46a, horse: 0xffb35c, slide: 0xffe14d, short: 0x7ee08a, ice: 0xa6e6ff, trap: 0xff9d8a, bonus: 0xff9ec4, event: 0xb79bff,
  rock: 0x9aa3ad, jelly: 0xff9be8, whirl: 0x3f8ccc, boat: 0xffb35c, dolphin: 0x8fd3ff, turtle: 0x7ee08a, drift: 0xd9b077,
};
export class Board {
  group = new T.Group(); sea: boolean; pts: T.Vector3[]; props = new Map<number, Prop>(); goal: T.Group; shark?: SharkModel; center = new T.Vector3(); radius = 10; size = new T.Vector3();
  private t = 0; private water?: { value: number };

  constructor(public map: GameMap) {
    this.sea = map.mode === 'shark';
    this.pts = map.tiles.map(t => new T.Vector3(t.x * D, this.sea ? 0 : .22, -t.z * D));
    const box = new T.Box3().setFromPoints(this.pts); box.getCenter(this.center); box.getSize(this.size); this.radius = Math.max(this.size.x, this.size.z) / 2 + 4;
    this.tiles(); this.ground(box);
    for (const [i, t] of map.tiles.entries()) {
      const f = PROPS[t.kind]; if (!f) continue;
      const p = f(), v = this.pts[i]; p.o.position.copy(v); p.o.userData.y = v.y;
      if (['croc', 'horse', 'boat', 'dolphin', 'turtle'].includes(t.kind)) { p.o.position.x += .75; p.o.position.z -= .75; p.o.rotation.y = -.6; p.o.scale.multiplyScalar(.85); if (t.kind === 'croc') p.o.position.y += .3; }
      else if (['bonus', 'event', 'jelly'].includes(t.kind)) { p.o.position.z -= .55; p.o.scale.setScalar(.85); }
      this.group.add(p.o); this.props.set(i, p);
      if (t.to) this.link(i, t.to, t.kind);
    }
    this.goal = this.sea ? island() : outhouse();
    this.goal.position.copy(this.pts.at(-1)!).add(new T.Vector3(0, -.1, this.sea ? -4.2 : -2.9));
    this.group.add(this.goal);
    if (this.sea) { this.shark = shark(); this.group.add(this.shark.o); }
  }
  /** 소수 위치(상어 등)를 길 위 좌표로. 음수면 시작점 뒤쪽 */
  at(f: number, out = new T.Vector3()) {
    const n = this.pts.length - 1;
    if (f < 0) return out.copy(this.pts[0]).add(tmp.set(0, 0, -f * D));
    const i = Math.min(n - 1, Math.floor(f)); return out.lerpVectors(this.pts[i], this.pts[i + 1], Math.min(1, f - i));
  }
  /** 지름길 곡선 */
  arc(a: number, b: number, h = 1.6) { const p = this.pts[a], q = this.pts[b], m = p.clone().add(q).multiplyScalar(.5); m.y += h * 2; return new T.QuadraticBezierCurve3(p, m, q); }

  private tiles() {
    const b = new GeoBuilder();
    for (let i = 0; i < this.pts.length; i++) {
      const p = this.pts[i], kind = this.map.tiles[i].kind, c = COLORS[kind];
      if (i + 1 < this.pts.length) {
        const q = this.pts[i + 1], dx = q.x - p.x, dz = q.z - p.z;
        if (!this.sea) b.box(.95, .12, D, 0xe2c58f, (p.x + q.x) / 2, .06, (p.z + q.z) / 2, { r: [0, Math.atan2(dx, dz), 0] });
        else for (const k of [.42, .5, .58]) b.sph(.11, k === .5 ? 0xff6b5a : 0xffffff, p.x + dx * k, .06, p.z + dz * k, {}, 8);
      }
      if (!this.sea) b.cyl(1.06, 1.14, .2, new T.Color(c).multiplyScalar(.72).getHex(), p.x, .1, p.z, {}, 28).cyl(.98, 1.02, .04, c, p.x, .22, p.z, {}, 28);
      else if (kind !== 'goal') {
        b.add(new T.TorusGeometry(1, .16, 8, 32), c, p.x, .05, p.z, { r: [Math.PI / 2, 0, 0], smooth: true });
        for (let k = 0; k < 4; k++) b.add(new T.TorusGeometry(1, .175, 8, 6, .4), kind === 'normal' ? 0xff6b5a : 0xffffff, p.x, .05, p.z, { r: [Math.PI / 2, 0, k * 1.57], smooth: true });
      }
    }
    this.group.add(mesh(b, false));
  }
  private link(i: number, to: number, kind: string) {
    const b = new GeoBuilder(true), cv = this.arc(i, to, kind === 'slide' ? 1.1 : kind === 'short' ? .8 : .1);
    if (kind === 'slide') b.add(new T.TubeGeometry(cv, 24, .34, 8), 0xffd12e);
    else for (let k = 0; k <= 16; k++) { const p = cv.getPoint(k / 16); if (kind === 'short') b.sph(.2, [0xff6b6b, 0xffb84d, 0xffe14d, 0x62d26f, 0x4fb3e8, 0xb79bff][k % 6], p.x, p.y, p.z, {}, 10); else b.sph(.14, 0xd9b077, p.x, .06, p.z, {}, 8); }
    this.group.add(mesh(b));
  }
  private ground(box: T.Box3) {
    const r = rng(this.map.seed ^ 0x5bd1), C = this.center, w = (box.max.x - box.min.x) / 2 + 22, d = (box.max.z - box.min.z) / 2 + 24;
    const plane = (sx: number, y: number, m: T.Material, seg = 1) => { const o = new T.Mesh(new T.PlaneGeometry(w * 2 + sx, d * 2 + sx, seg, seg).rotateX(-Math.PI / 2), m); o.position.set(C.x, y, C.z); this.group.add(o); return o; };
    if (this.sea) {
      const time = this.water = { value: 0 }, m = new T.MeshBasicMaterial({ color: 0x2aa7e0, transparent: true, opacity: .84 });
      m.onBeforeCompile = s => {
        s.uniforms.uT = time;
        s.vertexShader = 'uniform float uT; varying vec2 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position; vW = (modelMatrix * vec4(position,1.)).xz; transformed.y += sin(vW.x*.7+uT*1.3)*.07 + cos(vW.y*.6+uT)*.07;');
        s.fragmentShader = 'uniform float uT; varying vec2 vW;\n' + s.fragmentShader.replace('#include <color_fragment>', `float a = sin(vW.x*.55 + sin(vW.y*.4+uT*.6)*1.6 + uT*.4) * sin(vW.y*.6 + sin(vW.x*.35-uT*.5)*1.6);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03,.28,.62), smoothstep(.1,.9,-a)*.6); diffuseColor.rgb += smoothstep(.9,.93,a)*.25;`);
      };
      plane(120, -.12, m, 140); plane(120, -3, new T.MeshBasicMaterial({ color: 0x0d5c9c }));
    } else plane(140, 0, new T.MeshToonMaterial({ color: 0x8fd66b })).receiveShadow = true;
    const b = new GeoBuilder(true), far = (x: number, z: number) => Math.min(...this.pts.map(p => Math.hypot(p.x - x, p.z - z)));
    const gx = this.pts.at(-1)!.x, gz = this.pts.at(-1)!.z - 3;
    for (let i = 0; i < 320; i++) {
      const x = C.x + (r() - .5) * 2 * w, z = C.z + (r() - .5) * 2 * d, f = far(x, z);
      if (Math.hypot(x - gx, z - gz) < 5) continue;
      if (this.sea) { if (f > 6 && i % 11 === 0) b.ico(.5 + r(), 0x8a95a3, x, -.1, z, { smooth: false }, 1); else if (f > 3 && i % 9 === 0) b.ell(.5, .03, .4, 0x62c46a, x, .02, z); continue; }
      if (f > 5 && i % 14 === 0) house(b, x, z, [0xfff1cf, 0xffd6d6, 0xd6ecff, 0xe6dcff][i % 4], [0xe86a5c, 0x5c8de8, 0xe8a33c][i % 3]);
      else if (f > 3.2 && i % 2) tree(b, x, z, f > 5 ? .9 + r() * .6 : .55, [0x4caf50, 0x66bb6a, 0x3d9a50, 0xf29ab5][Math.floor(r() * 3.3)]);
      else if (f > 1.7) flower(b, x, z, [0xff6f91, 0xffffff, 0xffc75f, 0xc39bff][i % 4]);
    }
    if (!b.empty) this.group.add(mesh(b));
  }
  update(dt: number) {
    const t = this.t += dt; if (this.water) this.water.value = t;
    for (const [i, p] of this.props) { p.tick?.(t + i); if (p.spin) p.spin.rotation.y += dt * 1.6; if (p.bob && p.o.visible) p.o.position.y = p.o.userData.y + Math.abs(Math.sin(t * 2.4 + i)) * .14; }
    if (this.shark) this.shark.tail.rotation.y = Math.sin(t * 6) * .5;
    const s = this.goal.userData.sign as T.Object3D | undefined; if (s) s.position.y = 4.3 + Math.sin(t * 2.5) * .12;
  }
  dispose() { this.group.removeFromParent(); this.group.traverse(o => { if (o instanceof T.Mesh) o.geometry.dispose(); }); }
}
const tmp = new T.Vector3();
