import type { BlastPat, SpecialAnim, Step } from '../characters/DinosaurData';

/** 특수 스킬·궁극기 동작 틀 30종씩. anim 이 없으면 그 공룡의 원래 특수 동작으로 움직인다 */
export interface Pattern { id: string; name: string; anim: SpecialAnim | null; dur: number; note: string; steps: (r: number) => Step[]; cam?: 'zoom' | 'cutin' }

const ALL = 7;
const arc = (at: number, range: number, a: number, mul: number, kb: number, fx?: 'ring' | 'quake' | 'sonic', stun?: number): Step => ({ type: 'arc', at, range, arc: a, mul, kb, fx, stun });
const dash = (at: number, to: number, dist: number, mul: number, kb: number, o: { hop?: number; side?: number; stun?: number } = {}): Step => ({ type: 'dash', at, to, dist, mul, kb, ...o });
const shot = (at: number, n: number, mul: number): Step => ({ type: 'shot', at, n, mul });
const buff = (at: number, o: { atk?: number; def?: number; heal?: number; time: number }): Step => ({ type: 'buff', at, ...o });
const bl = (at: number, pat: BlastPat, n: number, gap: number, dist: number, r: number, mul: number, kb: number, fx: 'pillar' | 'ring' | 'quake' = 'pillar', stun?: number): Step => ({ type: 'blast', at, pat, n, gap, dist, r, mul, kb, fx, stun });

