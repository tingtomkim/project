import * as T from 'three';
import { MonsterModel, type AnimState } from './MonsterModel';
import type { CharDef } from './characters';

export type Emote = 'idle' | 'win' | 'shock' | 'hurt' | 'cry' | 'lose';
export const idleAnim = (): AnimState => ({ speed: 0, run: false, air: false, vy: 0, bash: 0, roar: 0, spin: 0, breath: false });
const clamp = T.MathUtils.clamp;
const tearMat = new T.MeshBasicMaterial({ color: 0x55c8ff }), browMat = new T.MeshBasicMaterial({ color: 0x2a1512 });
const drop = new T.SphereGeometry(1, 8, 6).scale(.8, 1.2, .8), browGeo = new T.BoxGeometry(1, .26, .4);

/** 주사위 게임용 캐릭터: 공용 모델 + 급함 색 변화(발→머리 빨강→파랑) + 표정 + 감정 동작 */
export class Actor extends MonsterModel {
  anim = idleAnim();
  urge = 0;                 // 0~100
  swim = false;
  private tint = { uFill: { value: -.2 }, uBlue: { value: 0 }, uBase: { value: 0 }, uH: { value: 1 }, uEye: { value: new T.Color() } };
  private em: Emote = 'idle'; private et = 0; private time = 0;
  private tears: T.Mesh[] = []; private sweat: T.Mesh[] = []; private brows: T.Mesh[] = [];
  size: number;

