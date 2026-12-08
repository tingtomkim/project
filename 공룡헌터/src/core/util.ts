export const TAU = Math.PI * 2;
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const damp = (a: number, b: number, k: number, dt: number) => lerp(a, b, 1 - Math.exp(-k * dt));
export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const randInt = (a: number, b: number) => Math.floor(rand(a, b + 1));
export const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
/** -PI..PI 범위의 각도 차 */
export const angDiff = (from: number, to: number) => {
  let d = (to - from) % TAU;
  if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU;
  return d;
};
/** 키프레임 보간 (smoothstep) */
export function kf(t: number, ks: [number, number][]): number {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) {
    if (t <= ks[i][0]) {
      let u = (t - ks[i - 1][0]) / (ks[i][0] - ks[i - 1][0]);
      u = u * u * (3 - 2 * u);
      return lerp(ks[i - 1][1], ks[i][1], u);
    }
  }
  return ks[ks.length - 1][1];
}