// ───────── 특수 스킬 30종 (r ≈ 4~6) ─────────
export const SPECIAL_PATTERNS: Pattern[] = [
  { id: 's_rush', name: '러시 바이트', anim: 'charge', dur: 0.9, note: '앞으로 돌진해 부딪힌 적을 모두 물어뜯기', steps: r => [dash(0.1, 0.6, r * 1.3, 1.6, 9), arc(0.7, r * 0.7, 2.2, 1.2, 8)] },
  { id: 's_claw3', name: '트리플 클로', anim: 'flurry', dur: 0.85, note: '앞을 세 번 빠르게 할퀴기', steps: r => [arc(0.2, r * 0.8, 2, 0.9, 3), arc(0.42, r * 0.8, 2, 0.9, 3), arc(0.66, r * 0.9, 2.2, 1.4, 9)] },
  { id: 's_spin', name: '스핀 슬래시', anim: 'whirl', dur: 0.9, note: '제자리에서 돌며 주변을 네 번 베기', steps: r => [0.15, 0.32, 0.5, 0.7].map((t, i) => arc(t, r * 0.75, ALL, i === 3 ? 1.3 : 0.7, i === 3 ? 10 : 3, i === 3 ? 'ring' : undefined)) },
  { id: 's_pound', name: '그라운드 파운드', anim: 'stomp', dur: 0.9, note: '땅을 내리찍어 주변을 기절시키기', steps: r => [arc(0.55, r * 0.9, ALL, 2.2, 12, 'quake', 0.8)] },
  { id: 's_spread', name: '스프레드 샷', anim: 'shoot', dur: 0.8, note: '부채꼴로 에너지 탄 다섯 발', steps: r => [shot(0.4, 5, 1.3 + r * 0.02)] },
  { id: 's_pounce', name: '파운스', anim: 'leap', dur: 0.95, note: '뛰어올라 적 위로 내려찍기', steps: r => [dash(0.1, 0.55, r * 1.2, 0, 0, { hop: 2.6 }), arc(0.6, r * 0.8, ALL, 2.3, 14, 'quake', 0.6)] },
  { id: 's_lash', name: '넥 래시', anim: 'neck', dur: 0.95, note: '긴 목으로 넓게 후려치기', steps: r => [arc(0.45, r * 1.2, 3, 2, 14, 'sonic')] },
  { id: 's_tailcrash', name: '테일 크래시', anim: 'tailslam', dur: 0.9, note: '꼬리로 내려찍어 사방을 날려 버리기', steps: r => [arc(0.55, r * 0.95, ALL, 2.1, 16, 'quake', 0.4)] },
  { id: 's_sweepwave', name: '스윕 웨이브', anim: 'sweep', dur: 0.85, note: '휩쓸어 앞으로 충격파 보내기', steps: r => [arc(0.45, r * 1.3, 2.4, 1.9, 12, 'sonic')] },
  { id: 's_skull', name: '스컬 배시', anim: 'headbutt', dur: 0.85, note: '머리로 들이받아 오래 기절시키기', steps: r => [dash(0.15, 0.45, r * 0.8, 1.5, 12, { stun: 1.2 }), arc(0.5, r * 0.6, 2, 1, 8, 'ring', 1)] },
  { id: 's_onetwo', name: '원투 펀치', anim: 'punch', dur: 0.8, note: '두 번 연달아 주먹질', steps: r => [arc(0.3, r * 0.75, 1.8, 1.1, 6), arc(0.6, r * 0.85, 2, 1.5, 14, 'ring', 0.6)] },
  { id: 's_bounce', name: '바운스 슬램', anim: 'bounce', dur: 1, note: '통통 튀어 올라 두 번 내려앉기', steps: r => [dash(0.05, 0.4, r * 0.6, 0, 0, { hop: 1.8 }), arc(0.42, r * 0.7, ALL, 1.2, 8, 'quake'), dash(0.45, 0.78, r * 0.6, 0, 0, { hop: 2.2 }), arc(0.8, r * 0.85, ALL, 1.6, 12, 'quake', 0.5)] },
  { id: 's_roarblast', name: '로어 블래스트', anim: 'roar', dur: 0.95, note: '포효로 앞을 날려 버리고 주변에 고리 폭발', steps: r => [arc(0.4, r * 1.2, 2.6, 1.5, 14, 'sonic'), arc(0.7, r * 0.7, ALL, 1, 10, 'ring')] },
  { id: 's_line', name: '라인 버스트', anim: null, dur: 0.9, note: '앞으로 한 줄 연속 폭발', steps: r => [bl(0.35, 'line', 5, 0.07, r * 1.6, 1.5, 0.9, 6)] },
  { id: 's_ring', name: '링 버스트', anim: 'stomp', dur: 0.9, note: '나를 둘러싼 여섯 곳이 터지기', steps: r => [bl(0.5, 'ring', 6, 0.04, r * 0.75, 1.6, 0.9, 8, 'ring')] },
  { id: 's_rain', name: '스몰 레인', anim: 'roar', dur: 1, note: '주변에 작은 운석이 여섯 개 떨어지기', steps: r => [bl(0.35, 'rain', 6, 0.08, r * 1.1, 1.5, 0.9, 6)] },
  { id: 's_cross', name: '크로스 버스트', anim: null, dur: 0.95, note: '십자 모양으로 퍼지는 폭발', steps: r => [bl(0.4, 'cross', 8, 0.05, r * 1.2, 1.4, 0.8, 7)] },
  { id: 's_fan', name: '팬 버스트', anim: 'shoot', dur: 0.85, note: '앞쪽 부채꼴 다섯 곳 폭발', steps: r => [bl(0.4, 'fan', 5, 0.04, r * 1.1, 1.6, 0.9, 8, 'ring')] },
  { id: 's_hunt', name: '헌팅 스트라이크', anim: null, dur: 0.95, note: '가까운 적 네 마리 머리 위로 벼락처럼 내리치기', steps: r => [bl(0.4, 'near', 4, 0.09, r * 1.6, 1.3, 1.1, 5, 'pillar', 0.4)] },
  { id: 's_spiral', name: '스파이럴 버스트', anim: 'whirl', dur: 1, note: '나선을 그리며 바깥으로 퍼지는 폭발', steps: r => [bl(0.3, 'spiral', 7, 0.05, r * 1.2, 1.4, 0.75, 6)] },
  { id: 's_scatter', name: '스캐터 크래시', anim: 'flurry', dur: 0.9, note: '앞쪽에 흩뿌리듯 여섯 번 폭발', steps: r => [bl(0.3, 'front', 6, 0.06, r * 1.2, 1.4, 0.8, 5)] },
  { id: 's_trail', name: '트레일 차지', anim: 'charge', dur: 1, note: '돌진한 뒤 지나간 길이 폭발', steps: r => [dash(0.08, 0.45, r * 1.2, 1.1, 6), bl(0.5, 'line', 4, 0.05, -r * 1.1, 1.4, 0.8, 6)] },
  { id: 's_leapring', name: '리프 링', anim: 'leap', dur: 1, note: '뛰어올라 착지하며 둥글게 폭발', steps: r => [dash(0.08, 0.5, r, 0, 0, { hop: 2.8 }), arc(0.53, r * 0.6, ALL, 1.2, 8, 'quake'), bl(0.58, 'ring', 6, 0.03, r * 0.75, 1.5, 0.9, 10, 'ring')] },
  { id: 's_vortex', name: '보텍스 풀', anim: 'whirl', dur: 1.05, note: '앞에 소용돌이를 만들어 적을 빨아들이고 터뜨리기', steps: r => [bl(0.25, 'line', 1, 0, r, r * 0.8, 0.5, -10, 'ring'), bl(0.55, 'line', 1, 0, r, r * 0.6, 1.8, 10, 'quake', 0.5)] },
  { id: 's_guard', name: '가드 카운터', anim: 'stomp', dur: 0.9, note: '몸을 단단히 하고 주변을 밀쳐내기', steps: r => [buff(0.2, { def: 0.5, time: 4 }), arc(0.55, r * 0.9, ALL, 1.5, 14, 'ring')] },
  { id: 's_warcry', name: '워 크라이', anim: 'roar', dur: 0.95, note: '함성으로 공격력을 올리고 적을 날리기', steps: r => [buff(0.25, { atk: 1.3, time: 5 }), arc(0.5, r * 1.1, ALL, 1.2, 12, 'sonic')] },
  { id: 's_zigzag', name: '지그재그 대시', anim: 'charge', dur: 1, note: '지그재그로 두 번 돌진', steps: r => [dash(0.05, 0.42, r, 1.2, 8, { side: 0.6 }), dash(0.48, 0.85, r, 1.4, 10, { side: -0.6 })] },
  { id: 's_burstshot', name: '버스트 샷', anim: 'shoot', dur: 0.95, note: '세 발씩 두 번 쏘고 앞쪽 폭발', steps: r => [shot(0.25, 3, 1), shot(0.45, 3, 1), bl(0.65, 'front', 3, 0.05, r, 1.5, 0.9, 6, 'ring')] },
  { id: 's_tailring', name: '테일 링', anim: 'tailslam', dur: 0.95, note: '꼬리를 휘두르고 주위 네 곳 폭발', steps: r => [arc(0.4, r * 0.8, ALL, 1.2, 10), bl(0.6, 'ring', 4, 0.05, r * 0.9, 1.6, 0.9, 8, 'quake')] },
  { id: 's_chain', name: '체인 헤드', anim: 'headbutt', dur: 1, note: '들이받고 앞으로 폭발이 이어지기', steps: r => [dash(0.1, 0.4, r * 0.7, 1.3, 8, { stun: 0.6 }), bl(0.45, 'line', 3, 0.07, r * 1.4, 1.5, 0.9, 8, 'quake')] },
];

