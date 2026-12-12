/*
 * 챕터 데이터
 * ─────────────────────────────────────────────
 * 새 챕터를 추가하는 방법
 *   1) type: 'svg'   → js/art/scenes.js 에 배경(scene)을 추가하고 items 에 물건 키를 적습니다.
 *      type: 'image' → assets/images 에 그림을 넣고, 각 물건의 boxes(0~100 % 좌표)를 적습니다.
 *   2) 아래 CHAPTERS 배열에 객체를 하나 추가합니다. 게임 코드는 수정할 필요가 없습니다.
 *
 * 물건 공통 필드
 *   key    : 고유 키 (도감 저장에 사용)
 *   name   : 화면에 보이는 이름
 *   action : 고양이 행동 (eat, carry, drool, play, hunt, happy, push, hide, floured,
 *                         jump, chase, sniff, walk, surprise)
 *   fx     : 장면 연출 (fly, stay, fall, tip, break, wobble, puff, squish, spin,
 *                         runaway, flyaway, hop, bounce)
 *   say    : 고양이 말풍선
 *
 * 별점 기준
 *   star2 : 이 시간(초) 안에 클리어하면 별 2개
 *   star3 : 이 시간(초) 안에 클리어 + 힌트 maxHints3 개 이하 사용 시 별 3개
 */
window.CG = window.CG || {};

