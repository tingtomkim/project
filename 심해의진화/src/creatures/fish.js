// 물고기·새우·게 모델
import { Geo, KIND } from './Geo.js';

export function buildFish(P) {
  const G = new Geo(), { h, w } = P, yj = -h * (P.jaw ? .34 : .22), J = P.jaw;
  G.body([[-.5, 0, h * .12, w * .12], [-.36, 0, h * .3, w * .3], [-.1, 0, h * .86, w * .85], [.12, 0, h, w], [.3, -h * .04, h * .74, w * .86], [.43, -h * .1, h * .36, w * .5], [.5, -h * .12, h * .1, w * .16]], 24, 14);
  if (J) {
    G.body([[.16, yj - h * .3, h * .22, w * .5], [.34, yj - h * .16, h * .26, w * .6], [.475, yj + h * .1, h * .1, w * .24]], 10, 10, { jaw: 1, u: .9 });
    G.ellipsoid([.36, yj + h * .02, 0], [.11, h * .16, w * .5], { kind: KIND.MOUTH, jaw: .4 });
    for (let i = 0; i < 4; i++) for (const z of [-1, 1]) { const x = .32 + i * .04, zz = z * w * (.6 - i * .11); G.spike([x, yj + h * .06, zz], [0, -1, 0], h * .13, .007); G.spike([x, yj - h * .06, zz], [0, 1, 0], h * .1, .006, { jaw: 1 }); }
  }
  const er = P.long ? h * .34 : Math.min(h * .3, .075);
  for (const z of [-1, 1]) G.eye(.31, h * .16, z * w * .72, er, z, .3);
  const f = P.fork;
  if (f > .15) for (const y of [-1, 1]) G.fin([-.47, 0, 0], [-.5 - f * .12, y, 0], .16 + h * .3 + f * .05, .13, { sweep: .2 * f });
  else G.fin([-.46, 0, 0], [-1, 0, 0], .16, P.tall ? h * 1.5 : h * 1.1, { chordDir: [0, 1, 0], shape: 'paddle', thick: .05 });
  if (P.shark) { G.fin([.04, h * .8, 0], [-.5, 1, 0], .2, .17, { sweep: .3 }); for (const z of [-1, 1]) G.fin([.14, -h * .5, z * w * .7], [-.6, -.45, z], .28, .15, { sweep: .3, flap: z * .12 }); G.fin([-.3, h * .3, 0], [-.6, 1, 0], .07, .06); }
  else if (P.tall) for (const y of [-1, 1]) G.fin([-.24, y * h * .55, 0], [-.35, y, 0], .42, .2, { sweep: .15 });
  else {
    G.fin([.02, h * .78, 0], [-.35, 1, 0], P.sail ? h * 1.1 : h * .6, P.long ? .14 : .42, { shape: P.sail ? 'moon' : 'sail', thick: .05, sweep: .3 });
    G.fin([-.16, -h * .62, 0], [-.5, -1, 0], h * .45, .22, { shape: 'sail', thick: .05, sweep: .4 });
  }
  if (!P.shark) for (const z of [-1, 1]) G.fin([.16, -h * .25, z * w * .85], [-.7, -.35, z * .7], .13 + h * .12, .09, { flap: z * .6, shape: 'paddle', thick: .06 });
  if (P.bill) G.spike([.46, -h * .08, 0], [1, 0, 0], .3, .016, { kind: KIND.SKIN });
  return { geo: G.build(), jaw: [.2, yj - h * .1, 0], mouth: [.46, 0], cheek: [.38, -h * .15, h * .2], wave: [4.2, .34, 0, .18], neck: 0, top: .3 };
}

export function buildShrimp() {
  const G = new Geo(), pts = [];
  for (let i = 0; i <= 16; i++) { const t = i / 16, a = -.5 + t * 2.1; pts.push([[-.34 + t * .62 + Math.sin(a) * .06, Math.sin(a) * .2 - .05, 0], .03 + .09 * Math.sin(t * 2.6), .03 + .075 * Math.sin(t * 2.6), { kind: KIND.SHELL, u: t * 1.6 }]); }
  G.tube(pts, 10);
  for (const z of [-1, 1]) {
    G.eye(.3, .17, z * .07, .05, z, .4);
    G.tube([[[.3, .15, z * .03], .009, .009, { tent: 0 }], [[.46, .24, z * .08], .007, .007, { tent: .3 }], [[.3, .4, z * .14], .005, .005, { tent: .7 }], [[-.1, .46, z * .18], .003, .003, { tent: 1 }]], 5);
    for (let i = 0; i < 5; i++) G.fin([.16 - i * .07, .02 - i * .015, z * .04], [-.25, -1, z * .35], .12, .03, { flap: z * .5, kind: KIND.SKIN });
    G.fin([-.36, -.14, 0], [-1, -.1, z * .6], .16, .08, { shape: 'paddle' });
  }
  return { geo: G.build(), jaw: [.3, 0, 0], mouth: [.35, .05], cheek: [.3, .08, .04], wave: [4, .08, .05, .1], neck: 0, top: .3 };
}

export function buildCrab() {
  const G = new Geo();
  G.ellipsoid([0, .02, 0], [.3, .15, .2], { kind: KIND.SHELL }, 12, 18);
  G.ellipsoid([0, -.03, 0], [.26, .1, .17], { kind: KIND.SKIN }, 8, 14);
  for (const x of [-1, 1]) {
    G.tube([[[x * .08, .12, .1], .014, .014, {}], [[x * .1, .24, .13], .012, .012, {}]], 6);
    for (const z of [1]) G.eye(x * .1, .27, .13, .06, z, 0);
    // 집게발
    const o = { pivot: [x * .25, .05, .08], flap: x * .5 };
    G.tube([[[x * .24, .03, .1], .035, .035, o], [[x * .4, .1, .16], .04, .04, o], [[x * .46, .2, .18], .05, .05, o]], 8);
    G.ellipsoid([x * .47, .3, .18], [.085, .12, .07], { ...o, kind: KIND.SHELL }, 8, 10);
    for (const d of [-1, 1]) G.spike([x * .47 + d * .045, .37, .18], [d * .25 - x * .1, 1, 0], .15, .04, { ...o, kind: KIND.SHELL });
    for (let i = 0; i < 3; i++) { const zz = .08 - i * .1, p = { pivot: [x * .22, 0, zz], flap: x * (i % 2 ? .35 : -.35) }; G.tube([[[x * .22, -.02, zz], .026, .026, p], [[x * (.4 - i * .03), .08, zz - .03], .022, .022, p], [[x * (.5 - i * .05), -.17, zz - .05], .008, .008, p]], 6); }
  }
  G.ellipsoid([0, -.01, .17], [.07, .02, .03], { kind: KIND.MOUTH }, 6, 8);
  return { geo: G.build(), jaw: [0, 0, 0], mouth: [0, .2], cheek: [.14, .02, .06], wave: [1, 0, 0, -9], neck: 0, top: 0 };
}
