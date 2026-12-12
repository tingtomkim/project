/*
 * CatController - 주황 줄무늬 고양이 캐릭터
 * - 그림: SVG (모든 화면에서 같은 디자인을 재사용)
 * - 표정: data-eyes / data-mouth 속성으로 전환
 * - 행동: anim-XXX 클래스로 CSS 애니메이션 실행 (css/style.css 의 "고양이 애니메이션" 참고)
 *
 * 사용 예)
 *   const cat = new CG.CatController(document.querySelector('#cat'));
 *   cat.react('eat', { say: '냠냠', itemKey: 'tuna' });
 */
window.CG = window.CG || {};

(function () {
  const O = '#5b4636', FUR = '#f6a04d', STRIPE = '#d9792e', CREAM = '#fff1dc';
  const S = `stroke="${O}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;

  const CAT_SVG = `
  <svg class="cat-svg" viewBox="0 0 200 215" aria-hidden="true">
    <g class="c-all">
      <g class="c-tail">
        <path d="M140 176 Q194 166 184 112 Q180 86 160 82" stroke="${O}" stroke-width="27" fill="none" stroke-linecap="round"/>
        <path d="M140 176 Q194 166 184 112 Q180 86 160 82" stroke="${FUR}" stroke-width="20" fill="none" stroke-linecap="round"/>
        <path d="M178 150 l12 -4 M184 124 l12 0 M174 98 l11 -6" stroke="${STRIPE}" stroke-width="6" stroke-linecap="round"/>
      </g>
      <g class="c-body">
        <ellipse cx="100" cy="162" rx="56" ry="44" fill="${FUR}" ${S}/>
        <path d="M50 148 q12 4 20 -2 M47 166 q12 4 20 -2 M150 148 q-12 4 -20 -2 M153 166 q-12 4 -20 -2" stroke="${STRIPE}" stroke-width="6" fill="none" stroke-linecap="round"/>
        <ellipse cx="100" cy="170" rx="32" ry="30" fill="${CREAM}"/>
      </g>
      <g class="c-paws">
        <ellipse cx="78" cy="202" rx="16" ry="10" fill="${CREAM}" ${S}/>
        <ellipse cx="122" cy="202" rx="16" ry="10" fill="${CREAM}" ${S}/>
        <path d="M73 198 v6 M83 198 v6 M117 198 v6 M127 198 v6" stroke="${O}" stroke-width="2" stroke-linecap="round"/>
      </g>
      <g class="c-pawup">
        <path d="M128 150 Q150 128 164 104" stroke="${O}" stroke-width="22" fill="none" stroke-linecap="round"/>
        <path d="M128 150 Q150 128 164 104" stroke="${FUR}" stroke-width="15" fill="none" stroke-linecap="round"/>
        <circle cx="166" cy="100" r="12" fill="${CREAM}" ${S}/>
        <circle cx="166" cy="102" r="4" fill="#ff9db0"/><circle cx="160" cy="94" r="2.4" fill="#ff9db0"/><circle cx="167" cy="91" r="2.4" fill="#ff9db0"/><circle cx="173" cy="95" r="2.4" fill="#ff9db0"/>
      </g>
      <g class="c-head">
        <path d="M52 80 L48 22 L94 50 Z" fill="${FUR}" ${S}/>
        <path d="M60 68 L57 36 L84 53 Z" fill="#ffb3c1"/>
        <path d="M148 80 L152 22 L106 50 Z" fill="${FUR}" ${S}/>
        <path d="M140 68 L143 36 L116 53 Z" fill="#ffb3c1"/>
        <ellipse cx="100" cy="88" rx="62" ry="51" fill="${FUR}" ${S}/>
        <path d="M100 40 v15 M85 43 l3 13 M115 43 l-3 13" stroke="${STRIPE}" stroke-width="5" stroke-linecap="round"/>
        <path d="M40 86 h15 M41 99 h12 M160 86 h-15 M159 99 h-12" stroke="${STRIPE}" stroke-width="5" stroke-linecap="round"/>
        <ellipse cx="100" cy="110" rx="27" ry="18" fill="${CREAM}"/>
        <ellipse cx="60" cy="106" rx="9" ry="5.5" fill="#ff9db0" opacity=".75"/>
        <ellipse cx="140" cy="106" rx="9" ry="5.5" fill="#ff9db0" opacity=".75"/>

        <!-- 눈 -->
        <g class="e e-open">
          <circle cx="76" cy="88" r="12.5" fill="#3a2a22"/><circle cx="124" cy="88" r="12.5" fill="#3a2a22"/>
          <circle cx="80" cy="83" r="5" fill="#fff"/><circle cx="128" cy="83" r="5" fill="#fff"/>
          <circle cx="72" cy="93" r="2.2" fill="#fff"/><circle cx="120" cy="93" r="2.2" fill="#fff"/>
        </g>
        <g class="e e-happy"><path d="M63 92 Q76 76 89 92 M111 92 Q124 76 137 92" stroke="#3a2a22" stroke-width="5.5" fill="none" stroke-linecap="round"/></g>
        <g class="e e-closed"><path d="M63 88 Q76 98 89 88 M111 88 Q124 98 137 88" stroke="#3a2a22" stroke-width="5" fill="none" stroke-linecap="round"/></g>
        <g class="e e-wide">
          <circle cx="76" cy="86" r="15" fill="#fff" ${S}/><circle cx="124" cy="86" r="15" fill="#fff" ${S}/>
          <circle cx="76" cy="88" r="6" fill="#3a2a22"/><circle cx="124" cy="88" r="6" fill="#3a2a22"/>
        </g>
        <g class="e e-sharp">
          <circle cx="76" cy="90" r="11" fill="#3a2a22"/><circle cx="124" cy="90" r="11" fill="#3a2a22"/>
          <circle cx="79" cy="91" r="3.5" fill="#cfff6b"/><circle cx="127" cy="91" r="3.5" fill="#cfff6b"/>
          <path d="M62 80 L92 88 L92 76 L62 76 Z M138 80 L108 88 L108 76 L138 76 Z" fill="${FUR}"/>
          <path d="M62 80 L92 88 M138 80 L108 88" stroke="#3a2a22" stroke-width="5" stroke-linecap="round"/>
        </g>
        <g class="e e-smirk">
          <circle cx="76" cy="90" r="11" fill="#3a2a22"/><circle cx="124" cy="90" r="11" fill="#3a2a22"/>
          <circle cx="79" cy="92" r="3" fill="#fff"/><circle cx="127" cy="92" r="3" fill="#fff"/>
          <rect x="62" y="74" width="30" height="14" fill="${FUR}"/><rect x="108" y="74" width="30" height="14" fill="${FUR}"/>
          <path d="M64 88 H90 M110 88 H136" stroke="#3a2a22" stroke-width="4.5" stroke-linecap="round"/>
        </g>
        <g class="e e-sad">
          <circle cx="76" cy="92" r="10" fill="#3a2a22"/><circle cx="124" cy="92" r="10" fill="#3a2a22"/>
          <circle cx="79" cy="89" r="3.5" fill="#fff"/><circle cx="127" cy="89" r="3.5" fill="#fff"/>
          <path d="M64 76 L88 70 M136 76 L112 70" stroke="#3a2a22" stroke-width="4" stroke-linecap="round"/>
          <path d="M66 104 q-4 8 0 12 q4 -4 0 -12 Z" fill="#8fd3ff"/>
        </g>
        <g class="e e-heart">
          <path d="M76 98 L64 86 Q60 76 70 76 Q75 76 76 82 Q77 76 82 76 Q92 76 88 86 Z" fill="#ff5d7a" ${S} stroke-width="2.5"/>
          <path d="M124 98 L112 86 Q108 76 118 76 Q123 76 124 82 Q125 76 130 76 Q140 76 136 86 Z" fill="#ff5d7a" ${S} stroke-width="2.5"/>
        </g>

        <path d="M93 101 h14 l-7 8 Z" fill="#ff8fa3" stroke="${O}" stroke-width="2.5" stroke-linejoin="round"/>

        <!-- 입 -->
        <path class="m m-smile" d="M87 112 Q93.5 119 100 112 Q106.5 119 113 112" stroke="${O}" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <g class="m m-open"><path d="M88 111 Q100 134 112 111 Z" fill="#c0505f" ${S} stroke-width="3"/><path d="M93 121 Q100 128 107 121 Q100 118 93 121 Z" fill="#ff8fa3"/></g>
        <ellipse class="m m-o" cx="100" cy="118" rx="6.5" ry="8.5" fill="#c0505f" ${S} stroke-width="3"/>
        <path class="m m-frown" d="M89 120 Q100 110 111 120" stroke="${O}" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <g class="m m-drool"><path d="M87 112 Q93.5 119 100 112 Q106.5 119 113 112" stroke="${O}" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M108 116 q-4 10 0 14 q4 -4 0 -14 Z" fill="#9fdcff" stroke="${O}" stroke-width="1.5"/></g>

        <path d="M72 108 L30 100 M72 113 L30 118 M128 108 L170 100 M128 113 L170 118" stroke="${O}" stroke-width="2" stroke-linecap="round"/>
      </g>
      <g class="c-held"></g>
      <g class="c-flour">
        <circle cx="70" cy="60" r="12" fill="#fff"/><circle cx="120" cy="54" r="15" fill="#fff"/><circle cx="96" cy="44" r="10" fill="#fff"/>
        <circle cx="140" cy="76" r="9" fill="#fff"/><circle cx="56" cy="80" r="8" fill="#fff"/><circle cx="70" cy="150" r="13" fill="#fff"/>
        <circle cx="130" cy="160" r="15" fill="#fff"/><circle cx="104" cy="186" r="10" fill="#fff"/><circle cx="168" cy="130" r="9" fill="#fff"/>
      </g>
      <g class="c-pot"></g>
    </g>
  </svg>
  <div class="cat-emote"></div>
  <div class="cat-bubble"></div>`;

  // 행동 정의: 애니메이션, 표정, 말풍선 이모트, 들고 있는 물건 여부
  const ACTIONS = {
    idle:     { anim: '',         eyes: null,    mouth: null },
    eat:      { anim: 'eat',      eyes: 'happy', mouth: 'open',  emote: '냠냠', held: 'eat',   ms: 1700, sfx: 'meow' },
    carry:    { anim: 'walk',     eyes: 'happy', mouth: 'smile', emote: '♪',    held: 'mouth', ms: 1800 },
    drool:    { anim: 'wiggle',   eyes: 'heart', mouth: 'drool', emote: '꿀꺽', ms: 1800 },
    play:     { anim: 'play',     eyes: 'wide',  mouth: 'open',  emote: '퍽!',  paw: true, ms: 1500 },
    hunt:     { anim: 'hunt',     eyes: 'sharp', mouth: 'smile', emote: '!',    ms: 1800 },
    happy:    { anim: 'happy',    eyes: 'happy', mouth: 'open',  emote: '💕',   held: 'hug',   ms: 1700, sfx: 'meow' },
    push:     { anim: 'push',     eyes: 'smirk', mouth: 'smile', emote: '툭',   paw: true, ms: 1500 },
    hide:     { anim: 'hide',     eyes: 'happy', mouth: 'smile', emote: '♨',    pot: true, ms: 2000 },
    floured:  { anim: 'surprise', eyes: 'closed', mouth: 'o',    emote: '에취!', flour: true, ms: 1600 },
    jump:     { anim: 'jump',     eyes: 'wide',  mouth: 'open',  emote: '폴짝!', ms: 1400 },
    chase:    { anim: 'chase',    eyes: 'sharp', mouth: 'open',  emote: '다다다', ms: 1600 },
    sniff:    { anim: 'sniff',    eyes: 'open',  mouth: 'smile', emote: '킁킁', ms: 1600 },
    walk:     { anim: 'walk',     eyes: 'open',  mouth: 'smile', emote: '♪',    ms: 1600 },
    surprise: { anim: 'surprise', eyes: 'wide',  mouth: 'o',     emote: '!!',   ms: 1300 },
    sad:      { anim: 'sad',      eyes: 'sad',   mouth: 'frown', emote: '?',    ms: 800 },
    celebrate:{ anim: 'happy',    eyes: 'happy', mouth: 'open',  emote: '🎉',   ms: 0 },
    sleep:    { anim: 'sleep',    eyes: 'closed', mouth: 'smile', emote: 'Zzz', ms: 0 },
    fail:     { anim: 'sad',      eyes: 'sad',   mouth: 'frown', emote: '💦',   ms: 0 },
  };

  const MOOD_FACE = {
    normal:  { eyes: 'open',  mouth: 'smile' },
    naughty: { eyes: 'smirk', mouth: 'smile' },
    hunter:  { eyes: 'sharp', mouth: 'smile' },
    sleepy:  { eyes: 'closed', mouth: 'smile' },
  };

  class CatController {
    constructor(el, { mood = 'normal' } = {}) {
      this.el = el;
      el.classList.add('cat-wrap');
      el.innerHTML = CAT_SVG;
      this.svg = el.querySelector('svg');
      this.held = el.querySelector('.c-held');
      this.pot = el.querySelector('.c-pot');
      this.emoteEl = el.querySelector('.cat-emote');
      this.bubbleEl = el.querySelector('.cat-bubble');
      this.timer = null; this.bubbleTimer = null;
      this.pot.innerHTML = `<g transform="translate(36 120) scale(1.3)">${CG.Art.inner('pot')}</g>`;
      this.setMood(mood);
      this.setFat(0);
      this.setFloured(false);
    }

    setMood(mood) { this.mood = MOOD_FACE[mood] ? mood : 'normal'; this.idle(); }

    setFace(eyes, mouth) {
      const def = MOOD_FACE[this.mood];
      this.el.dataset.eyes = eyes || def.eyes;
      this.el.dataset.mouth = mouth || def.mouth;
    }

    /** 0 ~ 1 : 숫자가 클수록 통통해집니다 (챕터 1 배부름 연출) */
    setFat(level) { this.el.style.setProperty('--fat', (1 + Math.max(0, Math.min(1, level)) * 0.28).toFixed(3)); }

    setFloured(on) { this.el.classList.toggle('floured', !!on); }

    idle() {
      clearTimeout(this.timer);
      this.el.className = this.el.className.replace(/\banim-\S+/g, '').trim();
      this.el.classList.add('anim-idle');
      this.el.classList.remove('show-paw', 'show-pot');
      this.held.innerHTML = '';
      this.emote('');
      this.setFace();
    }

    emote(text) {
      this.emoteEl.textContent = text || '';
      this.emoteEl.classList.remove('pop');
      if (text) { void this.emoteEl.offsetWidth; this.emoteEl.classList.add('pop'); }
    }

    say(text, ms = 2200) {
      clearTimeout(this.bubbleTimer);
      if (!text) { this.bubbleEl.classList.remove('show'); return; }
      this.bubbleEl.textContent = text;
      this.bubbleEl.classList.remove('show'); void this.bubbleEl.offsetWidth;
      this.bubbleEl.classList.add('show');
      if (ms) this.bubbleTimer = setTimeout(() => this.bubbleEl.classList.remove('show'), ms);
    }

    /**
     * 행동 실행
     * @param {string} action ACTIONS 의 키
     * @param {{say?:string, itemKey?:string, sticky?:boolean}} opt
     */
    react(action, opt = {}) {
      const a = ACTIONS[action] || ACTIONS.happy;
      clearTimeout(this.timer);
      this.el.className = this.el.className.replace(/\banim-\S+/g, '').trim();
      void this.el.offsetWidth;                        // 애니메이션 재시작
      if (a.anim) this.el.classList.add('anim-' + a.anim);
      this.el.classList.toggle('show-paw', !!a.paw);
      this.el.classList.toggle('show-pot', !!a.pot);
      this.setFace(a.eyes, a.mouth);
      this.emote(a.emote);
      if (a.flour) this.setFloured(true);

      this.held.innerHTML = '';
      if (a.held && opt.itemKey && CG.Art.has(opt.itemKey)) {
        const pos = { eat: 'translate(78 104) scale(.44)', mouth: 'translate(70 102) scale(.6)', hug: 'translate(72 128) scale(.56)' }[a.held];
        this.held.innerHTML = `<g class="held-${a.held}"><g transform="${pos}">${CG.Art.inner(opt.itemKey)}</g></g>`;
      }
      if (opt.say) this.say(opt.say);
      if (a.sfx) CG.Audio.play(a.sfx);

      if (a.ms && !opt.sticky) this.timer = setTimeout(() => this.idle(), a.ms);
    }
  }

  CG.CatController = CatController;
})();
