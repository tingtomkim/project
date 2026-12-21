// 암모나이트·벨렘나이트·오징어·문어 모델. 얼굴과 촉수가 앞(+x)을 봅니다.
import { Geo, KIND, lerp, smooth } from './Geo.js';

export function buildMollusk(P, s) {
  const G = new Geo(), g = s / 9, grown = smooth(g * 1.2), baby = Math.pow(1 - g, 1.5), gl = s >= 8 ? 1 : 0;
  const hr = lerp(.21, .17, grown) * (P.kind === 'coil' ? 1 : .95);
  let hx = 0, hy = 0; // 머리 위치
  const shell = { kind: KIND.SHELL };

  if (P.kind === 'coil' || P.kind === 'hook' || P.kind === 'knot') {
    const pts = [], R = lerp(.4, .52, grown);
    if (P.kind === 'knot') {
      const n = 110;
      for (let i = 0; i <= n; i++) { const t = i / n, a = t * Math.PI * 2 * 2.25; const r = R * (.35 + .5 * t); pts.push([[-R * .3 + Math.sin(a) * r * .85, R * .15 + Math.sin(a * 2 + .6) * r * .55 + Math.cos(a) * .1, Math.cos(a) * r * .8], lerp(.02, .125, Math.sqrt(t)), lerp(.02, .125, Math.sqrt(t)), { ...shell, u: t }]); }
      const e = pts.at(-1)[0]; hx = e[0] + .12; hy = e[1];
    } else {
      const hook = P.kind === 'hook', turns = (hook ? 1.7 : lerp(Math.min(1.6, P.whorls), P.whorls, grown)), n = 150, q = hook ? .62 : 1, cx = hook ? -.42 : 0, cy = hook ? .1 : .12;
      const tubeK = (P.tube || 1) * .32 + .02, aEnd = -Math.PI / 2, k = Math.log((P.whorls > 2.8 ? 1.75 : 2.3) + baby * .3) / (Math.PI * 2);
      for (let i = 0; i <= n; i++) {
        const a = aEnd - (1 - i / n) * turns * Math.PI * 2, r = R * q * Math.exp(k * (a - aEnd)) * .78, th = r * tubeK * 1.45 + .008;
        pts.push([[cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0], th, th * (P.keel ? .78 : .95), { ...shell, u: i / n * (P.ribs / 14) }]);
      }
      const r = R * q * .78, th = r * tubeK * 1.45; hx = cx; hy = cy - r;
      if (hook) for (let i = 1; i <= 14; i++) { const t = i / 14, a = -Math.PI / 2 + Math.max(0, t - .5) * 2 * 2.5; const x = cx + Math.min(t, .5) * 1.0 + Math.cos(a) * .17 * (t > .5 ? 1 : 0), y = hy + (t > .5 ? .17 + Math.sin(a) * .17 : 0); pts.push([[x, y, 0], th * (1.1 + t * .1), th * 1.1, { ...shell, u: P.ribs / 14 * (1 + t * .5) }]); }
      if (hook) { const e = pts.at(-1)[0]; hx = e[0] - .02; hy = e[1] + .05; }
      // 껍데기 장식: 종 특징(spikes) + 6단계부터 자라는 가시
      const sp = (P.spikes ? 6 : 0) + (s >= 5 ? s : 0);
      for (let i = 0; i < sp; i++) { const a = aEnd - .5 - (i / sp) * 5.2, rr = R * q * Math.exp(k * (a - aEnd)) * .78, o = rr * (1 + tubeK * 1.35); G.spike([cx + Math.cos(a) * o, cy + Math.sin(a) * o, 0], [Math.cos(a), Math.sin(a), 0], .05 + .13 * g, .03 + .012 * g, { glow: gl }); }
      if (P.keel) for (let i = 0; i < 22; i++) { const a = aEnd - i * .24, rr = R * Math.exp(k * (a - aEnd)) * .78, o = rr * (1 + tubeK * 1.42); G.ellipsoid([cx + Math.cos(a) * o, cy + Math.sin(a) * o, 0], [.03, .03, .03], { kind: KIND.HORN }, 4, 6); }
      if (s >= 8 && !hook) for (const y of [0, 1, 2]) { const a = 2.2 + y * .5; G.fin([cx + Math.cos(a) * R * .55, cy + Math.sin(a) * R * .55, 0], [Math.cos(a), Math.sin(a), 0], .34, .2, { chordDir: [-Math.sin(a), Math.cos(a), 0], glow: 1, sweep: .2 }); }
    }
    G.tube(pts, 16, [0, 0, 1]);
    const e = pts.at(-1), o = pts.at(-4); // 껍데기 입구 테두리
    if (P.kind !== 'knot') G.tube([[o[0], e[1] * .9, e[2] * .9, shell], [e[0], e[1] * 1.22, e[2] * 1.22, { ...shell, u: 3 }], [e[0].map((v, i) => v + (i ? 0 : .02)), e[1] * 1.0, e[2] * 1.0, { ...shell, u: 3 }]], 16);
  } else if (P.kind === 'cone') {
    const L = lerp(.75, 1.5, grown), r = .2 * P.slim, n = 30, S = [];
    for (let i = 0; i <= n; i++) { const t = i / n; S.push([[-L + L * t, (1 - t) * .05 * L, 0], Math.max(.008, r * Math.pow(t, .8)), Math.max(.008, r * Math.pow(t, .8)), { ...shell, u: t * P.ribs / 10 }]); }
    G.tube(S, 18); G.tube([[[-.06, 0, 0], r * .95, r * .95, shell], [[0, 0, 0], r * 1.2, r * 1.2, { ...shell, u: 3 }], [[.03, 0, 0], r, r, { ...shell, u: 3 }]], 16);
    if (s >= 4) for (const z of [-1, 1]) G.fin([-L * .62, .02, z * r * .4], [-.6, .2, z], .2 + .1 * g, .2, { flap: z * .4, glow: gl, sweep: .3 });
    if (s >= 6) for (let i = 0; i < s - 3; i++) G.spike([-L * (.2 + .6 * i / (s - 3)), r * .8 * (1 - .6 * i / (s - 3)), 0], [-.4, 1, 0], .08 + .07 * g, .03, { glow: gl });
    hx = .06;
  } else if (P.kind === 'octo') {
    const r = .3 + .05 * baby;
    G.body([[-.62, .22, .02, .02], [-.56, .2, r * .6, r * .55], [-.34, .14, r * 1.02, r * .95], [-.1, .05, r * .78, r * .8], [.04, 0, hr, hr]], 24, 18);
    if (s >= 3) for (const z of [-1, 1]) G.fin([-.36, .2, z * r * .8], [-.5, .35, z], .16 + .16 * g, .18, { flap: z * .5, glow: gl, shape: 'paddle' });
    if (s >= 6) for (let i = 0; i < s - 3; i++) G.spike([-.56 + i * .09, .2 + r * .98 * Math.sin(.75 + i * .3), 0], [-.5, 1, 0], .06 + .08 * g, .03, { glow: gl });
  } else { // squid
    const L = lerp(.7, 1.25, grown) * (P.big ? 1.15 : 1), r = lerp(.21, .17, grown);
    G.body([[-L, .0, .012, .012], [-L * .85, 0, r * .42, r * .4], [-L * .5, 0, r * .95, r * .92], [-L * .18, 0, r * 1.05, r * 1.02], [-.02, 0, r * .88, r * .9], [.05, 0, hr * .9, hr * .9]], 26, 18);
    for (const z of [-1, 1]) G.fin([-L * .68, .02, z * r * .35], [-.35, .08, z], lerp(.2, .36, grown), lerp(.26, .5, grown), { flap: z * .55, sweep: .35, glow: gl, shape: s >= 6 ? 'moon' : 'paddle', thick: .05 });
    if (s >= 5) G.fin([-L * .5, r * .85, 0], [-.6, 1, 0], .1 + .16 * g, .22, { glow: gl, sweep: .3 });
    if (s >= 7) for (const z of [-1, 1]) G.spike([-.05, r * .6, z * r * .6], [-.8, .6, z * .4], .22, .035, { glow: gl });
  }

  // 머리와 눈
  G.ellipsoid([hx + hr * .55, hy, 0], [hr * 1.15, hr, hr * 1.02], { kind: KIND.SKIN, u: .8 }, 12, 18);
  const er = hr * lerp(.56, .42, grown) * P.eye;
  for (const z of [-1, 1]) G.eye(hx + hr * .75, hy + hr * .3, z * hr * .84, er, z, .3);
  if (P.kind !== 'squid' && P.kind !== 'octo' && s >= 1) G.fin([hx + hr * .2, hy + hr * .75, 0], [.75, .55, 0], hr * 1.1, hr * 1.5, { chordDir: [-.5, .8, 0], shape: 'paddle', thick: .3, kind: KIND.SHELL });

  // 촉수
  const n = P.kind === 'octo' ? 8 : 10, tl = lerp(.26, .58, grown) * P.tent, fx = hx + hr * 1.35;
  for (let i = 0; i < n; i++) {
    const a = (i + .5) / n * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), long = P.kind === 'squid' && (i === 2 || i === 7) ? 1.7 : 1, pts = [];
    for (let j = 0; j <= 10; j++) {
      const t = j / 10, sp = hr * (.48 + .75 * Math.sin(t * 2.2) * (P.kind === 'octo' ? 1.5 : 1)), r = hr * lerp(.2, .035, Math.pow(t, .8)) * (long > 1 && t > .8 ? 2.2 : 1);
      pts.push([[fx - hr * .3 + t * tl * long, hy - hr * .12 + sa * sp * .8 - t * t * .06, ca * sp], r, r, { kind: KIND.SKIN, u: .95, tent: t, glow: gl * t, pivot: [fx, hy, 0] }]);
    }
    G.tube(pts, 7, [0, .2, 1]);
  }
  G.ellipsoid([fx - hr * .1, hy - hr * .1, 0], [hr * .2, hr * .22, hr * .22], { kind: KIND.MOUTH });
  const flat = P.kind === 'squid' || P.kind === 'octo';
  return { geo: G.build(), jaw: [fx, hy, 0], mouth: [fx + tl * .35, hy], cheek: [hx + hr * 1.05, hy - hr * .28, hr * .36], wave: [2, flat ? .05 : 0, flat ? .04 : .0, -.1], neck: 0, pulse: flat ? .07 : .015, top: hx };
}