// ───────── 궁극기 30종 (r ≈ 8~11) ─────────
export const ULT_PATTERNS: Pattern[] = [
  { id: 'u_nova', name: '노바', anim: 'roar', dur: 1.25, cam: 'cutin', note: '포효 후 거대한 에너지 충격파 3연속', steps: r => [arc(0.3, r * 0.75, ALL, 2.2, 12, 'ring'), arc(0.55, r * 0.9, ALL, 2.2, 16, 'sonic'), arc(0.82, r * 1.1, ALL, 2.8, 24, 'ring', 1)] },
  { id: 'u_meteor', name: '메테오', anim: 'leap', dur: 1.25, cam: 'cutin', note: '하늘 높이 뛰어올라 운석처럼 내리꽂기', steps: r => [dash(0.08, 0.6, 8, 0, 0, { hop: 4.5 }), arc(0.66, r * 0.85, ALL, 4, 26, 'quake', 1.3), arc(0.82, r * 1.1, ALL, 1.6, 10, 'ring')] },
  { id: 'u_storm', name: '스톰', anim: 'whirl', dur: 1.25, cam: 'cutin', note: '빙글빙글 돌며 폭풍처럼 다단 히트', steps: r => [...[0.15, 0.27, 0.39, 0.51, 0.63].map(t => arc(t, r * 0.7, ALL, 0.9, 5, 'ring')), arc(0.85, r, ALL, 2.6, 22, 'sonic', 0.8)] },
  { id: 'u_rampage', name: '램페이지', anim: 'charge', dur: 1.25, cam: 'cutin', note: '세 번 돌진해 모두 짓밟기', steps: r => [dash(0.05, 0.3, 8, 1.6, 10), dash(0.33, 0.58, 8, 1.6, 10, { side: 0.9 }), dash(0.6, 0.82, 8, 1.8, 12, { side: -0.9 }), arc(0.9, r * 0.8, ALL, 2.2, 20, 'quake', 1)] },
  { id: 'u_quake', name: '어스퀘이크', anim: 'stomp', dur: 1.25, cam: 'cutin', note: '땅을 세 번 굴러 점점 커지는 지진', steps: r => [arc(0.25, r * 0.6, ALL, 1.6, 10, 'quake', 0.5), arc(0.5, r * 0.85, ALL, 1.9, 14, 'quake', 0.7), arc(0.78, r * 1.15, ALL, 2.6, 22, 'quake', 1.2)] },
  { id: 'u_barrage', name: '배라지', anim: 'shoot', dur: 1.25, cam: 'cutin', note: '에너지 탄을 잔뜩 쏘고 마무리 폭발', steps: r => [shot(0.25, 7, 1.6), shot(0.45, 7, 1.6), arc(0.8, r * 0.9, ALL, 2.2, 18, 'ring')] },
  { id: 'u_meteorrain', name: '메테오 레인', anim: 'roar', dur: 1.4, cam: 'cutin', note: '하늘에서 운석 열네 개가 쏟아지기', steps: r => [bl(0.25, 'rain', 14, 0.045, r * 1.05, 2, 1.3, 10, 'pillar', 0.3)] },
  { id: 'u_cross', name: '저지먼트 크로스', anim: 'stomp', dur: 1.3, cam: 'cutin', note: '거대한 십자 폭발이 사방으로 뻗기', steps: r => [arc(0.3, r * 0.5, ALL, 1.5, 12, 'quake', 0.5), bl(0.4, 'cross', 16, 0.03, r * 1.2, 1.9, 1.1, 10)] },
  { id: 'u_spiral', name: '스파이럴 인페르노', anim: 'whirl', dur: 1.4, cam: 'cutin', note: '나선으로 퍼지는 열여섯 번의 폭발', steps: r => [bl(0.2, 'spiral', 16, 0.04, r * 1.1, 1.9, 0.95, 8)] },
  { id: 'u_line', name: '카타클리즘 라인', anim: 'roar', dur: 1.3, cam: 'cutin', note: '앞으로 길게 갈라지는 폭발 후 전방위 충격파', steps: r => [bl(0.25, 'line', 8, 0.05, r * 1.6, 2.2, 1.6, 12, 'quake'), arc(0.85, r * 0.8, ALL, 1.8, 18, 'ring', 0.8)] },
  { id: 'u_doomring', name: '둠 링', anim: 'stomp', dur: 1.35, cam: 'cutin', note: '안쪽 고리와 바깥 고리가 차례로 폭발', steps: r => [bl(0.3, 'ring', 8, 0.02, r * 0.5, 2, 1.3, 10, 'ring'), bl(0.6, 'ring', 12, 0.02, r * 0.95, 2, 1.5, 16, 'pillar', 0.6)] },
  { id: 'u_hunters', name: '헌터스 마크', anim: 'leap', dur: 1.35, cam: 'cutin', note: '가까운 적 여덟 마리에게 차례로 낙뢰', steps: r => [bl(0.25, 'near', 8, 0.07, r * 1.4, 2, 2, 8, 'pillar', 0.6)] },
  { id: 'u_fan', name: '팬 템페스트', anim: 'shoot', dur: 1.3, cam: 'cutin', note: '부채꼴 폭발 두 겹', steps: r => [bl(0.3, 'fan', 9, 0.025, r * 0.7, 1.9, 1.3, 10, 'ring'), bl(0.6, 'fan', 9, 0.025, r * 1.25, 2, 1.5, 14)] },
  { id: 'u_frontbarrage', name: '프론트 배라지', anim: 'flurry', dur: 1.35, cam: 'cutin', note: '앞쪽을 폭발로 뒤덮는 열네 번의 연타', steps: r => [bl(0.2, 'front', 14, 0.04, r * 1.2, 1.8, 1.1, 8)] },
  { id: 'u_vortex', name: '블랙 보텍스', anim: 'whirl', dur: 1.4, cam: 'cutin', note: '거대한 소용돌이로 적을 모으고 대폭발', steps: r => [bl(0.2, 'line', 1, 0, r * 0.6, r * 0.9, 0.6, -14, 'ring'), bl(0.4, 'line', 1, 0, r * 0.6, r * 0.9, 0.6, -14, 'ring'), bl(0.75, 'line', 1, 0, r * 0.6, r * 0.8, 4, 24, 'quake', 1.2)] },
  { id: 'u_comet', name: '코멧 다이브', anim: 'leap', dur: 1.35, cam: 'cutin', note: '혜성처럼 떨어져 여덟 곳이 폭발', steps: r => [dash(0.08, 0.55, 7, 0, 0, { hop: 5 }), arc(0.6, r * 0.6, ALL, 2.6, 18, 'quake', 1), bl(0.65, 'ring', 8, 0.025, r * 0.9, 2, 1.4, 14)] },
  { id: 'u_chain', name: '체인 램페이지', anim: 'charge', dur: 1.35, cam: 'cutin', note: '돌진한 길을 따라 폭발이 연쇄', steps: r => [dash(0.05, 0.45, 10, 1.8, 12), bl(0.5, 'line', 7, 0.04, -r * 1.1, 2, 1.6, 12, 'quake', 0.5)] },
  { id: 'u_skyfall', name: '스카이폴', anim: 'roar', dur: 1.4, cam: 'cutin', note: '가까운 적 조준 + 무작위 낙하 폭격', steps: r => [bl(0.2, 'near', 6, 0.05, r * 1.3, 1.8, 1.6, 8), bl(0.5, 'rain', 8, 0.04, r, 2, 1.2, 10)] },
  { id: 'u_quakecross', name: '퀘이크 크로스', anim: 'stomp', dur: 1.3, cam: 'cutin', note: '지진 후 갈라지는 십자 균열', steps: r => [arc(0.3, r * 0.8, ALL, 2.2, 14, 'quake', 0.8), bl(0.5, 'cross', 12, 0.035, r * 1.1, 1.8, 1.3, 12, 'quake')] },
  { id: 'u_echo', name: '소닉 에코', anim: 'neck', dur: 1.3, cam: 'cutin', note: '메아리치는 음파 네 번', steps: r => [0.25, 0.42, 0.6, 0.8].map((t, i) => arc(t, r * (0.8 + i * 0.15), i % 2 ? ALL : 3, 1.6 + i * 0.3, 10 + i * 4, 'sonic', i === 3 ? 1 : undefined)) },
  { id: 'u_cyclone', name: '테일 사이클론', anim: 'tailslam', dur: 1.35, cam: 'cutin', note: '꼬리 회오리 후 바깥 고리 폭발', steps: r => [...[0.15, 0.3, 0.45].map(t => arc(t, r * 0.7, ALL, 1, 6, 'ring')), bl(0.65, 'ring', 10, 0.03, r * 0.95, 1.9, 1.5, 16)] },
  { id: 'u_twinnova', name: '트윈 노바', anim: 'roar', dur: 1.35, cam: 'cutin', note: '두 번의 대폭발과 폭발 고리', steps: r => [arc(0.3, r, ALL, 2.6, 18, 'ring'), arc(0.6, r * 1.1, ALL, 2.6, 20, 'sonic'), bl(0.75, 'ring', 8, 0.02, r * 0.7, 1.8, 1, 10, 'pillar', 0.8)] },
  { id: 'u_headwave', name: '헤드 웨이브', anim: 'headbutt', dur: 1.3, cam: 'cutin', note: '들이받은 충격이 앞으로 파도처럼 번지기', steps: r => [dash(0.08, 0.35, 6, 1.8, 12, { stun: 1 }), bl(0.4, 'line', 6, 0.05, r * 1.4, 2.2, 1.6, 14, 'quake'), arc(0.85, r * 0.7, ALL, 1.5, 14, 'quake')] },
  { id: 'u_fury', name: '퓨리 피스트', anim: 'punch', dur: 1.35, cam: 'cutin', note: '여섯 번 난타 후 강력한 마무리', steps: r => [...[0.12, 0.22, 0.32, 0.42, 0.52, 0.62].map(t => arc(t, r * 0.6, 2.4, 0.8, 4)), arc(0.82, r * 0.95, ALL, 3, 24, 'ring', 1)] },
  { id: 'u_bounce', name: '바운스 퀘이크', anim: 'bounce', dur: 1.4, cam: 'cutin', note: '세 번 튀어 올라 지진을 일으키기', steps: r => [dash(0.03, 0.28, 3, 0, 0, { hop: 2.5 }), arc(0.3, r * 0.6, ALL, 1.5, 10, 'quake'), dash(0.33, 0.58, 3, 0, 0, { hop: 3 }), arc(0.6, r * 0.8, ALL, 1.8, 14, 'quake'), dash(0.63, 0.86, 3, 0, 0, { hop: 3.5 }), arc(0.88, r, ALL, 2.6, 22, 'quake', 1.2)] },
  { id: 'u_sweepstorm', name: '스윕 스톰', anim: 'sweep', dur: 1.3, cam: 'cutin', note: '충격파 세 번과 부채꼴 폭발', steps: r => [arc(0.2, r, 2.4, 1.4, 10, 'sonic'), arc(0.4, r * 1.1, 2.4, 1.6, 12, 'sonic'), arc(0.6, r * 1.2, 2.6, 1.9, 16, 'sonic'), bl(0.75, 'fan', 7, 0.03, r, 1.8, 1.1, 10)] },
  { id: 'u_overdrive', name: '오버드라이브', anim: 'roar', dur: 1.3, cam: 'cutin', note: '공격력을 크게 올리고 체력 회복 후 충격파', steps: r => [buff(0.2, { atk: 1.5, heal: 0.25, time: 8 }), arc(0.5, r * 0.9, ALL, 2.2, 16, 'ring'), arc(0.8, r * 1.1, ALL, 2.4, 20, 'sonic', 0.8)] },
  { id: 'u_starburst', name: '스타버스트', anim: 'shoot', dur: 1.35, cam: 'cutin', note: '열두 발 탄막 후 조준 폭격', steps: r => [shot(0.2, 12, 1.5), bl(0.5, 'near', 6, 0.06, r * 1.3, 1.9, 1.7, 10, 'ring')] },
  { id: 'u_dspiral', name: '더블 스파이럴', anim: 'whirl', dur: 1.4, cam: 'cutin', note: '두 갈래 나선 폭발과 마무리 고리', steps: r => [bl(0.2, 'spiral', 10, 0.035, r, 1.8, 1, 8), bl(0.25, 'spiral', 10, 0.035, -r, 1.8, 1, 8), arc(0.85, r * 0.9, ALL, 2, 18, 'ring')] },
  { id: 'u_apocalypse', name: '아포칼립스', anim: 'roar', dur: 1.5, cam: 'cutin', note: '온 하늘이 무너지듯 스무 곳 폭격 후 대폭발', steps: r => [bl(0.15, 'rain', 20, 0.03, r * 1.15, 1.9, 1.1, 8), arc(0.88, r * 1.1, ALL, 2.8, 24, 'quake', 1)] },
];

