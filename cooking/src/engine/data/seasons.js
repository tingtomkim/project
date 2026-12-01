// 월별 제철 재료와 하이라이트 (12월: 참조 사진 2)
(function (root) {
  const IK = (root.IanKitchen = root.IanKitchen || { data: {}, engine: {} });
  IK.data = IK.data || {};
  const H = (name, emoji, text) => ({ name, emoji, text });
  IK.data.seasons = [
    { month: 1, ingredientIds: ['spinach', 'radish', 'napa-cabbage', 'lotus-root', 'burdock', 'oyster', 'cod', 'yellowtail', 'tangerine', 'strawberry', 'hallabong', 'siraegi'],
      highlights: [H('굴', '🦪', '아연·철분이 풍부해요. 맑은 굴국으로 즐겨요'), H('한라봉', '🍊', '비타민C가 풍부해 겨울 감기 예방에 좋아요')] },
    { month: 2, ingredientIds: ['spinach', 'shepherds-purse', 'lotus-root', 'burdock', 'oyster', 'cod', 'strawberry', 'hallabong', 'kiwi', 'siraegi'],
      highlights: [H('딸기', '🍓', '비타민C가 풍부해요. 꼭지를 떼고 반으로 잘라 주세요'), H('대구', '🐟', '지방이 적고 단백질이 많아요. 맑은탕·전으로')] },
    { month: 3, ingredientIds: ['shepherds-purse', 'mugwort', 'clam', 'spinach', 'shiitake', 'strawberry', 'kiwi', 'hallabong', 'orange'],
      highlights: [H('냉이', '🌿', '단백질·칼슘이 많은 봄나물이에요. 된장국·무침으로'), H('바지락', '🐚', '철분이 풍부해요. 미역국에 넣어 시원하게')] },
    { month: 4, ingredientIds: ['mugwort', 'clam', 'shepherds-purse', 'cabbage', 'mallow', 'shiitake', 'strawberry', 'orange', 'hallabong'],
      highlights: [H('쑥', '🌿', '향긋한 봄 쑥은 식이섬유가 많아요. 쑥국으로'), H('양배추', '🥬', '위에 좋은 비타민U가 있어요. 볶음·샐러드로')] },
    { month: 5, ingredientIds: ['chard', 'cucumber', 'cabbage', 'mallow', 'tomato', 'cherry-tomato', 'orange', 'korean-melon'],
      highlights: [H('근대', '🥬', '칼슘·철분이 많아요. 된장국으로 부드럽게'), H('참외', '🍈', '수분이 많아 더위에 좋아요. 씨는 빼 주세요')] },
    { month: 6, ingredientIds: ['potato', 'cucumber', 'zucchini', 'cabbage', 'chard', 'tomato', 'cherry-tomato', 'korean-melon', 'watermelon', 'blueberry'],
      highlights: [H('감자', '🥔', '햇감자는 포슬포슬해요. 감자전·감자국으로'), H('애호박', '🥒', '소화가 잘돼요. 볶음·전으로')] },
    { month: 7, ingredientIds: ['corn', 'eggplant', 'zucchini', 'potato', 'cucumber', 'tomato', 'cherry-tomato', 'perilla-leaf', 'watermelon', 'peach', 'blueberry', 'korean-melon'],
      highlights: [H('옥수수', '🌽', '식이섬유가 많아요. 버터볶음으로 간식처럼'), H('수박', '🍉', '수분 보충에 좋아요. 씨를 빼고 주세요')] },
    { month: 8, ingredientIds: ['eggplant', 'paprika', 'corn', 'zucchini', 'potato', 'perilla-leaf', 'hairtail', 'peach', 'grape', 'watermelon', 'blueberry'],
      highlights: [H('가지', '🍆', '보라색 안토시아닌이 풍부해요. 볶음으로 부드럽게'), H('복숭아', '🍑', '향긋하고 말랑해요. 알레르기를 확인해 주세요')] },
    { month: 9, ingredientIds: ['sweet-potato', 'taro', 'pumpkin', 'mallow', 'eggplant', 'perilla-leaf', 'shiitake', 'mackerel', 'hairtail', 'grape', 'pear', 'apple'],
      highlights: [H('고구마', '🍠', '식이섬유가 많아 장 건강에 좋아요. 맛탕·찜으로'), H('토란', '🥣', '가을 토란국으로 든든하게')] },
    { month: 10, ingredientIds: ['sweet-potato', 'pumpkin', 'taro', 'lotus-root', 'burdock', 'shiitake', 'radish', 'spanish-mackerel', 'mackerel', 'hairtail', 'persimmon', 'apple', 'pear', 'grape', 'black-bean'],
      highlights: [H('단감', '🟠', '비타민C가 풍부해요. 얇게 썰어 간식으로'), H('표고버섯', '🍄', '비타민D가 많아요. 국·볶음에')] },
    { month: 11, ingredientIds: ['radish', 'napa-cabbage', 'spinach', 'broccoli', 'pumpkin', 'sweet-potato', 'lotus-root', 'burdock', 'siraegi', 'spanish-mackerel', 'mackerel', 'oyster', 'yellowtail', 'apple', 'pear', 'persimmon', 'tangerine', 'black-bean'],
      highlights: [H('무', '🥗', '소화를 돕는 효소가 많아요. 뭇국·무나물로'), H('배추', '🥬', '김장철 배추는 달아요. 된장국·겉절이로')] },
    { month: 12, ingredientIds: ['spinach', 'yellowtail', 'radish', 'napa-cabbage', 'oyster', 'tangerine', 'strawberry', 'cod', 'broccoli', 'lotus-root', 'burdock', 'siraegi', 'sweet-potato', 'kiwi', 'apple', 'pear', 'seaweed-fulvescens'],
      highlights: [H('시금치(섬초)', '🥬', '비타민A·칼슘이 풍부해요. 무침·겉절이로 즐겨요'), H('방어', '🐟', '비타민D·DHA가 풍부해요. 구이로 즐겨요'), H('굴', '🦪', '바다의 우유라 불려요. 굴국으로 따뜻하게'), H('귤', '🍊', '비타민C가 풍부한 겨울 대표 과일이에요')] }
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = IK;
})(typeof globalThis !== 'undefined' ? globalThis : this);
