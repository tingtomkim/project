// 메뉴 화면들 (타이틀, 난이도, 스테이지, 클리어, 실패, 도감, 일시정지)
import { h, button, tileSrc, bgSrc, formatTime } from './dom.js';
import { ICONS, starsHtml } from './icons.js';

const AGE_INFO = {
  kid: { sub: '3~6세', icon: 'triceratops', desc: '그림을 맞춰요. 틀려도 괜찮아요!' },
  child: { sub: '7~12세', icon: 'stegosaurus', desc: '점수와 별을 모아요.' },
  adult: { sub: '13세 이상', icon: 'trex', desc: '층이 쌓인 보드와 제한 시간.' }
};

const PRAISE = ['정말 잘했어요!', '최고예요!', '공룡들이 박수를 쳐요!', '대단해요!'];

function head(title, onBack, extra) {
  return h('div', { class: 'screen-head' },
    button('', { cls: 'icon-btn', icon: ICONS.back, aria: '뒤로', onClick: onBack }),
    h('h2', { text: title }),
    extra || null);
}

export function titleScreen({ hasSaved, onStart, onContinue, onDex }) {
  return h('section', { class: 'screen title', 'aria-label': '타이틀' },
    h('div', { class: 'title-art', 'aria-hidden': 'true' },
      h('img', { src: tileSrc('triceratops'), alt: '' }),
      h('img', { src: tileSrc('trex'), alt: '' }),
      h('img', { src: tileSrc('brachiosaurus'), alt: '' })),
    h('h1', { class: 'logo' }, 'Dino Mahjong', h('span', { text: 'World' })),
    h('div', { class: 'menu' },
      button('시작', { icon: ICONS.play, onClick: onStart }),
      hasSaved ? button('이어하기', { cls: 'btn secondary', icon: ICONS.next, onClick: onContinue }) : null,
      button('도감', { cls: 'btn lilac', icon: ICONS.book, onClick: onDex })));
}

export function ageScreen({ ages, getAgeConfig, lastAge, adultTimeLimitSec, onPick, onTimeLimit, onBack }) {
  const cards = ages.map(age => {
    const cfg = getAgeConfig(age);
    const info = AGE_INFO[age];
    const card = h('div', { class: `card age-card${age === lastAge ? ' last' : ''}` },
      age === lastAge ? h('span', { class: 'badge-last', text: '지난번 선택' }) : null,
      h('img', { class: 'icon', src: tileSrc(info.icon), alt: '' }),
      h('h3', { text: cfg.labelKo }),
      h('span', { class: 'sub', text: info.sub }),
      h('p', { class: 'sub', text: info.desc }));
    if (cfg.timeLimitOptionsSec.length > 1) {
      const seg = h('div', { class: 'seg', role: 'group', 'aria-label': '제한 시간' });
      const render = val => {
        seg.textContent = '';
        for (const sec of cfg.timeLimitOptionsSec) {
          seg.append(h('button', {
            type: 'button', 'aria-pressed': String(sec === val),
            text: sec === 0 ? '없음' : `${sec / 60}분`,
            onclick: e => { e.stopPropagation(); onTimeLimit(sec); render(sec); }
          }));
        }
      };
      render(adultTimeLimitSec);
      card.append(h('span', { class: 'sub', text: '제한 시간' }), seg);
    }
    card.append(button(`${cfg.labelKo} 시작`, { icon: ICONS.play, onClick: () => onPick(age) }));
    return card;
  });
  return h('section', { class: 'screen', 'aria-label': '난이도 선택' },
    head('누가 할까요?', onBack),
    h('div', { class: 'cards' }, cards));
}

export function stageScreen({ age, ageLabel, stages, isUnlocked, records, showScore, onPick, onBack }) {
  const grid = h('div', { class: 'stage-grid' });
  for (const st of stages) {
    const open = isUnlocked(st.id);
    const rec = records[st.id];
    const btn = h('button', {
      type: 'button', class: `stage-btn${open ? '' : ' locked'}`,
      'aria-label': `${st.number}단계${open ? '' : ', 잠김'}${rec && rec.cleared ? `, 별 ${rec.bestStars}개` : ''}`,
      'aria-disabled': open ? null : 'true'
    },
      h('span', { class: `bg-chip ${st.background}` }, h('img', { src: bgSrc(st.background), alt: '' })),
      h('span', { class: 'num', text: String(st.number) }));
    if (!open) btn.insertAdjacentHTML('beforeend', `<span class="stars">${ICONS.lock}</span>`);
    else if (rec && rec.cleared) {
      btn.append(h('span', { class: 'stars', html: starsHtml(rec.bestStars) }));
      if (showScore) btn.append(h('span', { class: 'best', text: `최고 ${rec.bestScore}` }));
    } else btn.append(h('span', { class: 'stars', html: starsHtml(0) }));
    if (open) btn.addEventListener('click', () => onPick(st.id));
    grid.append(btn);
  }
  return h('section', { class: 'screen', 'aria-label': '스테이지 선택' },
    head(`${ageLabel} 스테이지`, onBack),
    grid);
}