/** 같은 틀을 고르게 나눠 준다: 덜 쓰인 틀 · 같은 속성에서 안 겹치는 틀 · 동작이 맞는 틀 순 */
export function assign<K>(keys: { id: string; anim: SpecialAnim; el: K; avoid?: SpecialAnim; pair?: string; fix?: string }[], pats: Pattern[], hash: (s: string) => number) {
  const pairs = new Set<string>(), used = new Map<string, number>(), byEl = new Map<K, Set<string>>(), out = new Map<string, Pattern>();
  // 이름이 정해진 공룡은 이름에 맞는 틀을 먼저 가져간다
  for (const k of [...keys.filter(k => k.fix), ...keys.filter(k => !k.fix)]) {
    const seen = byEl.get(k.el) ?? new Set<string>(); byEl.set(k.el, seen);
    let best: Pattern = pats[0], bs = Infinity;
    pats.forEach((p, i) => {
      const a = p.anim ?? k.anim;
      const s = (used.get(p.id) ?? 0) * 10 + (seen.has(p.id) ? 100 : 0) + (k.pair && pairs.has(k.pair + p.id) ? 60 : 0) + (k.avoid && a === k.avoid ? 40 : 0) + (p.anim && p.anim !== k.anim && !k.avoid ? 3 : 0) + ((hash(k.id) + i * 7) % pats.length) / pats.length;
      if (k.fix ? p.id === k.fix : s < bs) { bs = s; best = p; }
    });
    used.set(best.id, (used.get(best.id) ?? 0) + 1); seen.add(best.id); if (k.pair) pairs.add(k.pair + best.id); out.set(k.id, best);
  }
  return out;
}