  constructor(def: CharDef, stage: number, base = 1.55) {
    super(def, stage);
    this.size = base * (1 + stage * .09);
    this.root.scale.setScalar(this.size);
    const u = this.tint; u.uEye.value.set(def.colors.eye);
    this.toon.onBeforeCompile = s => {
      Object.assign(s.uniforms, u);
      s.vertexShader = 'varying float vWy;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWy = (modelMatrix * vec4(transformed, 1.)).y;');
      s.fragmentShader = 'varying float vWy; uniform float uFill, uBlue, uBase, uH; uniform vec3 uEye;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float hgt = (vWy - uBase) / uH; float kk = 1. - smoothstep(uFill - .05, uFill + .05, hgt);
        if (min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)) > .97 || distance(diffuseColor.rgb, uEye) < .02) kk = 0.;
        float lum = dot(diffuseColor.rgb, vec3(.3, .5, .2));
        vec3 hot = mix(vec3(.95, .05, .03), vec3(.16, .38, .95), uBlue) * (.65 + lum * .5);
        diffuseColor.rgb = mix(diffuseColor.rgb, hot, kk * .88);`);
    };
    const { ex, ey, ez, er, hw, hh } = this.eyePts;
    const add = (g: T.BufferGeometry, m: T.Material, list: T.Mesh[], k: number) => { const o = new T.Mesh(g, m); o.scale.setScalar(k); o.visible = false; this.head.add(o); list.push(o); return o; };
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) add(drop, tearMat, this.tears, er * .34).userData = { x: s * ex * 1.1, y: ey - er * .7, z: ez + er * .8, s, i };
      const b = add(browGeo, browMat, this.brows, er * 1.5); b.position.set(s * ex, ey + er * 1.2, ez + er * .55); b.rotation.z = -s * .5;
    }
    for (let i = 0; i < 4; i++) add(drop, tearMat, this.sweat, er * .32).userData = { a: i * 1.7 + .5, r: hw * 1.1, y: hh * .7, i };
  }
  /** 감정 동작 시작 */
  emote(e: Emote) { this.em = e; this.et = 0; if (e === 'hurt') this.flash(); }
  get emoting() { return this.em; }

  step(dt: number) {
    const a = this.anim, u = this.urge, e = this.em;
    this.time += dt; this.et += dt;
    const t = this.time, et = this.et;
    if (e === 'shock' && et > .9 || e === 'hurt' && et > 1) this.em = 'idle';
    super.update(dt, { ...a, speed: this.swim && a.speed < 1 ? 2 : a.speed, roar: e === 'shock' ? 1 : a.roar, breath: e === 'cry' || e === 'lose' || a.breath });

    // 색: 20부터 발이 붉어져 75에 전신 빨강, 78~92 사이에 파랑으로
    this.tint.uFill.value = u < 18 ? -.2 : clamp((u - 18) / 55, 0, 1) * 1.2;
    this.tint.uBlue.value = clamp((u - 78) / 14, 0, 1);
    this.tint.uH.value = Math.max(.1, this.h * this.root.scale.y);
    this.tint.uBase.value = this.root.getWorldPosition(v3).y;

    const P = this.pose; let y = 0, rx = 0, rz = 0, ry = a.spin;
    if (e === 'win') {          // 춤
      y = Math.abs(Math.sin(t * 6.5)) * .38; rz = Math.sin(t * 6.5) * .16; ry += Math.sin(t * 3.2) * .8 + (this.stage === 4 ? t * 5 : 0);
      for (const l of this.arms) { l.o.rotation.x = -2.5 + Math.sin(t * 13 + l.phase) * .4; l.o.rotation.z = l.side * .7; }
      this.neck.rotation.x = Math.sin(t * 13) * .2; this.jaw.rotation.x = .35;
    } else if (e === 'shock') { y = Math.sin(Math.min(1, et / .35) * Math.PI) * .45; rz = Math.sin(t * 60) * .05; P.scale.y *= 1.1; }
    else if (e === 'hurt') { rz = Math.sin(t * 34) * .22 * (1 - et); rx = -.2 * (1 - et); this.jaw.rotation.x = .5; }
    else if (e === 'cry') { this.neck.rotation.x += .35 + Math.sin(t * 12) * .06; rz = Math.sin(t * 22) * .04; y = Math.abs(Math.sin(t * 11)) * .03; this.jaw.rotation.x = .45 + Math.sin(t * 9) * .15; for (const l of this.arms) { l.o.rotation.x = -2.1; l.o.rotation.z = -l.side * .5; } }
    else if (e === 'lose') { const k = Math.min(1, et / .6); rz = 1.45 * k * k; y = .22 * k; for (const l of this.legs) l.o.rotation.x = Math.sin(t * 9 + l.phase) * .25; }
    else if (u >= 55 && !a.air) { // 몸 비틀기·다리 꼬기
      const k = clamp((u - 50) / 30, 0, 1), still = a.speed < .3 ? 1 : .4;
      rz = Math.sin(t * 8) * .1 * k * still; ry += Math.sin(t * 4) * .25 * k * still;
      for (const l of this.legs) l.o.rotation.z = -l.side * (.22 + Math.sin(t * 8) * .12) * k * still;
      if (u >= 80) { rz += Math.sin(t * 55) * .035; y = Math.abs(Math.sin(t * 14)) * .05; }
    } else for (const l of this.legs) l.o.rotation.z = 0;
    if (this.swim && e !== 'win') { rx += .12 + Math.sin(t * 3) * .05; for (const l of this.arms) { l.o.rotation.x = -1.4 + Math.sin(t * 7 + l.phase); } }
    P.position.y = y; P.rotation.set(rx, ry, rz);

    // 표정
    const crying = e === 'cry' || e === 'lose';
    for (const b of this.brows) b.visible = u >= 35 || crying || e === 'shock';
    for (const d of this.tears) {
      const q = d.userData, on = crying || u >= 78 && q.i === 0; d.visible = on; if (!on) continue;
      const c = crying ? (t * 1.5 + q.i / 3 + (q.s > 0 ? .15 : 0)) % 1 : .1 + Math.sin(t * 3) * .05;
      d.position.set(q.x + q.s * c * .5, q.y + Math.sin(c * 2.6) * .25 - c * c * 1.1, q.z + c * .2);
    }
    for (const d of this.sweat) {
      const q = d.userData, on = (u >= 58 || e === 'shock') && !crying; d.visible = on; if (!on) continue;
      const c = (t * 1.4 + q.i * .27) % 1; d.position.set(Math.cos(q.a) * q.r * (1 + c * .9), q.y + Math.sin(c * 3) * .4, Math.sin(q.a) * q.r * (.6 + c * .5));
    }
  }
}
const v3 = new T.Vector3();
