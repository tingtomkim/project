// 직접 그린 SVG 아이콘 (이모지 대신 사용)
const S = (body, vb = '0 0 24 24') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" aria-hidden="true" focusable="false">${body}</svg>`;

const st = 'fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"';

export const ICONS = {
  pause: S(`<rect x="6" y="5" width="4" height="14" rx="1.5" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1.5" fill="currentColor"/>`),
  play: S(`<path d="M8 5 L19 12 L8 19Z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>`),
  hint: S(`<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z" ${st} fill="#FFD86B"/>`),
  shuffle: S(`<path d="M3 7h3c5 0 7 10 12 10h3M3 17h3c2 0 3.5-1.6 4.8-3.6M13.2 9.6C14.5 8 16 7 18 7h3M18 4l3 3-3 3M18 14l3 3-3 3" ${st}/>`),
  undo: S(`<path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" ${st}/>`),
  back: S(`<path d="M15 5 8 12l7 7" ${st}/>`),
  home: S(`<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4Z" ${st}/>`),
  retry: S(`<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5" ${st}/>`),
  next: S(`<path d="M5 12h13M13 6l6 6-6 6" ${st}/>`),
  book: S(`<path d="M4 5c3-1 6-1 8 1v14c-2-2-5-2-8-1ZM20 5c-3-1-6-1-8 1v14c2-2 5-2 8-1Z" ${st}/>`),
  clock: S(`<circle cx="12" cy="13" r="8" ${st}/><path d="M12 9v4l3 2M10 2h4" ${st}/>`),
  lock: S(`<rect x="5" y="11" width="14" height="10" rx="2.5" fill="#A39B92"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="#A39B92" stroke-width="2.6"/><circle cx="12" cy="16" r="1.6" fill="#fff"/>`),
  star: S(`<path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5-4.9-4.5 6.6-.8Z" fill="#FFD86B" stroke="#D9AE36" stroke-width="1.5" stroke-linejoin="round"/>`),
  starEmpty: S(`<path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5-4.9-4.5 6.6-.8Z" fill="#EFE6D8" stroke="#CFC3B2" stroke-width="1.5" stroke-linejoin="round"/>`),
  combo: S(`<path d="M13 2 5 14h6l-1 8 8-12h-6Z" fill="#FFB5A7" stroke="#D98473" stroke-width="1.6" stroke-linejoin="round"/>`),
  moves: S(`<path d="M7 4v10M7 4 4 7M7 4l3 3M17 20V10M17 20l-3-3M17 20l3-3" ${st}/>`),
  pairs: S(`<rect x="3" y="5" width="8" height="12" rx="2" ${st}/><rect x="13" y="7" width="8" height="12" rx="2" ${st}/>`),
  timer: S(`<path d="M7 3h10M7 21h10M8 3c0 5 8 6 8 9s-8 4-8 9M16 3c0 5-8 6-8 9s8 4 8 9" ${st}/>`),
  confetti: (color) => S(`<path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5-4.9-4.5 6.6-.8Z" fill="${color}"/>`)
};

export function starsHtml(n, total = 3) {
  let s = '';
  for (let i = 0; i < total; i++) s += i < n ? ICONS.star : ICONS.starEmpty;
  return s;
}