export function clearScreen({ age, result, stage, record, unlocked, hero, onNext, onRetry, onStages }) {
  const kid = age === 'kid';
  const panel = h('div', { class: 'panel result-panel' },
    h('img', { class: 'hero', src: tileSrc(hero.id), alt: hero.nameKo }),
    h('h2', { text: kid ? '참 잘했어요!' : '클리어!' }),
    h('div', { class: 'stars big', role: 'img', 'aria-label': `별 ${result.stars}개`, html: starsHtml(result.stars) }));
  if (kid) {
    panel.append(h('p', { class: 'praise', text: `${hero.nameKo}: "${PRAISE[result.moves % PRAISE.length]}"` }));
  } else {
    if (record.newBest) panel.append(h('span', { class: 'best-badge', text: '최고 기록!' }));
    const rows = [
      ['점수', result.score],
      ['시간', formatTime(result.timeMs) + (stage.parTimeSec ? ` / 기준 ${formatTime(stage.parTimeSec * 1000)}` : '')],
      ['이동 수', result.moves]
    ];
    if (age === 'adult') rows.push(['최대 콤보', `x${result.maxCombo}`], ['실수', result.mistakes]);
    const dl = h('dl', { class: 'stats' });
    for (const [k, v] of rows) dl.append(h('dt', { text: k }), h('dd', { text: String(v) }));
    panel.append(dl);
  }
  for (const d of unlocked) {
    panel.append(h('div', { class: 'unlock-card' },
      h('img', { src: tileSrc(d.id), alt: '' }),
      h('div', {}, h('strong', { text: `새 친구! ${d.nameKo}` }), h('div', { class: 'sub', text: d.descKo }))));
  }
  panel.append(h('div', { class: 'row' },
    button('다음', { icon: ICONS.next, onClick: onNext, disabled: !onNext }),
    button('다시', { cls: 'btn secondary', icon: ICONS.retry, onClick: onRetry }),
    button('스테이지', { cls: 'btn ghost', icon: ICONS.home, onClick: onStages })));
  return h('section', { class: 'screen result-screen', 'aria-label': '클리어' }, panel);
}

export function failScreen({ reason, onRetry, onStages }) {
  const why = reason === 'timeout' ? '시간이 다 됐어요.' : '더 이상 맞출 수 있는 짝이 없어요.';
  return h('section', { class: 'screen result-screen', 'aria-label': '실패' },
    h('div', { class: 'panel result-panel' },
      h('img', { class: 'hero', src: tileSrc('egg'), alt: '' }),
      h('h2', { text: '다시 해볼까요?' }),
      h('p', { text: why }),
      h('div', { class: 'row' },
        button('다시', { icon: ICONS.retry, onClick: onRetry }),
        button('스테이지', { cls: 'btn ghost', icon: ICONS.home, onClick: onStages }))));
}

export function dexScreen({ dinos, dex, unlockText, onBack }) {
  const owned = dinos.filter(d => dex[d.id] && dex[d.id].unlocked).length;
  const grid = h('div', { class: 'dex-grid' });
  for (const d of dinos) {
    const e = dex[d.id] || { unlocked: false, matchCount: 0 };
    grid.append(e.unlocked
      ? h('div', { class: 'dex-card' },
          h('img', { src: tileSrc(d.id), alt: '' }),
          h('h3', { text: d.nameKo }),
          h('p', { text: d.descKo }),
          h('span', { class: 'count', text: `${e.matchCount}번 맞췄어요` }))
      : h('div', { class: 'dex-card locked', 'aria-label': `잠긴 공룡, ${unlockText(d)}` },
          h('img', { src: tileSrc(d.id), alt: '' }),
          h('h3', { text: '?' }),
          h('p', { text: unlockText(d) })));
  }
  return h('section', { class: 'screen', 'aria-label': '도감' },
    head('공룡 도감', onBack, h('span', { class: 'dex-progress', text: `${owned} / ${dinos.length}` })),
    grid);
}

export function pauseOverlay({ onResume, onRestart, onExit }) {
  const resume = button('계속', { icon: ICONS.play, onClick: onResume });
  const el = h('div', { class: 'overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': '일시정지' },
    h('div', { class: 'panel' },
      h('h2', { text: '잠깐 쉬어요' }),
      h('div', { class: 'menu' },
        resume,
        button('재시작', { cls: 'btn secondary', icon: ICONS.retry, onClick: onRestart }),
        button('나가기', { cls: 'btn ghost', icon: ICONS.home, onClick: onExit }))));
  setTimeout(() => resume.focus(), 0);
  return el;
}

export function confetti(colors) {
  const box = h('div', { class: 'confetti', 'aria-hidden': 'true' });
  for (let i = 0; i < 28; i++) {
    const s = h('span', { html: ICONS.confetti(colors[i % colors.length]) }).firstChild;
    s.style.left = `${Math.random() * 100}%`;
    s.style.animationDelay = `${Math.random() * 0.5}s`;
    box.append(s);
  }
  setTimeout(() => box.remove(), 2200);
  return box;
}
