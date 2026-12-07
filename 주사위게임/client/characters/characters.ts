/** 20종 캐릭터. 여기에 항목을 추가하면 선택 화면과 게임에 자동 반영된다. */
export interface Shape {
  plan: 'biped' | 'quad' | 'ape';
  body: [number, number, number];   // 반지름 폭/높이/길이
  pitch: number;                    // 몸 기울기(라디안, +면 상체를 세움)
  leg: [number, number];            // 길이, 굵기
  neck: [number, number, number];   // 길이, 각도, 굵기
  head: [number, number, number];
  snout: [number, number, number];
  tail: [number, number];           // 길이, 굵기
  arm?: [number, number];
  feats: string[];
}
export type AbilityKind = 'nova' | 'charge' | 'spin' | 'slam' | 'breath' | 'chain' | 'frenzy' | 'meteor';
export interface Ability { kind: AbilityKind; name: string; desc: string; icon: string; cd: number; color: number; power: number; range: number }
export interface CharDef {
  id: string; name: string; species: string; desc: string; tag: 'reptile' | 'mammal' | 'element';
  atk: number; spd: number; hp: number; impact: number; size: number; flyer?: boolean;
  colors: { main: number; belly: number; accent: number; eye: number };
  ability: Ability; shape: Shape;
}
const ab = (kind: AbilityKind, icon: string, name: string, desc: string, cd: number, color: number, power: number, range: number): Ability =>
  ({ kind, icon, name, desc, cd, color, power, range });
const col = (main: number, belly: number, accent: number, eye = 0x2b1a12) => ({ main, belly, accent, eye });

