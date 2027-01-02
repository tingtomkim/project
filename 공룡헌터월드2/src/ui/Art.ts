/// <reference types="vite/client" />
/**
 * 일러스트 그림 (art/ 폴더 원본을 줄여서 src/assets 에 둔 것 · 빌드하면 index.html 안에 들어간다).
 * 그림이 없는 테마는 지금처럼 공룡 썸네일을 쓴다.
 */
const themes = import.meta.glob<string>('../assets/themes/theme_*.webp', { eager: true, import: 'default' });
/** 지도 테마 카드 그림: 0번(초원) ~ 9번(공룡 왕국) */
export const themeArt = (i: number): string | undefined => themes[`../assets/themes/theme_${String(i + 1).padStart(2, '0')}.webp`];
