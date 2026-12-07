import * as T from 'three';
import { Actor, type Emote } from '../characters/Actor';
import { CHARACTERS, charById } from '../characters/characters';
import { GeoBuilder } from '../characters/GeoBuilder';
import { flower, mesh, outhouse, tree } from '../obstacles/props';
import { lights, type View } from './Stage';

/** 그림을 화면 크기의 x(오른쪽+), y(아래+) 비율만큼 옮긴다 */
const shift = (cam: T.PerspectiveCamera, w: number, h: number, x: number, y: number) => cam.setViewOffset(w, h, -x * w, -y * h, w, h);

/** 타이틀: 급한 몬스터들이 화장실 주위를 뛰어다닌다 */
export class TitleView implements View {
  scene = new T.Scene(); camera = new T.PerspectiveCamera(36, 1, .1, 200); private run: Actor[] = []; private t = 0; private star: Actor; private dist = 20;
  constructor() {
    lights(this.scene, 0x9fe0ff); this.scene.fog = new T.Fog(0x9fe0ff, 45, 90);
    const flat = (g: T.BufferGeometry, c: number, y: number) => { const m = new T.Mesh(g.rotateX(-Math.PI / 2), new T.MeshToonMaterial({ color: c })); m.position.y = y; m.receiveShadow = true; this.scene.add(m); };
    flat(new T.CircleGeometry(120, 40), 0x8fd66b, 0); flat(new T.RingGeometry(4.6, 6.6, 60), 0xf0d9a4, .02);
    const b = new GeoBuilder(true);
    for (let i = 0; i < 110; i++) { const a = i * 2.4, r = 9 + (i * 7.3) % 40; if (i % 3) flower(b, Math.cos(a) * (r * .6 + 2.6), Math.sin(a) * (r * .6 + 2.6), [0xff6f91, 0xffffff, 0xffc75f][i % 3]); else if (Math.sin(a) < .3) tree(b, Math.cos(a) * r, Math.sin(a) * r - 6, 1 + (i % 5) * .2, [0x4caf50, 0x66bb6a, 0x3d9a50][i / 3 % 3]); }
    this.scene.add(mesh(b));
    const o = outhouse(); o.rotation.y = .2; this.scene.add(o);
    const pick = [...CHARACTERS].sort(() => Math.random() - .5);
    for (let i = 0; i < 5; i++) { const a = new Actor(pick[i], i % 4, 1.9); this.scene.add(a.root); a.anim.speed = 7; a.anim.run = true; this.run.push(a); }
    this.star = new Actor(pick[5], 1, 1.9); this.star.root.position.set(0, .3, 1.2); this.star.urge = 90; this.star.root.rotation.y = .3; this.scene.add(this.star.root);
  }
  update(dt: number) {
    const t = this.t += dt;
    this.run.forEach((m, i) => { const a = i * 1.256 + t * .55; m.root.position.set(Math.cos(a) * 5.6, 0, Math.sin(a) * 5.6); m.root.rotation.y = -a; m.urge = 50 + 48 * Math.sin(t * .5 + i * 1.4); m.step(dt); });
    this.star.step(dt); const a = .25 + Math.sin(t * .15) * .25; this.camera.position.set(Math.sin(a) * this.dist, this.dist * .36, Math.cos(a) * this.dist); this.camera.lookAt(0, 1.8, 0);
  }
  resize(w: number, h: number) { const p = h > w; this.dist = p ? 30 : 19; p ? shift(this.camera, w, h, 0, -.08) : shift(this.camera, w, h, .2, .02); }
  dispose() { for (const r of this.run) r.dispose(); this.star.dispose(); }
}
/** 캐릭터 미리보기 */
export class CharView implements View {
  scene = new T.Scene(); camera = new T.PerspectiveCamera(30, 1, .1, 60); private a: Actor | null = null; private t = 0; private key = ''; private act = ''; private at = 0;
  constructor() {
    lights(this.scene, 0xffd9a0, 6);
    this.scene.add(mesh(new GeoBuilder(true).cyl(1.9, 2.1, .4, 0xff8a5c, 0, -.2, 0, {}, 40).cyl(1.7, 1.75, .05, 0xfff1cf, 0, .02, 0, {}, 40)));
    const g = new T.Mesh(new T.CircleGeometry(40, 40).rotateX(-Math.PI / 2), new T.MeshToonMaterial({ color: 0xffc98a })); g.position.y = -.42; g.receiveShadow = true; this.scene.add(g);
  }
  show(id: string, stage: number) {
    const k = id + stage; if (k === this.key) return; this.key = k; this.a?.dispose(); this.a = new Actor(charById(id), stage, 2.1); this.a.root.rotation.y = .5; this.scene.add(this.a.root); this.play(stage === 4 ? '승리' : '');
  }
  /** 애니메이션 미리보기 */
  play(name: string) {
    const a = this.a; if (!a) return; this.act = name; this.at = 0; a.anim.speed = name === '걷기' ? 3 : name === '달리기' ? 8 : 0; a.anim.run = name === '달리기'; a.urge = 0;
    const m: Record<string, Emote> = { 놀람: 'shock', 아픔: 'hurt', 울음: 'cry', 승리: 'win', 패배: 'lose' }; a.emote(m[name] ?? 'idle');
  }
  update(dt: number) {
    const a = this.a; this.t += dt; this.at += dt; if (!a) return;
    if (this.act === '점프') { const k = this.at % 1; a.root.position.y = Math.sin(k * Math.PI) * 1.1; a.anim.air = k > .05 && k < .92; } else { a.root.position.y = 0; a.anim.air = false; }
    if (this.act === '급해요') { a.urge = Math.min(100, this.at * 18); if (a.urge >= 100 && a.emoting === 'idle') a.emote('cry'); if (this.at > 8) this.play(''); }
    else if (this.act && !['걷기', '달리기'].includes(this.act) && this.at > 3.2) this.play('');
    if (!this.act) a.root.rotation.y = .5 + Math.sin(this.t * .6) * .4;
    a.step(dt);
  }
  resize(w: number, h: number) { const p = h > w; this.camera.position.set(0, 2.6, p ? 17 : 9); this.camera.lookAt(0, 1.2, 0); p ? shift(this.camera, w, h, 0, -.27) : shift(this.camera, w, h, .21, -.1); }
  dispose() { this.a?.dispose(); }
}