export const CHARACTERS: CharDef[] = [
  { id: 'trex', name: '렉시', species: '티라노사우루스', desc: '커다란 턱과 우렁찬 포효! 모든 면에서 믿음직한 공룡의 왕.', tag: 'reptile',
    atk: 1.1, spd: 1, hp: 1.1, impact: 1.1, size: 1, colors: col(0x4fae4a, 0xf3e2a0, 0xe8663c),
    ability: ab('nova', '🦖', '대지의 포효', '사방으로 충격파를 내뿜는다', 7, 0xffc04a, 2.6, 3.2),
    shape: { plan: 'biped', body: [.62, .7, 1], pitch: .35, leg: [.85, .3], neck: [.6, .75, .46], head: [.52, .5, .55], snout: [.4, .29, .5], tail: [1.9, .45], arm: [.4, .11], feats: ['teeth', 'ridge'] } },
  { id: 'raptor', name: '스윕', species: '벨로시랩터', desc: '누구보다 빠른 사냥꾼. 깃털 볏이 자랑이다.', tag: 'reptile',
    atk: .95, spd: 1.3, hp: .85, impact: .85, size: .9, colors: col(0x2f8fb8, 0xe9f1d0, 0xff8a3c),
    ability: ab('frenzy', '💨', '사냥 질주', '7초 동안 빨라지고 공격력이 오른다', 12, 0x62e0ff, 1.8, 1.45),
    shape: { plan: 'biped', body: [.4, .45, .85], pitch: .2, leg: [.95, .2], neck: [.7, .9, .28], head: [.34, .33, .4], snout: [.23, .17, .42], tail: [2, .28], arm: [.55, .1], feats: ['teeth', 'feather'] } },
  { id: 'trice', name: '트리톤', species: '트리케라톱스', desc: '세 개의 뿔로 무엇이든 들이받는 돌격대장.', tag: 'reptile',
    atk: 1.1, spd: .95, hp: 1.15, impact: 1.4, size: 1, colors: col(0xb9834a, 0xf2dfb4, 0x3fa7a0),
    ability: ab('charge', '🐂', '삼각 돌진', '앞으로 돌진하며 모두 부순다', 6, 0xffd06a, 2.4, 1.3),
    shape: { plan: 'quad', body: [.78, .78, 1.15], pitch: 0, leg: [.6, .27], neck: [.4, .25, .56], head: [.5, .5, .5], snout: [.32, .3, .4], tail: [1, .38], feats: ['frill', 'horns3', 'beak'] } },
  { id: 'stego', name: '가시로', species: '스테고사우루스', desc: '등의 골판과 가시 꼬리를 휘두르는 느긋한 친구.', tag: 'reptile',
    atk: 1.15, spd: .88, hp: 1.2, impact: 1.1, size: 1, colors: col(0x6f8f3c, 0xe6e0a0, 0xe8793a),
    ability: ab('spin', '🌀', '꼬리 회전', '빙글빙글 돌며 주변을 휩쓴다', 7, 0xff9a52, .9, 1.9),
    shape: { plan: 'quad', body: [.66, .82, 1.15], pitch: -.12, leg: [.6, .25], neck: [.65, .25, .32], head: [.34, .33, .4], snout: [.22, .2, .28], tail: [1.6, .42], feats: ['plates', 'thago'] } },
  { id: 'brachio', name: '롱이', species: '브라키오사우루스', desc: '구름에 닿을 듯한 긴 목. 발을 구르면 땅이 흔들린다.', tag: 'reptile',
    atk: 1.15, spd: .82, hp: 1.4, impact: 1.3, size: 1.2, colors: col(0x6c8fc9, 0xdfe8f5, 0xf2c14e),
    ability: ab('slam', '🦶', '지진 발구르기', '뛰어올라 땅을 내리친다', 8, 0xd9b077, 3, 2.8),
    shape: { plan: 'quad', body: [.76, .8, 1.15], pitch: .2, leg: [1, .29], neck: [2.1, 1.08, .36], head: [.36, .34, .42], snout: [.27, .2, .24], tail: [1.8, .42], feats: ['spots'] } },
  { id: 'spino', name: '스파이크', species: '스피노사우루스', desc: '등의 거대한 돛이 펼쳐지면 물보라가 인다.', tag: 'reptile',
    atk: 1.1, spd: 1.02, hp: 1.05, impact: 1, size: 1.05, colors: col(0x3d6fa5, 0xe8e2c6, 0xe0484e),
    ability: ab('breath', '🌊', '물대포', '앞으로 강한 물줄기를 쏜다', 7, 0x4ec3ff, .8, 4),
    shape: { plan: 'biped', body: [.58, .66, 1.1], pitch: .25, leg: [.75, .27], neck: [.75, .7, .38], head: [.4, .38, .45], snout: [.25, .2, .75], tail: [2, .42], arm: [.6, .14], feats: ['teeth', 'sail'] } },
  { id: 'ankylo', name: '철퇴', species: '안킬로사우루스', desc: '온몸이 갑옷! 잘 다치지 않고 꼬리 철퇴가 강력하다.', tag: 'reptile',
    atk: 1.05, spd: .85, hp: 1.6, impact: 1.5, size: .95, colors: col(0x8a6b4f, 0xe0cda3, 0x5f9ea0),
    ability: ab('spin', '🔨', '철퇴 폭풍', '꼬리 철퇴를 빠르게 돌린다', 7.5, 0xc9d4da, 1, 1.8),
    shape: { plan: 'quad', body: [.92, .6, 1.2], pitch: 0, leg: [.42, .26], neck: [.35, .25, .45], head: [.46, .4, .44], snout: [.3, .22, .24], tail: [1.4, .34], feats: ['armor', 'club', 'beak'] } },
  { id: 'ptera', name: '윙고', species: '프테라노돈', desc: '하늘을 나는 익룡. 점프를 누르면 공중에서 날갯짓한다.', tag: 'reptile',
    atk: .95, spd: 1.22, hp: .8, impact: .8, size: .95, flyer: true, colors: col(0xd8744a, 0xfbe6c8, 0x4a5fb0),
    ability: ab('slam', '🪽', '급강하 폭격', '높이 솟았다가 내리꽂는다', 6, 0xffe08a, 2.6, 2.4),
    shape: { plan: 'biped', body: [.38, .42, .65], pitch: .35, leg: [.5, .12], neck: [.5, .8, .22], head: [.32, .32, .34], snout: [.13, .12, .65], tail: [.4, .16], feats: ['wings', 'crest', 'beak'] } },
  { id: 'kaiju', name: '고르돈', species: '심해 거대 괴수', desc: '수정이 돋아난 깊은 바다의 거인. 광선을 뿜는다.', tag: 'reptile',
    atk: 1.2, spd: .9, hp: 1.25, impact: 1.2, size: 1.12, colors: col(0x3c5566, 0x9fb7b0, 0x3df5d0, 0x0c3b36),
    ability: ab('breath', '☢️', '심해 광선', '앞으로 강력한 광선을 발사한다', 8, 0x3df5d0, 1, 5),
    shape: { plan: 'biped', body: [.75, .75, 1], pitch: .95, leg: [.8, .4], neck: [.5, 1, .5], head: [.46, .43, .48], snout: [.35, .25, .35], tail: [2.3, .55], arm: [.65, .18], feats: ['crystals', 'horns2', 'teeth'] } },
  { id: 'ape', name: '쿵가', species: '거대 유인원', desc: '바나나를 좋아하는 힘센 장난꾸러기.', tag: 'mammal',
    atk: 1.2, spd: 1, hp: 1.15, impact: 1.25, size: 1.02, colors: col(0x5a4636, 0xc79b72, 0xf2b84b),
    ability: ab('slam', '🦍', '강철 내려치기', '뛰어올라 두 주먹으로 내려친다', 7, 0xffc773, 3.2, 2.5),
    shape: { plan: 'ape', body: [.78, .7, .85], pitch: 1.05, leg: [.6, .29], neck: [.35, 1.05, .45], head: [.47, .5, .43], snout: [.34, .24, .22], tail: [0, 0], arm: [1.25, .27], feats: ['fur', 'earsRound'] } },
  { id: 'dragon', name: '이그니스', species: '드래곤', desc: '전설 속의 불을 뿜는 용. 공중에서 날갯짓할 수 있다.', tag: 'reptile',
    atk: 1.15, spd: 1.08, hp: 1, impact: 1, size: 1.05, flyer: true, colors: col(0xc0392f, 0xf7d08a, 0x6e2a8c, 0x3b1d00),
    ability: ab('breath', '🔥', '화염 브레스', '앞으로 불길을 내뿜는다', 7, 0xff6a1f, .9, 4.4),
    shape: { plan: 'quad', body: [.6, .64, 1.1], pitch: .25, leg: [.72, .23], neck: [1, .95, .34], head: [.4, .37, .43], snout: [.28, .21, .38], tail: [2.2, .4], feats: ['wings', 'horns2', 'ridge', 'teeth'] } },
  { id: 'mammoth', name: '맘모', species: '매머드', desc: '복슬복슬한 빙하시대의 거인. 상아로 밀어붙인다.', tag: 'mammal',
    atk: 1.1, spd: .88, hp: 1.4, impact: 1.45, size: 1.1, colors: col(0x8a5a3b, 0xb98a62, 0x5c3a26),
    ability: ab('charge', '🐘', '상아 돌격', '멈출 수 없는 돌진', 7, 0xe9d8b8, 2.6, 1.35),
    shape: { plan: 'quad', body: [.85, .95, 1.1], pitch: .05, leg: [.8, .32], neck: [.4, .5, .6], head: [.6, .66, .5], snout: [.2, .16, .16], tail: [.5, .1], feats: ['tusks', 'trunk', 'earsBig', 'fur'] } },
  { id: 'saber', name: '송곳니', species: '검치호랑이', desc: '번뜩이는 두 개의 검치. 날렵하고 사납다.', tag: 'mammal',
    atk: 1.15, spd: 1.2, hp: .95, impact: .95, size: .95, colors: col(0xe09a3e, 0xfff0d0, 0x6b3c1a, 0x245c1f),
    ability: ab('charge', '🐯', '번개 도약', '순식간에 앞으로 달려든다', 4.5, 0xffd27a, 1.9, 1.15),
    shape: { plan: 'quad', body: [.5, .55, 1], pitch: .06, leg: [.72, .21], neck: [.45, .65, .38], head: [.46, .43, .4], snout: [.28, .22, .2], tail: [1.3, .13], feats: ['sabers', 'earsCat', 'stripes'] } },
  { id: 'wolf', name: '루나', species: '거대 늑대', desc: '달빛을 받으면 강해지는 은빛 늑대.', tag: 'mammal',
    atk: 1.05, spd: 1.25, hp: .95, impact: .9, size: .95, colors: col(0x8193ab, 0xf1f4fa, 0x46587a, 0x1d4f8a),
    ability: ab('frenzy', '🐺', '달빛 하울링', '울부짖어 8초 동안 강해진다', 12, 0xbfd4ff, 2, 1.35),
    shape: { plan: 'quad', body: [.48, .54, 1], pitch: .08, leg: [.78, .19], neck: [.5, .75, .38], head: [.42, .39, .4], snout: [.2, .18, .34], tail: [1.2, .27], feats: ['earsCat', 'mane'] } },
  { id: 'croc', name: '크로코', species: '거대 악어', desc: '한번 물면 놓지 않는 늪의 지배자.', tag: 'reptile',
    atk: 1.25, spd: .95, hp: 1.15, impact: 1.1, size: 1, colors: col(0x4b7a45, 0xe4dc9d, 0x2f4f36, 0x6b5200),
    ability: ab('spin', '🐊', '데스 롤', '몸을 굴려 주변을 쓸어버린다', 6.5, 0x9be070, .95, 1.7),
    shape: { plan: 'quad', body: [.65, .45, 1.3], pitch: 0, leg: [.36, .21], neck: [.35, .15, .42], head: [.42, .33, .42], snout: [.32, .17, .8], tail: [2, .42], feats: ['ridge', 'teeth'] } },
  { id: 'turtle', name: '꼬북대왕', species: '거대 거북이', desc: '세상에서 가장 단단한 등딱지를 가졌다.', tag: 'reptile',
    atk: 1, spd: .85, hp: 1.8, impact: 1.5, size: 1, colors: col(0x5fae6b, 0xf0e6b0, 0x8a5a34),
    ability: ab('spin', '🐢', '등딱지 팽이', '등딱지로 들어가 빠르게 회전한다', 6, 0x8df0a0, 1, 1.7),
    shape: { plan: 'quad', body: [.85, .5, 1], pitch: 0, leg: [.45, .26], neck: [.6, .5, .26], head: [.42, .4, .42], snout: [.27, .2, .2], tail: [.5, .16], feats: ['shell', 'beak'] } },
  { id: 'fire', name: '볼카노', species: '화염 괴수', desc: '용암에서 태어난 괴수. 불덩이를 비처럼 내린다.', tag: 'element',
    atk: 1.25, spd: 1, hp: .95, impact: 1, size: 1.02, colors: col(0x7a2418, 0xff8a2a, 0xffc23d, 0x5a0f00),
    ability: ab('meteor', '☄️', '불덩이 비', '하늘에서 불덩이를 떨어뜨린다', 9, 0xff5a1f, 1.7, 3.6),
    shape: { plan: 'biped', body: [.7, .7, .9], pitch: .75, leg: [.7, .33], neck: [.45, .95, .46], head: [.48, .46, .48], snout: [.35, .26, .3], tail: [1.7, .45], arm: [.65, .18], feats: ['flames', 'horns2', 'teeth'] } },
  { id: 'ice', name: '프로스트', species: '얼음 괴수', desc: '만년설에서 깨어난 얼음 거인. 주변을 얼려 깨뜨린다.', tag: 'element',
    atk: 1.1, spd: .92, hp: 1.3, impact: 1.2, size: 1.05, colors: col(0x8fd0ea, 0xf3fbff, 0x4a86d8, 0x123d7a),
    ability: ab('nova', '❄️', '절대 영도', '얼음 폭풍으로 모두 얼려 깨뜨린다', 8, 0x9fe8ff, 2.8, 3.4),
    shape: { plan: 'ape', body: [.8, .74, .85], pitch: 1, leg: [.6, .32], neck: [.35, 1, .45], head: [.46, .46, .43], snout: [.3, .22, .22], tail: [0, 0], arm: [1.15, .28], feats: ['ice', 'horns2', 'fur'] } },
  { id: 'volt', name: '썬더', species: '번개 괴수', desc: '번개 구름을 타고 내려온 전기 짐승.', tag: 'element',
    atk: 1.15, spd: 1.22, hp: .9, impact: .9, size: .97, colors: col(0xf2c522, 0xfff8cf, 0x5b3fc4, 0x2a1470),
    ability: ab('chain', '⚡', '연쇄 번개', '가까운 목표들에 번개를 떨어뜨린다', 6, 0xfff06a, 2.3, 4.5),
    shape: { plan: 'quad', body: [.5, .55, .95], pitch: .12, leg: [.78, .2], neck: [.5, .8, .36], head: [.44, .42, .42], snout: [.22, .19, .26], tail: [1.4, .16], feats: ['bolts', 'earsCat', 'stripes'] } },
  { id: 'mutant', name: '뮤톤', species: '돌연변이 괴수', desc: '눈 세 개, 팔 네 개! 무엇으로 변할지 아무도 모른다.', tag: 'element',
    atk: 1.2, spd: 1.02, hp: 1.1, impact: 1.05, size: 1.03, colors: col(0x8a4fc0, 0xd8f5a0, 0x7dff4a, 0x1b4a00),
    ability: ab('breath', '🧪', '독성 폭발', '앞으로 독가스를 내뿜는다', 7, 0x8dff3d, .95, 4),
    shape: { plan: 'biped', body: [.72, .72, .95], pitch: .7, leg: [.72, .32], neck: [.45, .95, .46], head: [.52, .5, .5], snout: [.36, .27, .32], tail: [1.8, .42], arm: [.75, .16], feats: ['eyes3', 'arms4', 'tentacles', 'spots', 'teeth'] } },
];
export const charById = (id: string) => CHARACTERS.find(c => c.id === id) ?? CHARACTERS[0];
