/** 게임 화면 크기: 언제나 세로 모바일 화면. 넓은 화면(PC·가로 폰)에서는 가운데에 세로 비율로 둔다 */
export function frame() { const h = innerHeight, w = Math.min(innerWidth, Math.round(h * 0.5625)); return { w, h }; }