CG.Data = {
  // true 이면 모든 챕터가 처음부터 열려 있습니다. (false 로 바꾸면 순서대로 해금)
  unlockAll: true,

  worlds: [
    { id: 'home', name: '우리 집', desc: '고양이의 하루가 시작되는 곳', emoji: '🏠' },
    { id: 'gallery', name: '그림 속 대소동', desc: '진짜 그림 속에서 찾아보세요!', emoji: '🖼️' },
  ],

  chapters: [
    /* ───────── CHAPTER 1 ───────── */
    {
      id: 'ch1', world: 'home', no: 1, type: 'svg', scene: 'living',
      title: '배고픈 고양이의 등장',
      meter: { label: '배부름', icon: '🍗' },
      catMood: 'normal',
      fatten: true,            // 찾을수록 고양이가 통통해짐
      intro: [
        '딸깍! 고양이 문이 열리고 주황 줄무늬 고양이가 들어왔어요.',
        '거실은 물건들로 어질러져 있어요.',
        '“배고파옹…” 거실 어딘가에 숨은 먹을 것들을 찾아 주세요!',
      ],
      outro: { img: 'assets/images/ch1_full_cat.png', text: '배가 빵빵! 통통하고 행복해진 고양이. 이제 슬슬 주방이 궁금해지는데…' },
      time: 240, star2: 160, star3: 100, maxHints3: 1,
      decoys: ['d_book', 'd_ball', 'd_block', 'd_yarn', 'd_sock', 'd_star', 'd_button', 'd_leaf'],
      items: [
        { key: 'goldfish', name: '금붕어', action: 'drool', fx: 'stay', say: '꿀꺽… 금붕어는 눈으로만 먹을게!' },
        { key: 'tuna', name: '참치캔', action: 'eat', fx: 'fly', say: '참치캔이다! 냠냠냠~' },
        { key: 'catfood', name: '고양이 사료', action: 'eat', fx: 'fly', say: '바삭바삭 사료 최고!' },
        { key: 'fish', name: '생선', action: 'carry', fx: 'fly', say: '생선 물고 총총총~' },
        { key: 'milk', name: '우유', action: 'eat', fx: 'fly', say: '할짝할짝 우유 한 모금~' },
        { key: 'treat', name: '고양이 간식', action: 'happy', fx: 'fly', say: '간식이다! 오늘 운 좋은 날!' },
        { key: 'fishtoy', name: '생선 장난감', action: 'play', fx: 'bounce', say: '생선 장난감! 퍽퍽 냥냥펀치!' },
        { key: 'mousedoll', name: '쥐 인형', action: 'hunt', fx: 'fly', say: '쥐 인형 발견… 덮친다!' },
        { key: 'bowl', name: '고양이 밥그릇', action: 'happy', fx: 'fly', say: '내 밥그릇! 밥 줘옹~' },
        { key: 'waterbowl', name: '물그릇', action: 'eat', fx: 'fly', say: '찹찹찹, 시원하다!' },
      ],
    },

    /* ───────── CHAPTER 2 ───────── */
    {
      id: 'ch2', world: 'home', no: 2, type: 'svg', scene: 'kitchen',
      title: '장난꾸러기 고양이의 주방 습격',
      meter: { label: '장난', icon: '😼' },
      catMood: 'naughty',
      intro: [
        '배가 부른 고양이가 어슬렁어슬렁 주방으로 들어왔어요.',
        '“심심한데… 저거 건드려 볼까?”',
        '주방 물건을 찾아서 고양이의 장난을 도와주세요! (만화니까 괜찮아요)',
      ],
      outro: { img: 'assets/images/kitchen_chaos.png', text: '주방이 엉망진창! 그런데 고양이는 아무 일도 없었다는 듯 얌전히 앉아 있네요…' },
      time: 240, star2: 170, star3: 110, maxHints3: 1,
      decoys: ['d_apple', 'd_carrot', 'd_jar', 'd_leaf', 'd_star', 'd_button', 'd_book', 'd_ball'],
      items: [
        { key: 'cup', name: '유리컵', action: 'push', fx: 'fall', say: '툭… 툭… 떨어뜨려야지!' },
        { key: 'wineglass', name: '유리잔', action: 'push', fx: 'tip', say: '넘어뜨리기 성공!' },
        { key: 'plate', name: '접시', action: 'push', fx: 'fall', say: '접시야, 잘 가~' },
        { key: 'glassbowl', name: '유리그릇', action: 'push', fx: 'break', say: '와장창! (난 모르는 일이다옹)' },
        { key: 'pot', name: '냄비', action: 'hide', fx: 'fly', say: '냄비 속이 딱 맞아! 아늑해~' },
        { key: 'ladle', name: '국자', action: 'play', fx: 'wobble', say: '톡톡! 이거 움직인다!' },
        { key: 'flour', name: '밀가루 봉지', action: 'floured', fx: 'puff', say: '에취! 하얀 고양이가 됐다!' },
        { key: 'sponge', name: '스펀지', action: 'play', fx: 'squish', say: '폭신폭신 꾹꾹이~' },
        { key: 'spoon', name: '숟가락', action: 'play', fx: 'spin', say: '숟가락 하키 한 판!' },
        { key: 'mitt', name: '주방 장갑', action: 'hunt', fx: 'wobble', say: '장갑 괴물이다! 공격!' },
      ],
    },

    /* ───────── CHAPTER 3 ───────── */
    {
      id: 'ch3', world: 'home', no: 3, type: 'svg', scene: 'room',
      title: '사냥 본능 발동! 아들 방 습격',
      meter: { label: '사냥', icon: '🎯' },
      catMood: 'hunter',
      intro: [
        '고양이가 살금살금 아들 방으로 들어갔어요.',
        '번쩍! 고양이의 눈빛이 날카롭게 변했어요.',
        '방 안 어딘가에서 작은 친구들이 꼼지락거려요. 모두 찾아 주세요!',
      ],
      outro: { img: 'assets/images/good_night.png', text: '사냥(?)을 마친 고양이는 의기양양! 그리고… 아들 옆에서 꿀잠. 고양이의 하루 끝!' },
      time: 270, star2: 190, star3: 120, maxHints3: 1,
      alive: true,
      decoys: ['d_block', 'd_ball', 'd_book', 'd_star', 'd_sock', 'd_crayon', 'd_robot', 'd_button'],
      items: [
        { key: 'mouse', name: '쥐', action: 'jump', fx: 'runaway', say: '점프! 잡았다… 놓아줬다옹~' },
        { key: 'spider', name: '거미', action: 'play', fx: 'bounce', say: '톡! 거미야 안녕?' },
        { key: 'cockroach', name: '바퀴벌레', action: 'chase', fx: 'runaway', say: '거기 서! 다다다다!' },
        { key: 'butterfly', name: '나비', action: 'jump', fx: 'flyaway', say: '나비야 같이 놀자! 폴짝!' },
        { key: 'ant', name: '개미', action: 'sniff', fx: 'stay', say: '흠… 개미는 관찰만 할게.' },
        { key: 'cricket', name: '귀뚜라미', action: 'walk', fx: 'hop', say: '귀뚤귀뚤… 소리가 여기서 났어!' },
        { key: 'lizard', name: '작은 도마뱀', action: 'hunt', fx: 'runaway', say: '사냥 자세… 엉덩이 실룩실룩!' },
        { key: 'centipede', name: '지네', action: 'surprise', fx: 'runaway', say: '으앗! 다리가 너무 많아!' },
        { key: 'fly', name: '파리', action: 'jump', fx: 'flyaway', say: '윙윙이 잡기! …허공만 잡았다.' },
        { key: 'toymouse', name: '장난감 쥐', action: 'happy', fx: 'fly', say: '장난감 쥐! 이건 내 거야!' },
      ],
    },

    /* ───────── 보너스 : 진짜 그림 속 숨은그림찾기 ───────── */
    {
      id: 'g1', world: 'gallery', no: 1, type: 'image',
      img: 'assets/images/kitchen_chaos.png', imgW: 1376, imgH: 768,
      title: '그림 속 주방 대소동',
      meter: { label: '발견', icon: '🔎' },
      catMood: 'naughty',
      intro: ['프라이팬이 날아다니는 대소동 주방!', '그림 속에 숨은 물건 12개를 모두 찾아 주세요.', '손가락 두 개(또는 마우스 휠)로 확대할 수 있어요.'],
      outro: { img: 'assets/images/kitchen_chaos.png', text: '대소동 속에서도 모두 찾아냈어요! 눈썰미 최고!' },
      time: 240, star2: 150, star3: 90, maxHints3: 1,
      items: [
        { key: 'g1_pan', name: '프라이팬', boxes: [[39, 8, 57, 27]], action: 'surprise', say: '프라이팬이 날아간다!' },
        { key: 'g1_mouse', name: '도망가는 쥐', boxes: [[71, 18, 81, 37]], action: 'hunt', say: '저 녀석! 거기 서라!' },
        { key: 'g1_flour', name: '밀가루 봉지', boxes: [[56, 60, 73, 82]], action: 'floured', say: '에취! 밀가루 폭탄!' },
        { key: 'g1_milk', name: '우유병', boxes: [[76, 66, 87, 80]], action: 'eat', say: '쏟아진 우유는 내 몫!' },
        { key: 'g1_whisk', name: '거품기', boxes: [[17, 55, 27, 67]], action: 'play', say: '빙글빙글 거품기!' },
        { key: 'g1_teapot', name: '파란 주전자', boxes: [[79, 44, 92, 60]], action: 'sniff', say: '킁킁, 차 냄새가 나.' },
        { key: 'g1_apple', name: '빨간 사과', boxes: [[84, 79, 91, 91]], action: 'play', say: '데굴데굴 사과 굴리기!' },
        { key: 'g1_book', name: '요리책', boxes: [[81, 17, 90, 35]], action: 'sniff', say: '생선 요리 페이지는 어디지?' },
        { key: 'g1_pin', name: 'CHEF 밀대', boxes: [[78, 4, 93, 14]], action: 'push', say: '밀대 굴리기 대회!' },
        { key: 'g1_towel', name: '체크 행주', boxes: [[6, 61, 14, 76]], action: 'play', say: '행주 줄다리기!' },
        { key: 'g1_lid', name: '냄비 뚜껑', boxes: [[26, 33, 31.5, 44]], action: 'jump', say: '뚜껑 원반 던지기!' },
        { key: 'g1_bell', name: '고양이 방울', boxes: [[50.5, 52, 53.5, 56.5]], action: 'happy', say: '딸랑딸랑~ 내 방울이다!' },
      ],
    },
    {
      id: 'g2', world: 'gallery', no: 2, type: 'image',
      img: 'assets/images/laundry_secret.png', imgW: 1248, imgH: 832,
      title: '세탁실의 비밀',
      meter: { label: '발견', icon: '🔎' },
      catMood: 'normal',
      intro: ['세탁기에서 양말이 쏟아져 나오는 수상한 세탁실!', '바닥엔 보라색 소용돌이까지…?', '그림 속 숨은 것 12개를 찾아 주세요.'],
      outro: { img: 'assets/images/laundry_secret.png', text: '사라진 양말의 비밀은… 고양이만 알고 있어요. 쉿!' },
      time: 240, star2: 150, star3: 90, maxHints3: 1,
      items: [
        { key: 'g2_basket', name: '빨래 바구니', boxes: [[84, 52, 100, 78]], action: 'hide', say: '바구니 속은 내 자리!' },
        { key: 'g2_bigq', name: '큰 물음표', boxes: [[76, 14, 85, 37]], action: 'surprise', say: '양말이 왜 사라지지?' },
        { key: 'g2_smallq', name: '작은 물음표', boxes: [[69, 29, 72.5, 37], [72, 40, 75.5, 46.5], [85, 32, 89, 40]], thumb: [72, 40, 75.5, 46.5], action: 'sniff', say: '여기도 물음표가 있네?' },
        { key: 'g2_portal', name: '보라색 소용돌이', boxes: [[48, 81, 86, 100]], action: 'surprise', say: '양말이 빨려 들어간다!' },
        { key: 'g2_dial', name: '세탁기 다이얼', boxes: [[33, 13, 46, 23]], action: 'play', say: '돌려 돌려 다이얼!' },
        { key: 'g2_drawer', name: '세제 투입구', boxes: [[19.5, 15.5, 30.5, 21.5]], action: 'sniff', say: '킁킁, 뽀송한 냄새.' },
        { key: 'g2_yellow', name: '노란 양말', boxes: [[34, 52, 40, 67]], action: 'carry', say: '노란 양말 득템!' },
        { key: 'g2_wallsock', name: '세탁기에 걸린 양말', boxes: [[11, 49, 16, 73]], action: 'jump', say: '저기 매달린 양말 잡기!' },
        { key: 'g2_filter', name: '필터 뚜껑', boxes: [[38.5, 71, 47, 81]], action: 'push', say: '이 작은 문은 뭐지?' },
        { key: 'g2_tinysock', name: '작은 양말', boxes: [[55, 83, 61, 89]], action: 'hunt', say: '소용돌이 앞 꼬마 양말!' },
        { key: 'g2_redsock', name: '날아가는 빨간 양말', boxes: [[68, 0, 74, 12]], action: 'jump', say: '하늘을 나는 양말이다!' },
        { key: 'g2_puddle', name: '반짝이는 물웅덩이', boxes: [[18, 92, 27, 99.5], [38, 88, 45, 93.5], [86, 77, 94, 83], [89, 88, 99, 95]], thumb: [18, 92, 27, 99.5], action: 'sniff', say: '발 젖으면 싫은데…' },
      ],
    },
  ],

  /* 경제 설정 */
  economy: {
    startHints: 3,
    startCoins: 50,
    hintCoinCost: 30,       // 힌트가 0개일 때 코인으로 구매
    continueCoinCost: 40,   // 시간 초과 시 +60초 이어하기 비용
    continueSeconds: 60,
    wrongPenaltySec: 3,     // 오답 터치 시 시간 패널티
    comboWindowSec: 6,      // 이 시간 안에 다음 물건을 찾으면 콤보
  },
};

CG.Data.getChapter = (id) => CG.Data.chapters.find(c => c.id === id);
CG.Data.chaptersOf = (worldId) => CG.Data.chapters.filter(c => c.world === worldId);
