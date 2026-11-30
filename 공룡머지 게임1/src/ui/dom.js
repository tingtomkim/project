// 작은 DOM 도우미
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

// 버튼: 아이콘 SVG 문자열 + 글자
export function button(label, { icon, cls = 'btn', onClick, aria, disabled } = {}) {
  const b = h('button', { type: 'button', class: cls, 'aria-label': aria, disabled });
  if (icon) b.insertAdjacentHTML('beforeend', icon);
  if (label) b.append(h('span', { text: label }));
  if (onClick) b.addEventListener('click', onClick);
  return b;
}

export const tileSrc = id => `assets/tiles/${id}.svg`;
export const bgSrc = id => `assets/bg/${id}.svg`;

export function formatTime(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function prefersReducedMotion() {
  return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
