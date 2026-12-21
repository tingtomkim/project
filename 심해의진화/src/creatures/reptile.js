// 어룡·수장룡·모사사우루스류·기타 해양 파충류 모델.
// P: 종의 생김새(data/species.js) / s: 진화 단계 0~9. 머리→몸→꼬리 비율, 지느러미, 뿔이 단계마다 달라집니다.
import { Geo, KIND, lerp, smooth } from './Geo.js';

export function buildReptile(P, s) {
  const G = new Geo(), g = s / 9, baby = Math.pow(1 - g, 1.5), grown = smooth(g * 1.25);
  const bodyR = (.26 + .05 * baby + (s >= 8 ? .02 : 0)) * P.body, tl = lerp(.66, 1.0, grown);
  const headR = (.17 + .17 * baby) * P.head, neckLen = P.neck * lerp(.28, .8, grown);
  const snout = P.snout * lerp(.24, 1, grown), snoutR = headR * P.snoutR * lerp(1.2, 1, grown), sw = P.snoutW || 1;
  const tail = P.tail * lerp(.6, 1, grown), tailR = bodyR * P.tailThick, finK = lerp(.62, 1, grown) * (s >= 8 ? 1.15 : 1);
  const hip = -tl / 2, tip = hip - tail, long = P.neck > .3;
  const rise = long ? neckLen * .3 : .02, yH = rise + baby * .04, xh = tl * .42 + neckLen + headR * (long ? .6 : .75);
  const neckR = Math.min(bodyR * .62, headR * (long ? .62 : .95)), end = xh + headR * 1.12 + snout * .82;

  // ── 몸통 한 덩어리: 꼬리 끝 → 코끝
  const S = [[tip, .02, .012, .01], [tip + tail * .35, .012, tailR * .42, tailR * .34], [hip - tail * .28, 0, tailR * .85, tailR * .74],
    [hip + tl * .12, -.01, bodyR * .8, bodyR * .76], [-tl * .08, -.015, bodyR * .98, bodyR * .95], [tl * .16, -.01, bodyR, bodyR * .97]];
  if (long) {
    S.push([tl * .4, .01, bodyR * .74, bodyR * .72], [tl * .42 + neckLen * .22, rise * .18, neckR * 1.1, neckR * 1.08], [tl * .42 + neckLen * .6, rise * .68, neckR * .82, neckR * .82], [xh - headR * .95, yH - .01, neckR * .82, neckR * .84]);
  } else { const m = Math.max((bodyR + headR) * .49, headR * .9); S.push([tl * .36, yH * .4, m, m * .98]); }
  const sy = yH + snoutR * .16; // 윗턱은 살짝 위로, 아래턱이 그 밑을 채움
  S.push([xh, yH, headR * 1.0, headR * 1.04], [xh + headR * .6, yH + headR * .03, headR * .8, headR * .84], [xh + headR * .98, sy, Math.max(snoutR * .8, headR * .34), Math.max(snoutR * 1.05 * sw, headR * .42)]);
  if (P.hammer) S.push([end - snout * .35, sy, snoutR * .55, snoutR * 1.3], [end - .02, sy - snoutR * .1, snoutR * .42, snoutR * 2.5], [end + .02, sy - snoutR * .14, snoutR * .2, snoutR * 2.2]);
  else S.push([lerp(xh + headR, end, .55), sy, snoutR * .6, snoutR * .8 * sw], [lerp(xh + headR, end, .9), sy, snoutR * .42, snoutR * .56 * sw], [end, sy - .004, snoutR * .12, snoutR * .2 * sw]);
  G.body(S, 46, 20);

  // ── 아래턱
  const jEnd = P.over ? lerp(xh + headR, end, .5) : end - .03, jaw = [xh + headR * .12, yH - headR * .3], jy = sy - snoutR * .5;
  const J = [[xh - headR * .45, yH - headR * .38, headR * .3, headR * .5], [xh + headR * .4, yH - headR * .52, headR * .34, headR * .66], [xh + headR * .95, jy - snoutR * .05, snoutR * .42, snoutR * .95 * sw], [lerp(xh + headR, jEnd, .6), jy, snoutR * .32, snoutR * .7 * sw], [jEnd, jy + snoutR * .08, snoutR * .1, snoutR * (P.hammer ? 1.8 : .24) * sw]];
  G.body(J, 14, 14, { jaw: 1, u: .9 });
  // 입 안
  G.ellipsoid([lerp(xh + headR * .2, jEnd, .42), jy + snoutR * .16, 0], [(jEnd - xh) * .42, snoutR * .3, snoutR * .72 * sw], { kind: KIND.MOUTH, jaw: .45 });

  // ── 이빨
  if (P.teeth && s >= 2) {
    const n = P.round ? 4 : 6, tk = P.teeth * lerp(.5, 1, g);
    for (let i = 0; i < n; i++) for (const z of [-1, 1]) {
      const t = (i + .6) / n, x = lerp(xh + headR * .7, (P.over ? jEnd : end) - .05, t), w = lerp(snoutR * .92, snoutR * .42, t) * sw;
      G.spike([x, sy - snoutR * .3, z * w], [0, -1, z * .12], snoutR * (P.round ? .22 : .4) * tk, snoutR * (P.round ? .16 : .09) * Math.min(1.4, tk));
      if (i < n - 1) G.spike([x + .015, jy + snoutR * .08, z * w * .92], [0, 1, z * .12], snoutR * .28 * tk, snoutR * (P.round ? .14 : .075), { jaw: 1 });
    }
  }

  // ── 눈
  const eyeR = headR * lerp(.44, .27, grown) * lerp(1, P.eye, .4 + .6 * g), ex = xh + headR * .34, ey = yH + headR * lerp(.1, .24, grown), ez = headR * .86 - eyeR * .18;
  for (const z of [-1, 1]) G.eye(ex, ey, z * ez, eyeR, z, .34);

  // ── 앞·뒤 지느러미
  const shp = P.feet ? 'foot' : P.flukeType === 'moon' ? 'moon' : 'paddle', fl = P.flap || .34;
  for (const z of [-1, 1]) {
    G.fin([tl * .24, -bodyR * .42, z * bodyR * .72], [-.5, -.78, z * .62], .46 * P.ff * finK, .25 * Math.sqrt(P.ff) * finK, { sweep: .35, shape: shp, flap: z * fl, glow: s >= 8 ? 1 : 0 });
    G.fin([-tl * .34, -bodyR * .38, z * bodyR * .58], [-.72, -.66, z * .55], .37 * P.hf * finK, .2 * Math.sqrt(P.hf) * finK, { sweep: .35, shape: shp, flap: z * fl * -.75, glow: s >= 8 ? 1 : 0 });
  }

  // ── 등지느러미
  const dz = P.dorsal * lerp(.35, 1, grown);
  if (dz > .05 && s >= 1) G.fin([-tl * .02, bodyR * .8, 0], [-.45, 1, 0], .36 * dz * (s >= 6 ? 1.15 : 1), .36 * Math.sqrt(dz), { sweep: .4, shape: 'moon', glow: s >= 8 ? .8 : 0 });

  // ── 꼬리지느러미: 단계가 오를수록 커지고, 9단계부터 두 갈래, 10단계는 긴 띠
  const f = P.fluke * lerp(.85, 1.45, grown), tr = [tip + .05, .015, 0], gl = s >= 8 ? 1 : 0;
  if (P.flukeType === 'moon') for (const y of [-1, 1]) {
    G.fin(tr, [-.42 - g * .2, y, 0], .4 * f, .24 * f, { sweep: .35, glow: gl });
    if (s >= 8) G.fin([tr[0] + .09, .01, 0], [-1, y * .62, 0], .32 * f, .13 * f, { chordDir: [.5, y * .8, 0], sweep: .2, glow: 1 });
  } else if (P.flukeType === 'mosa') {
    G.fin(tr, [-.85, -.62, 0], .42 * f, .23 * f, { sweep: .1, glow: gl, chordDir: [.8, -.5, 0] });
    G.fin(tr, [-.5, .9, 0], .27 * f * (s >= 5 ? 1.25 : 1), .18 * f, { sweep: .35, glow: gl });
  } else if (P.flukeType === 'eel') {
    const L = tail * .62;
    for (const y of [-1, 1]) G.fin([tip + L * .5, 0, 0], [-.3, y, 0], (.12 + .12 * f) * (y > 0 ? 1.15 : .85) * (s >= 8 ? 1.4 : 1), L, { shape: 'sail', thick: .04, sweep: .3, glow: gl });
  } else if (f > .02) for (const y of [-1, 1]) G.fin(tr, [-.5, y, 0], .28 * f, .24 * f, { sweep: .3, shape: 'paddle', glow: gl });
  if (s >= 9) for (const y of [-1, 1]) G.fin([tip + .16, 0, 0], [-1, y * .22, 0], .62, .07, { chordDir: [0, 1, 0], sweep: -.1 * y, glow: 1 });

  // ── 등딱지·갑옷
  if (P.shell) {
    const k = lerp(.8, 1, g);
    G.ellipsoid([-tl * .03, bodyR * .16, 0], [tl * .56 * k, bodyR * 1.04, bodyR * P.shell * k], { kind: KIND.SHELL }, 14, 22);
  }
  if (P.armor && s >= 1) for (let i = 0; i < 6; i++) { const t = i / 5; G.ellipsoid([lerp(-tl * .42, tl * .34, t), bodyR * (P.shell ? 1.12 : .88) * (.82 + .22 * Math.sin(t * 3.1)), 0], [tl * .07, bodyR * .16, bodyR * .24], { kind: KIND.SHELL }, 6, 10); }

  // ── 등줄기 가시(6단계~), 볏(8단계~), 왕관(10단계)
  if (s >= 5 && !P.shell) {
    const n = 3 + s - 4;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), x = lerp(hip - tail * .25, tl * .34, t), y = lerp(tailR * .75, bodyR * .9, smooth(t * 1.6)), h = bodyR * (.2 + .22 * g) * (.6 + .6 * Math.sin(t * 2.8 + .2));
      if (P.dorsal > .5 && t > .4 && t < .72) continue;
      s >= 7 ? G.fin([x, y - .01, 0], [-.6, 1, 0], h * 1.5, h * 1.0, { sweep: .4, glow: s >= 8 ? .8 : 0 }) : G.spike([x, y - .015, 0], [-.5, 1, 0], h, h * .34);
    }
  }
  if (P.crest && s >= 2) G.fin([xh - headR * .2, yH + headR * .8, 0], [-.9, .7, 0], headR * (.7 + g), headR * .6, { sweep: .3, glow: s >= 8 ? .7 : 0 });
  if (s >= 7) for (const z of [-1, 1]) G.spike([xh - headR * .25, yH + headR * .72, z * headR * .5], [-.9, .62, z * .35], headR * (s >= 9 ? 1.35 : .7 + (s - 7) * .3), headR * .17, { glow: s >= 9 ? .7 : 0 });
  if (s >= 8) for (const z of [-1, 1]) G.fin([xh - headR * .45, yH - headR * .1, z * headR * .85], [-.85, .1, z * .8], headR * (s >= 9 ? 1.5 : 1.1), headR * .7, { sweep: .3, glow: .8, flap: z * .25 });
  if (s >= 9) {
    G.spike([xh + headR * .25, yH + headR * .88, 0], [-.25, 1, 0], headR * .95, headR * .15, { glow: 1 });
    for (const z of [-1, 1]) G.fin([tl * .05, bodyR * .55, z * bodyR * .6], [-.8, .75, z * .7], .42 * finK, .13, { sweep: .5, flap: z * .3, glow: 1 });
  }

  return { geo: G.build(), jaw: [...jaw, 0], mouth: [end - .04, yH - .02], cheek: [xh + headR * .5, yH - headR * .28, headR * .34], wave: [P.wave[0] / (tl + tail), P.wave[1] * lerp(1.1, .9, g), P.wave[2], tl * .3], neck: long ? Math.min(.16, neckLen * .12) : .03, top: xh };
}
