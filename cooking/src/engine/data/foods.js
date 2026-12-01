// 음식 데이터. 재료량은 레시피 기준 2인분(아이 2명분). allergens·nutrition은 kitchen.js가 재료에서 계산한다.
// 재료 문자열: "재료ID 양단위; ..." (단위: g, ml, 개, 장, 큰술, 작은술, 꼬집 / 끝에 "(선택)" 가능)
(function (root) {
  const IK = (root.IanKitchen = root.IanKitchen || { data: {}, engine: {} });
  IK.data = IK.data || {};
  const RE = /^([a-z0-9-]+)\s+([\d.]+)\s*(g|ml|개|장|큰술|작은술|꼬집)(\s*\(선택\))?$/;
  function parseIngs(s) {
    return s.split(';').map(function (part) {
      const m = RE.exec(part.trim());
      if (!m) throw new Error('foods.js 재료 형식 오류: ' + part);
      const o = { ingredientId: m[1], amount: Number(m[2]), unit: m[3] };
      if (m[4]) o.note = '선택';
      return o;
    });
  }
  const list = (s) => (s ? s.split(',').map((x) => x.trim()).filter(Boolean) : []);
  function F(slot, category, id, name, emoji, time, difficulty, protein, colors, season, tags, ings, description) {
    return {
      id, name, slot, category, emoji, description,
      ingredients: parseIngs(ings),
      tags: list(tags), season: list(season), protein, colors: list(colors),
      cookingTime: time, difficulty
    };
  }
  const S = (...a) => F('soup', ...a);
  const M = (...a) => F('main', ...a);
  const D = (...a) => F('side', ...a);
  const R = (...a) => F('rice', ...a);
  const P = (...a) => F('fruit', ...a);

  IK.data.foods = [
    // ───────── 국/찌개 (35) ─────────
    S('soup', 'beef-seaweed-soup', '소고기 미역국', '🥣', 30, 'easy', 'beef', 'green', 'all', '국물,아이인기', 'beef 60g; seaweed-dried 8g; sesame-oil 1작은술; soup-soy-sauce 1작은술; garlic 0.5작은술', '부드러운 소고기와 미역을 푹 끓인 국'),
    S('soup', 'beef-radish-soup', '소고기뭇국', '🍲', 30, 'easy', 'beef', 'white', 'all', '국물,아이인기', 'beef 60g; radish 150g; green-onion 10g; soup-soy-sauce 1작은술; sesame-oil 1작은술; garlic 0.5작은술', '달큰한 무와 소고기로 끓인 맑은 국'),
    S('soup', 'pollack-soup', '황태국', '🍲', 25, 'easy', 'fish', 'white', 'all', '국물', 'pollack-dried 20g; radish 80g; egg 1개; green-onion 10g; perilla-oil 1작은술; soup-soy-sauce 1작은술', '황태채를 들기름에 볶아 끓인 시원한 국'),
    S('soup', 'zucchini-doenjang-soup', '애호박 된장국', '🥣', 20, 'easy', 'tofu', 'green', 'all', '국물', 'zucchini 80g; tofu 60g; onion 30g; doenjang 1큰술; anchovy-stock 8g; kelp 3g', '애호박과 두부를 넣은 순한 된장국'),
    S('soup', 'spinach-doenjang-soup', '시금치 된장국', '🥬', 20, 'easy', 'none', 'green', 'winter,spring', '국물,제철', 'spinach 80g; doenjang 1큰술; anchovy-stock 8g; kelp 3g; green-onion 10g', '제철 섬초로 끓인 구수한 된장국'),
    S('soup', 'potato-soup', '감자국', '🥔', 20, 'easy', 'none', 'white', 'all', '국물,아이인기', 'potato 150g; onion 40g; green-onion 10g; anchovy-stock 8g; soup-soy-sauce 1작은술; salt 1꼬집', '포슬포슬 감자를 넣은 맑은 국'),
    S('soup', 'bean-sprout-soup', '콩나물국', '🍲', 15, 'very_easy', 'none', 'white', 'all', '국물,간편', 'bean-sprouts 100g; green-onion 10g; anchovy-stock 8g; kelp 3g; soup-soy-sauce 1작은술; salt 1꼬집; garlic 0.5작은술', '아삭한 콩나물로 끓인 시원한 맑은 국'),
    S('soup', 'egg-soup', '계란국', '🥚', 10, 'very_easy', 'egg', 'orange', 'all', '국물,간편,아이인기', 'egg 2개; onion 30g; green-onion 10g; anchovy-stock 8g; soup-soy-sauce 1작은술', '몽글몽글 달걀을 풀어 넣은 국'),
    S('soup', 'fish-cake-soup', '어묵국', '🍢', 20, 'easy', 'fish', 'brown', 'autumn,winter', '국물,아이인기', 'fish-cake 80g; radish 80g; green-onion 10g; anchovy-stock 8g; kelp 3g; soup-soy-sauce 1작은술', '무와 어묵으로 끓인 따끈한 국'),
    S('soup', 'napa-doenjang-soup', '배추 된장국', '🥬', 20, 'easy', 'none', 'white', 'autumn,winter', '국물,제철', 'napa-cabbage 120g; doenjang 1큰술; anchovy-stock 8g; green-onion 10g; garlic 0.5작은술', '달큰한 겨울 배추로 끓인 된장국'),
    S('soup', 'mild-sundubu', '순한 순두부찌개', '🍲', 20, 'easy', 'tofu', 'white', 'all', '국물', 'soft-tofu 200g; pork-ground 40g; zucchini 40g; onion 30g; egg 1개; soup-soy-sauce 1작은술; saeujeot 0.5작은술', '고춧가루 없이 끓인 순한 순두부찌개'),
    S('soup', 'doenjang-jjigae', '된장찌개', '🍲', 25, 'easy', 'tofu', 'brown', 'all', '국물', 'doenjang 1.5큰술; tofu 80g; potato 60g; zucchini 50g; onion 30g; anchovy-stock 8g', '애호박·감자·두부를 넣은 순한 된장찌개'),
    S('soup', 'oyster-soup', '굴국', '🦪', 20, 'easy', 'seafood', 'white', 'winter', '국물,제철', 'oyster 100g; radish 80g; tofu 50g; green-onion 10g; soup-soy-sauce 1작은술; salt 1꼬집', '제철 굴과 무로 끓인 시원한 맑은 국'),
    S('soup', 'maesaengi-oyster-soup', '매생이 굴국', '🦪', 15, 'easy', 'seafood', 'green', 'winter', '국물,제철', 'seaweed-fulvescens 80g; oyster 80g; sesame-oil 1작은술; soup-soy-sauce 1작은술; garlic 0.5작은술', '부드러운 매생이와 굴로 끓인 겨울 국'),
    S('soup', 'rice-cake-soup', '떡국', '🥣', 25, 'easy', 'beef', 'white', 'winter', '국물,아이인기', 'rice-cake-slices 200g; beef 50g; egg 1개; green-onion 10g; soup-soy-sauce 1작은술; laver 1장', '소고기 국물에 떡과 달걀 지단을 올린 떡국'),
    S('soup', 'dumpling-soup', '만둣국', '🥟', 20, 'easy', 'pork', 'white', 'winter', '국물,아이인기', 'dumpling 200g; egg 1개; green-onion 10g; anchovy-stock 8g; soup-soy-sauce 1작은술', '만두와 달걀을 넣은 따끈한 국'),
    S('soup', 'chicken-gomtang', '닭곰탕', '🍗', 60, 'normal', 'chicken', 'white', 'all', '국물,정성', 'chicken-whole 300g; radish 80g; green-onion 15g; garlic 1작은술; salt 2꼬집', '닭을 푹 고아 살을 찢어 넣은 뽀얀 국'),
    S('soup', 'perilla-seaweed-soup', '들깨 미역국', '🥣', 25, 'easy', 'none', 'green', 'all', '국물', 'seaweed-dried 8g; perilla-powder 2큰술; perilla-oil 1작은술; soup-soy-sauce 1작은술', '들깻가루로 고소하게 끓인 미역국'),
    S('soup', 'mushroom-perilla-soup', '버섯 들깨탕', '🍄', 20, 'easy', 'none', 'brown', 'autumn', '국물,제철', 'shiitake 40g; oyster-mushroom 50g; enoki 40g; perilla-powder 2큰술; anchovy-stock 8g; soup-soy-sauce 1작은술', '여러 버섯을 들깻가루로 끓인 고소한 탕'),
    S('soup', 'mallow-doenjang-soup', '아욱 된장국', '🥬', 20, 'easy', 'none', 'green', 'spring,autumn', '국물,제철', 'mallow 100g; doenjang 1큰술; anchovy-stock 8g; garlic 0.5작은술', '부드러운 아욱을 치대어 끓인 된장국'),
    S('soup', 'naengi-doenjang-soup', '냉이 된장국', '🌿', 20, 'easy', 'tofu', 'green', 'spring', '국물,제철', 'shepherds-purse 60g; tofu 60g; doenjang 1큰술; anchovy-stock 8g', '봄 향기 가득한 냉이 된장국'),
    S('soup', 'mugwort-soup', '쑥국', '🌿', 20, 'easy', 'none', 'green', 'spring', '국물,제철', 'mugwort 50g; doenjang 1큰술; anchovy-stock 8g; flour 1큰술', '향긋한 봄 쑥에 밀가루를 묻혀 끓인 된장국'),
    S('soup', 'cucumber-cold-soup', '오이 냉국', '🥒', 10, 'very_easy', 'none', 'green', 'summer', '국물,간편,제철', 'cucumber 120g; seaweed-dried 3g; vinegar 3작은술; sugar 1작은술; soup-soy-sauce 1작은술; sesame 0.5작은술', '새콤달콤 시원한 여름 냉국'),
    S('soup', 'seaweed-cold-soup', '미역 냉국', '🥣', 10, 'very_easy', 'none', 'green', 'summer', '국물,간편', 'seaweed-dried 6g; cucumber 60g; vinegar 3작은술; sugar 1작은술; soup-soy-sauce 1작은술', '불린 미역으로 만든 새콤한 냉국'),
    S('soup', 'zucchini-saeujeot-soup', '애호박 새우젓국', '🥒', 15, 'very_easy', 'none', 'green', 'summer', '국물,간편,제철', 'zucchini 120g; onion 30g; saeujeot 1작은술; garlic 0.5작은술; green-onion 10g', '새우젓으로 살짝 간한 맑은 애호박국'),
    S('noodle', 'potato-sujebi', '감자 수제비', '🥟', 35, 'normal', 'none', 'white', 'all', '국물,아이인기', 'flour 120g; potato 100g; zucchini 50g; anchovy-stock 8g; kelp 3g; soup-soy-sauce 1작은술; salt 1꼬집', '쫄깃한 반죽과 감자를 넣은 수제비'),
    S('soup', 'taro-soup', '토란국', '🥣', 35, 'normal', 'beef', 'white', 'autumn', '국물,제철', 'taro 120g; beef 50g; radish 50g; soup-soy-sauce 1작은술; garlic 0.5작은술', '가을 제철 토란을 소고기와 끓인 국'),
    S('soup', 'mushroom-clear-soup', '버섯 맑은국', '🍄', 15, 'very_easy', 'tofu', 'brown', 'autumn,winter', '국물,간편', 'shiitake 40g; enoki 50g; tofu 50g; green-onion 10g; soup-soy-sauce 1작은술; kelp 3g', '표고·팽이와 두부로 끓인 담백한 맑은국'),
    S('soup', 'chicken-baeksuk-soup', '닭백숙국', '🍗', 60, 'normal', 'chicken', 'white', 'summer', '국물,정성,제철', 'chicken-whole 300g; potato 80g; green-onion 15g; garlic 1작은술; salt 2꼬집', '닭을 푹 삶아 부드럽게 찢은 여름 보양국'),
    S('soup', 'clam-seaweed-soup', '바지락 미역국', '🐚', 25, 'easy', 'seafood', 'green', 'spring', '국물,제철', 'clam 150g; seaweed-dried 8g; sesame-oil 1작은술; soup-soy-sauce 1작은술; garlic 0.5작은술', '해감한 바지락으로 시원하게 끓인 봄 미역국'),
    S('soup', 'cod-clear-soup', '맑은 대구탕', '🐟', 25, 'easy', 'fish', 'white', 'winter', '국물,제철', 'cod 150g; radish 100g; tofu 50g; green-onion 10g; garlic 0.5작은술; soup-soy-sauce 1작은술; salt 1꼬집', '무와 대구살로 끓인 담백한 맑은탕'),
    S('soup', 'okara-stew', '콩비지찌개', '🍲', 25, 'easy', 'pork', 'white', 'autumn,winter', '국물', 'okara 200g; pork 60g; napa-cabbage 60g; onion 30g; saeujeot 0.5작은술; sesame-oil 1작은술', '고소한 콩비지와 돼지고기로 끓인 찌개'),
    S('soup', 'chard-doenjang-soup', '근대 된장국', '🥬', 20, 'easy', 'none', 'green', 'spring,summer', '국물,제철', 'chard 100g; doenjang 1큰술; anchovy-stock 8g; garlic 0.5작은술', '부드러운 근대로 끓인 된장국'),
    S('soup', 'cabbage-doenjang-soup', '양배추 된장국', '🥬', 20, 'easy', 'none', 'green', 'summer', '국물', 'cabbage 100g; onion 30g; doenjang 1큰술; anchovy-stock 8g', '달큰한 양배추로 끓인 된장국'),
    S('soup', 'siraegi-doenjang-soup', '시래기 된장국', '🌿', 30, 'easy', 'none', 'green', 'winter', '국물,제철', 'siraegi 100g; doenjang 1큰술; anchovy-stock 8g; perilla-oil 1작은술; garlic 0.5작은술', '구수한 시래기를 푹 끓인 겨울 된장국'),

    // ───────── 메인 반찬 (32) ─────────
    M('meat', 'bulgogi', '소불고기', '🥩', 25, 'easy', 'beef', 'brown', 'all', '아이인기,단백질', 'beef 200g; onion 60g; carrot 30g; green-onion 15g; pear 0.2개; soy-sauce 2큰술; sugar 2작은술; sesame-oil 1작은술; garlic 1작은술', '배즙으로 부드럽게 재운 달콤한 불고기'),
    M('braise', 'beef-jangjorim', '소고기 장조림', '🥩', 60, 'normal', 'beef', 'brown', 'all', '단백질,저장반찬', 'beef-shank 300g; quail-egg 10개; green-onion 15g; soy-sauce 4큰술; sugar 3작은술; garlic 1작은술', '홍두깨살을 간장에 조려 결대로 찢은 장조림'),
    M('grill', 'tteokgalbi', '떡갈비', '🍖', 30, 'normal', 'beef', 'brown', 'all', '아이인기,단백질', 'beef-ground 250g; onion 50g; bread-crumbs 15g; soy-sauce 1.5큰술; honey 2작은술; garlic 1작은술; sesame-oil 1작은술', '다진 소고기를 치대어 구운 아이 떡갈비'),
    M('stir_fry', 'beef-mushroom-stirfry', '소고기 버섯볶음', '🍄', 15, 'easy', 'beef', 'brown', 'all', '간편,단백질', 'beef 150g; king-oyster 80g; onion 40g; soy-sauce 1큰술; sugar 1작은술; sesame-oil 1작은술; cooking-oil 0.5큰술', '소고기와 새송이를 간장에 볶은 반찬'),
    M('braise', 'beef-radish-braise', '소고기 무조림', '🥩', 35, 'easy', 'beef', 'brown', 'autumn,winter', '제철', 'beef 150g; radish 200g; soy-sauce 2큰술; sugar 1작은술; garlic 1작은술', '무에 소고기 맛이 쏙 밴 달큰한 조림'),
    M('noodle', 'gungjung-tteokbokki', '궁중떡볶이', '🍢', 25, 'easy', 'beef', 'brown', 'all', '아이인기', 'tteok 200g; beef 80g; shiitake 30g; carrot 30g; onion 40g; soy-sauce 1.5큰술; sugar 1작은술; sesame-oil 1작은술', '고추장 없이 간장으로 볶은 궁중떡볶이'),
    M('meat', 'boiled-pork', '돼지고기 수육', '🍖', 60, 'normal', 'pork', 'white', 'all', '정성,단백질', 'pork-neck 300g; doenjang 1큰술; onion 60g; green-onion 20g; garlic 3작은술', '된장 물에 삶아 잡내 없는 부드러운 수육'),
    M('stir_fry', 'soy-pork-bulgogi', '간장 돼지불고기', '🥓', 25, 'easy', 'pork', 'brown', 'all', '아이인기,단백질', 'pork 200g; onion 60g; carrot 30g; cabbage 60g; soy-sauce 2큰술; sugar 2작은술; garlic 1작은술; sesame-oil 1작은술', '고추장 대신 간장으로 볶은 순한 돼지불고기'),
    M('braise', 'pork-potato-braise', '돼지고기 감자조림', '🥔', 35, 'easy', 'pork', 'brown', 'all', '단백질', 'pork 150g; potato 150g; carrot 40g; onion 40g; soy-sauce 2큰술; oligo 1큰술', '돼지고기와 감자를 간장에 조린 조림'),
    M('meat', 'donggeurangttaeng', '동그랑땡', '🍘', 30, 'normal', 'pork', 'orange,brown', 'all', '아이인기', 'pork-ground 150g; tofu 80g; carrot 20g; onion 30g; egg 1개; flour 2큰술; salt 1꼬집; cooking-oil 2큰술', '돼지고기와 두부를 다져 부친 동그랑땡'),
    M('stir_fry', 'pork-eggplant-stirfry', '돼지고기 가지볶음', '🍆', 20, 'easy', 'pork', 'purple', 'summer,autumn', '제철', 'pork-ground 120g; eggplant 150g; onion 40g; soy-sauce 1큰술; sugar 1작은술; starch 0.3큰술; cooking-oil 1큰술', '가지와 다진 돼지고기를 간장에 볶은 반찬'),
    M('braise', 'soy-braised-chicken', '닭고기 간장조림', '🍗', 30, 'easy', 'chicken', 'brown', 'all', '아이인기,단백질', 'chicken-thigh 250g; potato 80g; carrot 40g; soy-sauce 2큰술; oligo 1큰술; garlic 1작은술', '닭다리살을 간장에 달콤하게 조린 반찬'),
    M('braise', 'mild-jjimdak', '간장 찜닭', '🍗', 40, 'normal', 'chicken', 'brown', 'all', '아이인기', 'chicken-thigh 250g; potato 100g; carrot 40g; onion 50g; glass-noodle 30g; soy-sauce 3큰술; sugar 3작은술; garlic 1작은술', '당면과 채소를 넣은 순한 간장 찜닭'),
    M('stir_fry', 'soy-dakgalbi', '순한 간장 닭갈비', '🍗', 25, 'easy', 'chicken', 'brown', 'all', '단백질', 'chicken-thigh 250g; cabbage 80g; sweet-potato 80g; onion 40g; soy-sauce 2큰술; sugar 1작은술; garlic 1작은술; cooking-oil 1큰술', '양배추·고구마와 함께 볶은 간장 닭갈비'),
    M('grill', 'baked-chicken-nugget', '오븐 닭안심 너겟', '🍗', 30, 'normal', 'chicken', 'orange', 'all', '아이인기', 'chicken-tender 200g; egg 1개; bread-crumbs 40g; flour 2큰술; salt 1꼬집; cooking-oil 1큰술', '빵가루를 입혀 오븐에 구운 바삭한 너겟'),
    M('grill', 'grilled-mackerel', '고등어구이', '🐟', 20, 'easy', 'fish', 'brown', 'all', 'DHA', 'mackerel 200g; flour 1큰술; cooking-oil 1큰술', '뼈를 발라 노릇하게 구운 고등어'),
    M('grill', 'grilled-yellowtail', '방어구이', '🐟', 20, 'easy', 'fish', 'white', 'winter', '제철,DHA', 'yellowtail 200g; salt 1꼬집; cooking-oil 0.5큰술', '비타민D·DHA가 풍부한 겨울 방어 소금구이'),
    M('grill', 'grilled-spanish-mackerel', '삼치구이', '🐟', 20, 'easy', 'fish', 'white', 'autumn,winter', '제철', 'spanish-mackerel 200g; flour 1큰술; cooking-oil 1큰술; salt 1꼬집', '살이 부드러운 삼치를 노릇하게 구운 생선구이'),
    M('grill', 'grilled-hairtail', '갈치구이', '🐟', 20, 'easy', 'fish', 'white', 'summer,autumn', '제철', 'hairtail 200g; flour 1큰술; cooking-oil 1큰술; salt 1꼬집', '가시를 발라 먹기 좋은 갈치구이'),
    M('fish', 'cod-jeon', '대구살전', '🐟', 25, 'easy', 'fish', 'orange', 'all', '아이인기', 'cod 200g; egg 1개; flour 3큰술; salt 1꼬집; cooking-oil 2큰술', '달걀옷을 입혀 부친 부드러운 생선전'),
    M('fish', 'salmon-steak', '연어 스테이크', '🍣', 20, 'easy', 'fish', 'orange,green', 'all', 'DHA', 'salmon 200g; broccoli 50g; butter 10g; soy-sauce 0.3큰술; salt 1꼬집', '버터 간장 소스로 구운 연어와 브로콜리'),
    M('egg', 'tomato-egg-stirfry', '토마토 달걀볶음', '🍅', 10, 'very_easy', 'egg', 'red,orange', 'all', '간편', 'egg 3개; tomato 150g; green-onion 10g; sugar 0.5작은술; salt 1꼬집; cooking-oil 1큰술', '토마토와 달걀을 부드럽게 볶은 반찬'),
    M('egg', 'potato-omelet', '감자 채소 오믈렛', '🍳', 25, 'easy', 'egg', 'orange', 'all', '아이인기', 'egg 3개; potato 100g; onion 30g; carrot 20g; milk 30ml; salt 1꼬집; cooking-oil 1큰술', '감자·양파·당근을 넣고 도톰하게 구운 오믈렛'),
    M('braise', 'quail-egg-jorim', '메추리알 장조림', '🥚', 25, 'easy', 'egg', 'brown', 'all', '아이인기,저장반찬', 'quail-egg 20개; soy-sauce 3큰술; oligo 1큰술; kelp 3g', '간장에 조린 짭조름 달콤한 메추리알'),
    M('egg', 'shrimp-steamed-egg', '새우 달걀찜', '🥚', 20, 'easy', 'egg', 'orange', 'all', '간편', 'egg 3개; shrimp 60g; carrot 15g; green-onion 5g; salt 1꼬집', '다진 새우를 넣어 폭신하게 찐 달걀찜'),
    M('tofu', 'braised-tofu', '두부조림', '🧈', 20, 'easy', 'tofu', 'brown', 'all', '단백질', 'tofu 300g; onion 30g; green-onion 10g; soy-sauce 2큰술; sugar 1작은술; garlic 0.5작은술; cooking-oil 1큰술', '노릇하게 구운 두부를 간장에 조린 반찬'),
    M('tofu', 'tofu-steak', '두부 스테이크', '🧈', 30, 'normal', 'tofu', 'brown', 'all', '아이인기', 'tofu 200g; beef-ground 60g; onion 30g; carrot 20g; egg 1개; starch 1큰술; soy-sauce 1큰술; oligo 0.3큰술', '두부와 다진 고기·채소로 만든 촉촉한 스테이크'),
    M('tofu', 'mild-mapo-tofu', '순한 마파두부', '🧈', 20, 'easy', 'tofu', 'white,brown', 'all', '덮밥', 'tofu 250g; pork-ground 80g; onion 40g; green-onion 10g; doenjang 0.5큰술; soy-sauce 1큰술; starch 1큰술; cooking-oil 1큰술', '고추 없이 된장·간장으로 만든 순한 마파두부'),
    M('tofu', 'tofu-vegetable-jeon', '두부 채소전', '🧈', 25, 'easy', 'tofu', 'green,orange', 'all', '아이인기', 'tofu 200g; carrot 20g; zucchini 40g; egg 1개; flour 2큰술; salt 1꼬집; cooking-oil 2큰술', '으깬 두부에 채소를 섞어 동글게 부친 전'),
    M('stir_fry', 'shrimp-veg-stirfry', '새우 채소볶음', '🍤', 15, 'easy', 'seafood', 'red,green', 'all', '간편', 'shrimp 150g; broccoli 60g; paprika 50g; garlic 1작은술; salt 1꼬집; cooking-oil 1큰술', '통통한 새우와 브로콜리·파프리카를 볶은 반찬'),
    M('stir_fry', 'soy-squid-stirfry', '간장 오징어볶음', '🦑', 20, 'easy', 'seafood', 'white', 'all', '', 'squid 200g; cabbage 60g; carrot 30g; onion 40g; soy-sauce 1.5큰술; oligo 1큰술; garlic 1작은술; cooking-oil 1큰술', '고추장 대신 간장으로 볶은 순한 오징어볶음'),
    M('stir_fry', 'chicken-veg-stirfry', '닭가슴살 채소볶음', '🍗', 15, 'easy', 'chicken', 'green,orange', 'all', '간편,단백질', 'chicken-breast 200g; broccoli 60g; carrot 30g; onion 40g; soy-sauce 1큰술; oligo 0.5큰술; cooking-oil 1큰술', '닭가슴살과 채소를 간장에 볶은 담백한 반찬'),

    // ───────── 일반 반찬 (49) ─────────
    D('egg', 'rolled-omelet', '계란말이', '🍳', 15, 'easy', 'egg', 'orange', 'all', '아이인기', 'egg 3개; carrot 15g; green-onion 10g; salt 1꼬집; cooking-oil 0.3큰술', '당근·대파를 넣어 도톰하게 만 계란말이'),
    D('egg', 'steamed-egg', '계란찜', '🥚', 15, 'very_easy', 'egg', 'orange', 'all', '아이인기,간편', 'egg 2개; green-onion 5g; salt 1꼬집', '물을 넣어 촉촉하게 찐 계란찜'),
    D('tofu', 'pan-fried-tofu', '두부부침', '🧈', 15, 'very_easy', 'tofu', 'white', 'all', '간편', 'tofu 200g; salt 1꼬집; cooking-oil 1큰술; soy-sauce 0.3큰술', '노릇하게 부쳐 간장을 곁들인 두부'),
    D('vegetable', 'zucchini-stirfry', '애호박볶음', '🥒', 10, 'very_easy', 'none', 'green', 'all', '간편', 'zucchini 150g; onion 20g; garlic 0.5작은술; salt 1꼬집; cooking-oil 0.3큰술; sesame 0.5작은술', '새우젓 대신 소금으로 볶은 애호박'),
    D('tofu', 'broccoli-tofu-salad', '브로콜리 두부무침', '🥦', 10, 'easy', 'tofu', 'green,white', 'all', '칼슘', 'broccoli 100g; tofu 80g; salt 1꼬집; sesame-oil 1작은술; sesame 0.5작은술', '데친 브로콜리를 으깬 두부와 무친 반찬'),
    D('vegetable', 'broccoli-namul', '브로콜리무침', '🥦', 10, 'very_easy', 'none', 'green', 'all', '간편', 'broccoli 150g; salt 1꼬집; sesame-oil 1작은술; sesame 0.5작은술', '데친 브로콜리를 참기름에 무친 반찬'),
    D('vegetable', 'spinach-namul', '시금치나물', '🥬', 10, 'very_easy', 'none', 'green', 'all', '간편,철분', 'spinach 150g; soup-soy-sauce 0.5작은술; sesame-oil 1작은술; sesame 0.5작은술; garlic 0.5작은술', '데친 시금치를 국간장·참기름에 무친 나물'),
    D('stir_fry', 'potato-stirfry', '감자채볶음', '🥔', 15, 'easy', 'none', 'orange', 'all', '아이인기', 'potato 200g; carrot 20g; onion 20g; salt 1꼬집; cooking-oil 1큰술', '채 썬 감자를 고소하게 볶은 반찬'),
    D('vegetable', 'radish-salad', '무생채', '🥗', 10, 'very_easy', 'none', 'white', 'all', '간편', 'radish 150g; vinegar 1작은술; sugar 1작은술; salt 1꼬집; sesame 0.5작은술', '고춧가루 없이 새콤달콤하게 무친 하얀 무생채'),
    D('vegetable', 'bean-sprout-namul', '콩나물무침', '🌱', 10, 'very_easy', 'none', 'white', 'all', '간편', 'bean-sprouts 150g; salt 1꼬집; sesame-oil 1작은술; garlic 0.5작은술; sesame 0.5작은술', '삶은 콩나물을 참기름에 무친 나물'),
    D('vegetable', 'mung-sprout-namul', '숙주나물', '🌱', 10, 'very_easy', 'none', 'white', 'all', '간편', 'mung-sprouts 150g; salt 1꼬집; sesame-oil 1작은술; green-onion 5g', '살짝 데친 숙주를 소금·참기름에 무친 나물'),
    D('vegetable', 'radish-namul', '무나물', '🥗', 15, 'easy', 'none', 'white', 'autumn,winter', '제철', 'radish 200g; perilla-oil 1작은술; salt 1꼬집; garlic 0.5작은술', '무를 채 썰어 들기름에 볶은 부드러운 나물'),
    D('vegetable', 'bokchoy-namul', '청경채나물', '🥬', 10, 'very_easy', 'none', 'green', 'all', '간편,칼슘', 'bok-choy 150g; soy-sauce 0.2큰술; sesame-oil 1작은술; sesame 0.5작은술', '데친 청경채를 간장에 무친 나물'),
    D('vegetable', 'cucumber-salad', '오이무침', '🥒', 10, 'very_easy', 'none', 'green', 'spring,summer', '간편,제철', 'cucumber 150g; vinegar 1작은술; sugar 1작은술; salt 1꼬집; sesame 0.5작은술', '고춧가루 없이 새콤하게 무친 오이'),
    D('vegetable', 'carrot-stirfry', '당근볶음', '🥕', 10, 'very_easy', 'none', 'orange', 'all', '간편', 'carrot 120g; onion 20g; salt 1꼬집; cooking-oil 0.3큰술; sesame 0.5작은술', '달큰하게 볶은 당근채'),
    D('snack', 'steamed-pumpkin', '단호박찜', '🎃', 20, 'very_easy', 'none', 'orange', 'autumn,winter', '제철,아이인기', 'pumpkin 200g', '쪄서 달콤한 단호박'),
    D('snack', 'sweet-potato-mattang', '고구마맛탕', '🍠', 25, 'easy', 'none', 'orange,purple', 'autumn,winter', '제철,아이인기', 'sweet-potato 200g; oligo 2큰술; cooking-oil 2큰술; sesame 0.5작은술', '올리고당에 버무린 달콤한 고구마'),
    D('braise', 'braised-potato', '감자조림', '🥔', 25, 'easy', 'none', 'brown', 'all', '아이인기', 'potato 200g; soy-sauce 1.5큰술; oligo 1큰술; cooking-oil 0.3큰술; sesame 0.5작은술', '간장에 조린 포슬한 감자조림'),
    D('braise', 'braised-lotus', '연근조림', '🪷', 35, 'normal', 'none', 'brown', 'autumn,winter', '제철,저장반찬', 'lotus-root 150g; soy-sauce 2큰술; oligo 1.5큰술; sugar 1작은술; vinegar 1작은술; sesame 0.5작은술', '쫀득하게 조린 간장 연근'),
    D('braise', 'braised-burdock', '우엉조림', '🥢', 30, 'normal', 'none', 'brown', 'autumn,winter', '제철,저장반찬', 'burdock 150g; soy-sauce 1.5큰술; oligo 1큰술; sugar 1작은술; cooking-oil 0.3큰술; sesame 0.5작은술', '달콤짭짤 쫀득한 우엉조림'),
    D('stir_fry', 'fish-cake-stirfry', '어묵볶음', '🍢', 15, 'easy', 'fish', 'brown', 'all', '아이인기', 'fish-cake 150g; onion 40g; carrot 20g; soy-sauce 1큰술; oligo 0.3큰술; cooking-oil 0.3큰술', '양파와 함께 간장에 볶은 어묵'),
    D('stir_fry', 'anchovy-walnut-stirfry', '멸치 호두볶음', '🐟', 15, 'easy', 'fish', 'brown', 'all', '칼슘,저장반찬', 'anchovy-small 40g; walnut 20g; oligo 1큰술; soy-sauce 0.2큰술; cooking-oil 0.3큰술; sesame 0.5작은술', '잔멸치와 호두를 달콤하게 볶은 칼슘 반찬'),
    D('stir_fry', 'mushroom-stirfry', '버섯볶음', '🍄', 10, 'easy', 'none', 'brown', 'all', '간편', 'oyster-mushroom 100g; king-oyster 60g; onion 20g; perilla-oil 1작은술; salt 1꼬집', '느타리·새송이를 들기름에 볶은 반찬'),
    D('vegetable', 'eggplant-stirfry', '가지볶음', '🍆', 15, 'easy', 'none', 'purple', 'summer,autumn', '제철', 'eggplant 150g; soy-sauce 0.3큰술; sugar 0.5작은술; garlic 0.5작은술; cooking-oil 1큰술; sesame 0.5작은술', '부드럽게 볶은 간장 가지'),
    D('snack', 'laver-stirfry', '김자반볶음', '🍙', 10, 'very_easy', 'none', 'purple', 'all', '간편,아이인기', 'laver 5장; sesame-oil 1작은술; sugar 0.5작은술; sesame 1작은술; soy-sauce 0.2큰술', '김을 부숴 참기름에 볶은 고소한 김자반'),
    D('braise', 'black-bean-jorim', '검은콩조림', '🫘', 40, 'normal', 'tofu', 'purple', 'all', '저장반찬', 'black-bean 80g; soy-sauce 2큰술; oligo 1.5큰술; sesame 0.5작은술', '서리태를 간장에 조린 콩자반'),
    D('stir_fry', 'seaweed-stem-stirfry', '미역줄기볶음', '🌿', 15, 'easy', 'none', 'green', 'all', '칼슘', 'seaweed-stem 150g; onion 20g; carrot 15g; garlic 0.5작은술; perilla-oil 1작은술; sesame 0.5작은술', '짠기를 뺀 미역줄기를 들기름에 볶은 반찬'),
    D('stir_fry', 'paprika-stirfry', '파프리카볶음', '🫑', 10, 'very_easy', 'none', 'red,orange', 'all', '간편', 'paprika 150g; onion 20g; salt 1꼬집; cooking-oil 0.3큰술', '알록달록 파프리카를 살짝 볶은 반찬'),
    D('vegetable', 'cherry-tomato-salad', '방울토마토 샐러드', '🍅', 10, 'very_easy', 'none', 'red', 'summer', '간편,제철', 'cherry-tomato 150g; onion 15g; honey 1작은술; vinegar 1작은술; salt 1꼬집', '방울토마토와 양파를 꿀 드레싱에 버무린 샐러드'),
    D('stir_fry', 'cabbage-stirfry', '양배추볶음', '🥬', 10, 'very_easy', 'none', 'green,white', 'all', '간편', 'cabbage 150g; carrot 15g; salt 1꼬집; cooking-oil 0.3큰술', '달큰한 양배추를 살짝 볶은 반찬'),
    D('noodle', 'japchae', '잡채', '🍜', 35, 'normal', 'none', 'brown,green,orange', 'all', '아이인기,정성', 'glass-noodle 60g; spinach 50g; carrot 30g; onion 40g; shiitake 30g; soy-sauce 1.5큰술; sugar 1작은술; sesame-oil 3작은술; cooking-oil 0.3큰술', '당면과 채소를 간장에 버무린 잡채'),
    D('snack', 'potato-jeon', '감자전', '🥔', 25, 'easy', 'none', 'orange', 'all', '아이인기', 'potato 250g; salt 1꼬집; cooking-oil 2큰술', '강판에 간 감자를 바삭하게 부친 전'),
    D('vegetable', 'seomcho-doenjang-namul', '섬초 된장무침', '🥬', 10, 'very_easy', 'none', 'green', 'winter', '제철,철분', 'spinach 150g; doenjang 0.3큰술; sesame-oil 1작은술; sesame 0.5작은술', '달큰한 겨울 섬초를 된장에 무친 나물'),
    D('vegetable', 'napa-geotjeori', '순한 배추 겉절이', '🥬', 10, 'very_easy', 'none', 'green,white', 'autumn,winter', '제철', 'napa-cabbage 150g; soy-sauce 0.3큰술; vinegar 0.5작은술; sugar 0.5작은술; sesame-oil 1작은술; sesame 0.5작은술', '고춧가루 없이 간장·참기름으로 버무린 겉절이'),
    D('stir_fry', 'bellflower-stirfry', '도라지볶음', '🌿', 20, 'easy', 'none', 'white', 'all', '', 'bellflower 120g; salt 1꼬집; perilla-oil 1작은술; garlic 0.5작은술; sesame 0.5작은술', '쓴맛을 뺀 도라지를 볶은 하얀 나물'),
    D('vegetable', 'bracken-namul', '고사리나물', '🌿', 20, 'easy', 'none', 'brown', 'all', '', 'bracken 150g; soup-soy-sauce 1작은술; perilla-oil 1작은술; garlic 0.5작은술; sesame 0.5작은술', '삶은 고사리를 국간장·들기름에 볶은 나물'),
    D('vegetable', 'perilla-leaf-stirfry', '깻잎나물볶음', '🌿', 10, 'easy', 'none', 'green', 'summer,autumn', '제철,칼슘', 'perilla-leaf 80g; soup-soy-sauce 0.5작은술; perilla-oil 1작은술; garlic 0.5작은술; sesame 0.5작은술', '깻잎을 들기름에 부드럽게 볶은 나물'),
    D('snack', 'zucchini-jeon', '애호박전', '🥒', 20, 'easy', 'egg', 'green', 'all', '아이인기', 'zucchini 150g; egg 1개; flour 2큰술; salt 1꼬집; cooking-oil 1큰술', '동글게 썬 애호박에 달걀옷을 입혀 부친 전'),
    D('snack', 'butter-corn', '옥수수 버터볶음', '🌽', 10, 'very_easy', 'none', 'orange', 'all', '간편,아이인기', 'corn 150g; butter 10g; sugar 0.5작은술', '버터에 볶은 달콤한 옥수수'),
    D('vegetable', 'red-cabbage-salad', '적양배추 샐러드', '🥗', 10, 'very_easy', 'none', 'purple', 'all', '간편', 'red-cabbage 100g; apple 0.3개; vinegar 1작은술; honey 1작은술; salt 1꼬집', '보라색 양배추를 사과와 새콤하게 버무린 샐러드'),
    D('vegetable', 'apple-cabbage-salad', '사과 양배추 샐러드', '🍎', 10, 'very_easy', 'none', 'white,red', 'all', '간편,아이인기', 'cabbage 100g; apple 0.3개; mayo 1.5큰술; salt 1꼬집', '마요네즈로 버무린 아삭한 사과 양배추 샐러드'),
    D('grill', 'king-oyster-grill', '새송이버섯구이', '🍄', 10, 'very_easy', 'none', 'brown', 'all', '간편', 'king-oyster 150g; salt 1꼬집; cooking-oil 0.3큰술; soy-sauce 0.2큰술', '도톰하게 썬 새송이를 노릇하게 구운 반찬'),
    D('vegetable', 'crab-cucumber-salad', '맛살 오이무침', '🥒', 10, 'very_easy', 'none', 'red,green', 'all', '간편,아이인기', 'crab-stick 80g; cucumber 100g; mayo 1큰술; salt 1꼬집', '게맛살과 오이를 마요네즈에 버무린 반찬'),
    D('tofu', 'silken-tofu-soy', '연두부 간장무침', '🧈', 5, 'very_easy', 'tofu', 'white', 'all', '간편', 'silken-tofu 200g; soy-sauce 0.3큰술; sesame-oil 0.5작은술; green-onion 5g; sesame 0.5작은술', '부드러운 연두부에 간장 소스를 올린 반찬'),
    D('vegetable', 'potato-salad', '감자 샐러드', '🥔', 25, 'easy', 'egg', 'white', 'all', '아이인기', 'potato 200g; egg 1개; cucumber 40g; carrot 20g; mayo 2큰술; salt 1꼬집', '삶은 감자·달걀·오이를 버무린 샐러드'),
    D('braise', 'braised-radish', '무조림', '🥢', 25, 'easy', 'none', 'brown', 'autumn,winter', '제철', 'radish 200g; soy-sauce 1.5큰술; oligo 0.3큰술; perilla-oil 1작은술; anchovy-stock 5g', '들기름에 볶다 간장에 조린 부드러운 무'),
    D('vegetable', 'siraegi-namul', '시래기나물', '🌿', 20, 'easy', 'none', 'green', 'winter', '제철', 'siraegi 150g; doenjang 0.3큰술; perilla-oil 1작은술; garlic 0.5작은술; sesame 0.5작은술', '구수한 시래기를 된장·들기름에 볶은 나물'),
    D('snack', 'enoki-jeon', '팽이버섯전', '🍄', 15, 'easy', 'egg', 'orange', 'all', '아이인기', 'enoki 100g; egg 2개; carrot 15g; salt 1꼬집; cooking-oil 1큰술', '팽이버섯을 달걀물에 부친 동글 전'),
    D('vegetable', 'naengi-namul', '냉이무침', '🌿', 10, 'very_easy', 'none', 'green', 'spring', '제철', 'shepherds-purse 100g; doenjang 0.3큰술; sesame-oil 1작은술; sesame 0.5작은술', '향긋한 봄 냉이를 된장에 무친 나물'),

    // ───────── 밥/주식 (10) ─────────
    R('rice', 'white-rice', '쌀밥', '🍚', 40, 'very_easy', 'none', 'white', 'all', '', 'rice 100g', '갓 지은 고슬고슬 흰쌀밥'),
    R('rice', 'multigrain-rice', '잡곡밥', '🍚', 45, 'very_easy', 'none', 'brown', 'all', '식이섬유', 'rice 75g; multigrain 25g', '여러 잡곡을 섞어 지은 건강한 밥'),
    R('rice', 'brown-rice', '현미밥', '🍚', 50, 'easy', 'none', 'brown', 'all', '식이섬유', 'rice 60g; brown-rice 40g', '충분히 불려 부드럽게 지은 현미밥'),
    R('rice', 'black-rice', '흑미밥', '🍚', 45, 'very_easy', 'none', 'purple', 'all', '', 'rice 85g; black-rice 15g', '보랏빛이 예쁜 흑미밥'),
    R('rice', 'millet-rice', '기장밥', '🍚', 45, 'very_easy', 'none', 'orange', 'all', '', 'rice 80g; millet 20g', '노란 기장이 톡톡 씹히는 밥'),
    R('rice', 'barley-rice', '보리밥', '🍚', 50, 'easy', 'none', 'brown', 'all', '식이섬유', 'rice 75g; barley 25g', '구수한 보리를 섞어 지은 밥'),
    R('rice', 'bean-rice', '콩밥', '🍚', 50, 'easy', 'none', 'purple', 'all', '단백질', 'rice 85g; black-bean 15g', '불린 서리태를 넣어 지은 콩밥'),
    R('rice', 'laver-rice-ball', '김가루주먹밥', '🍙', 45, 'easy', 'none', 'purple', 'all', '아이인기', 'rice 100g; laver 2장; sesame-oil 1작은술; sesame 0.5작은술; salt 1꼬집', '김가루와 참기름으로 조물조물 뭉친 한입 주먹밥'),
    R('rice', 'foxtail-rice', '차조밥', '🍚', 45, 'very_easy', 'none', 'orange', 'all', '', 'rice 80g; foxtail 20g', '차조를 섞어 찰지게 지은 밥'),
    R('rice', 'pumpkin-rice', '단호박밥', '🎃', 45, 'easy', 'none', 'orange', 'autumn,winter', '제철', 'rice 100g; pumpkin 60g', '달콤한 단호박을 올려 지은 밥'),

    // ───────── 과일 (14) ─────────
    P('fruit', 'strawberry-fruit', '딸기', '🍓', 5, 'very_easy', 'none', 'red', 'winter,spring', '제철', 'strawberry 150g', '새콤달콤 제철 딸기'),
    P('fruit', 'apple-fruit', '사과', '🍎', 5, 'very_easy', 'none', 'red', 'all', '', 'apple 0.5개', '아삭하고 달콤한 사과'),
    P('fruit', 'pear-fruit', '배', '🍐', 5, 'very_easy', 'none', 'white', 'autumn,winter', '제철', 'pear 0.5개', '시원하고 즙이 많은 배'),
    P('fruit', 'tangerine-fruit', '귤', '🍊', 3, 'very_easy', 'none', 'orange', 'winter', '제철,비타민C', 'tangerine 2개', '껍질 까기 쉬운 겨울 제철 귤'),
    P('fruit', 'persimmon-fruit', '단감', '🟠', 5, 'very_easy', 'none', 'orange', 'autumn', '제철', 'persimmon 1개', '가을 제철 아삭한 단감'),
    P('fruit', 'grape-fruit', '포도', '🍇', 5, 'very_easy', 'none', 'purple', 'summer,autumn', '제철', 'grape 150g', '알알이 달콤한 포도'),
    P('fruit', 'watermelon-fruit', '수박', '🍉', 5, 'very_easy', 'none', 'red', 'summer', '제철', 'watermelon 300g', '여름 제철 시원한 수박'),
    P('fruit', 'peach-fruit', '복숭아', '🍑', 5, 'very_easy', 'none', 'orange', 'summer', '제철', 'peach 1개', '말랑하고 향긋한 여름 복숭아'),
    P('fruit', 'korean-melon-fruit', '참외', '🍈', 5, 'very_easy', 'none', 'orange', 'summer', '제철', 'korean-melon 0.5개', '아삭하고 달콤한 참외'),
    P('fruit', 'banana-fruit', '바나나', '🍌', 2, 'very_easy', 'none', 'orange', 'all', '간편', 'banana 1개', '부드럽고 든든한 바나나'),
    P('fruit', 'kiwi-fruit', '키위', '🥝', 5, 'very_easy', 'none', 'green', 'winter,spring', '제철,비타민C', 'kiwi 1개', '비타민C가 풍부한 새콤한 키위'),
    P('fruit', 'blueberry-fruit', '블루베리', '🫐', 3, 'very_easy', 'none', 'purple', 'summer', '제철', 'blueberry 100g', '한입에 쏙 블루베리'),
    P('fruit', 'hallabong-fruit', '한라봉', '🍊', 5, 'very_easy', 'none', 'orange', 'winter,spring', '제철', 'hallabong 1개', '향이 진하고 달콤한 한라봉'),
    P('fruit', 'orange-fruit', '오렌지', '🍊', 5, 'very_easy', 'none', 'orange', 'spring', '제철', 'orange 1개', '상큼한 봄 오렌지')
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = IK;
})(typeof globalThis !== 'undefined' ? globalThis : this);
