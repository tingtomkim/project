import * as T from 'three';
import type { Game } from '../core/Game';

/** 3인칭 추적 카메라: 크기에 따른 거리, 진행 방향 자동 정렬, 건물 가림 방지 */
export class FollowCamera {
  cam = new T.PerspectiveCamera(58, 1, .1, 2000);
  yaw = 0; pitch = .34; zoom = 1;
  private dist = 6; private clip = 1; private look = new T.Vector3(); private H = 1;
  constructor(private g: Game) {}
  snap() { const p = this.g.player; this.H = p.H; this.yaw = p.heading; this.pitch = .34; this.clip = 1; this.look.set(p.x, p.H * .7, p.z); }

  update(dt: number) {
    const g = this.g, p = g.player, inp = g.input, sens = g.settings.sens;
    this.yaw -= inp.look.x * .0052 * sens; this.pitch = T.MathUtils.clamp(this.pitch + inp.look.y * .0035 * sens, .08, 1.1); inp.look.x = inp.look.y = 0;
    this.zoom = T.MathUtils.clamp(this.zoom + inp.zoom * .08, .65, 1.6); inp.zoom = 0;
    // 손대지 않으면 이동 방향 뒤로 천천히 따라간다
    const sp = Math.hypot(p.vx, p.vz);
    if (sp > 1 && performance.now() - inp.lastLook > 900) { const d = Math.atan2(Math.sin(p.heading - this.yaw), Math.cos(p.heading - this.yaw)); if (Math.abs(d) < 2.4) this.yaw += Math.sin(d) * dt * 1.5; }
    this.H += (p.H - this.H) * (1 - Math.exp(-dt * 2.5));
    const H = this.H, portrait = this.cam.aspect < .8 ? 1.25 : 1;
    this.dist = (2.6 + H * 2.5) * this.zoom * portrait;
    const k = 1 - Math.exp(-dt * 14); this.look.x += (p.x - this.look.x) * k; this.look.z += (p.z - this.look.z) * k; this.look.y += (p.y * .7 + H * .85 - this.look.y) * (1 - Math.exp(-dt * 8));
    this.place(dt, this.yaw, this.pitch, this.dist, true);
    const fov = 58 + Math.min(8, (inp.running ? 5 : 0) + (p.dash ? 8 : 0)); if (Math.abs(fov - this.cam.fov) > .05) { this.cam.fov += (fov - this.cam.fov) * (1 - Math.exp(-dt * 5)); this.cam.updateProjectionMatrix(); }
  }
  private place(dt: number, yaw: number, pitch: number, dist: number, occlude: boolean) {
    const c = Math.cos(pitch), dx = -Math.sin(yaw) * c, dy = Math.sin(pitch), dz = -Math.cos(yaw) * c, L = this.look;
    let want = 1;
    if (occlude) for (let i = 4; i <= 18; i++) { const t = i / 18 * dist; if (t > this.H * .7 && this.g.world.solidAt(L.x + dx * t, L.y + dy * t, L.z + dz * t)) { want = Math.max(.3, (i - 1.2) / 18); break; } }
    this.clip += (want - this.clip) * (1 - Math.exp(-dt * (want < this.clip ? 16 : 3)));
    const d = dist * this.clip, s = this.g.fx.shake, q = s * s * (.16 + this.H * .07), n = performance.now();
    this.cam.position.set(L.x + dx * d + Math.sin(n * .071) * q, Math.max(.35, L.y + dy * d + Math.sin(n * .093) * q), L.z + dz * d + Math.cos(n * .083) * q);
    this.cam.lookAt(L.x, L.y, L.z);
    this.cam.near = Math.max(.08, d * .04); this.cam.updateProjectionMatrix();
  }
  /** 진화 연출: 정면으로 돌며 클로즈업 */
  cinematic(dt: number, k: number) {
    const p = this.g.player; this.H += (p.H - this.H) * (1 - Math.exp(-dt * 2)); this.look.lerp(new T.Vector3(p.x, p.y + this.H * .55, p.z), 1 - Math.exp(-dt * 6));
    this.place(dt, p.heading + Math.PI + 1.1 - k * 1.5, .16 + k * .1, 1.2 + this.H * (2.6 - Math.sin(k * Math.PI) * .7), false);
  }
  /** 메뉴/캐릭터 선택: 모델 주위를 천천히 돈다 */
  menu(t: number, close: boolean) {
    const L = this.look; L.set(0, close ? 1.1 : 1.6, 0); const a = close ? .5 + Math.sin(t * .35) * .5 : t * .12, d = close ? (this.cam.aspect < .8 ? 9 : 6.6) : 9;
    this.cam.position.set(Math.sin(a) * d, close ? 1.9 : 2.6, Math.cos(a) * d); this.cam.lookAt(L); if (this.cam.fov !== 45) this.cam.fov = 45; this.cam.near = .1; this.cam.updateProjectionMatrix();
  }
}
