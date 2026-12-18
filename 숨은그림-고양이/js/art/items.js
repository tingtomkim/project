/*
 * 숨은 물건 그림 (SVG)
 * - 모든 그림은 100x100 상자 안에 그려져 있습니다. (가운데 = 50,50)
 * - 새 물건을 추가하려면 ART 객체에 키와 SVG 문자열을 추가하면 됩니다.
 * - 나중에 PNG 이미지로 바꾸고 싶다면 CG.Art.setImage('키', '경로') 를 사용하세요.
 */
window.CG = window.CG || {};

(function () {
  const O = '#5b4636';                       // 공통 외곽선 색
  const S = `stroke="${O}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
  const SN = `stroke="${O}" stroke-width="2.5" stroke-linecap="round" fill="none"`;
  const eye = (x, y, r = 4) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="#3a2a22"/><circle cx="${x + r * 0.35}" cy="${y - r * 0.35}" r="${r * 0.38}" fill="#fff"/>`;
  const blush = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="4" ry="2.5" fill="#ff9db0" opacity=".8"/>`;

  const ART = {
    /* ---------------- CHAPTER 1 : 거실 ---------------- */
    goldfish: `
      <path d="M64 50 L90 32 L85 50 L90 68 Z" fill="#ff8a2a" ${S}/>
      <ellipse cx="44" cy="50" rx="26" ry="18" fill="#ffa53d" ${S}/>
      <path d="M36 33 Q46 20 58 34" fill="#ff8a2a" ${S}/>
      <path d="M40 66 Q46 76 54 66" fill="#ff8a2a" ${S}/>
      <path d="M52 40 Q56 50 52 60" ${SN}/>
      ${eye(31, 46, 5)}${blush(30, 56)}
      <path d="M20 53 Q23 55 20 57" ${SN}/>`,

    tuna: `
      <ellipse cx="50" cy="72" rx="32" ry="11" fill="#9aa8b8" ${S}/>
      <rect x="18" y="38" width="64" height="34" fill="#7cc3ea" ${S}/>
      <ellipse cx="50" cy="38" rx="32" ry="11" fill="#e3e8ee" ${S}/>
      <ellipse cx="50" cy="38" rx="24" ry="7" fill="none" stroke="#b9c3cf" stroke-width="2"/>
      <path d="M56 36 a6 4 0 1 1 10 0" ${SN}/>
      <path d="M30 56 Q42 46 58 56 Q42 64 30 56 Z" fill="#fff" ${S} stroke-width="2"/>
      <path d="M58 56 L66 50 L66 62 Z" fill="#fff" ${S} stroke-width="2"/>
      <circle cx="36" cy="55" r="1.8" fill="${O}"/>`,

    catfood: `
      <path d="M26 22 L74 22 L80 88 L20 88 Z" fill="#f7c873" ${S}/>
      <path d="M26 22 L74 22 L75 34 L25 34 Z" fill="#ef8b6b" ${S}/>
      <path d="M30 22 L34 16 L38 22 L42 16 L46 22 L50 16 L54 22 L58 16 L62 22 L66 16 L70 22" ${SN}/>
      <circle cx="50" cy="58" r="15" fill="#fff4dc" ${S} stroke-width="2.5"/>
      <path d="M41 50 L43 42 L48 48 M59 50 L57 42 L52 48" fill="#f6a04d" ${S} stroke-width="2"/>
      ${eye(45, 57, 2.4)}${eye(55, 57, 2.4)}
      <path d="M47 63 Q50 66 53 63" ${SN} stroke-width="2"/>
      <circle cx="32" cy="80" r="3.5" fill="#b9733d"/><circle cx="42" cy="82" r="3.5" fill="#b9733d"/><circle cx="66" cy="80" r="3.5" fill="#b9733d"/>`,

    fish: `
      <path d="M70 50 L92 34 L88 50 L92 66 Z" fill="#7fb3cf" ${S}/>
      <path d="M10 50 Q30 26 60 34 Q74 40 72 50 Q74 60 60 66 Q30 74 10 50 Z" fill="#a9d2e6" ${S}/>
      <path d="M18 52 Q38 66 64 60" fill="none" stroke="#e8f5fb" stroke-width="5" stroke-linecap="round"/>
      <path d="M32 38 Q36 50 32 62" ${SN}/>
      ${eye(22, 46, 3.6)}
      <path d="M44 40 L48 44 M52 40 L56 44" ${SN} stroke-width="2"/>`,

    milk: `
      <path d="M30 36 L50 18 L70 36 Z" fill="#dfeffc" ${S}/>
      <rect x="30" y="36" width="40" height="52" fill="#fff" ${S}/>
      <rect x="30" y="52" width="40" height="20" fill="#8fc7f0" ${S} stroke-width="2.5"/>
      <rect x="44" y="12" width="12" height="8" fill="#8fc7f0" ${S} stroke-width="2"/>
      <text x="50" y="66.5" font-size="11" font-weight="700" text-anchor="middle" fill="#fff" font-family="sans-serif">우유</text>
      <path d="M36 80 Q40 76 44 80" ${SN} stroke-width="2"/>`,

    treat: `
      <g transform="rotate(-18 50 50)">
        <rect x="36" y="12" width="28" height="76" rx="6" fill="#ff9fb8" ${S}/>
        <path d="M36 22 L40 16 L44 22 L48 16 L52 22 L56 16 L60 22 L64 16" ${SN} stroke-width="2"/>
        <rect x="36" y="40" width="28" height="22" fill="#fff0f4" ${S} stroke-width="2"/>
        <path d="M40 51 Q48 44 56 51 Q48 57 40 51 Z" fill="#ffb347" ${S} stroke-width="1.8"/>
        <path d="M56 51 L61 47 L61 55 Z" fill="#ffb347" ${S} stroke-width="1.8"/>
        <circle cx="44" cy="74" r="2.5" fill="#fff"/><circle cx="54" cy="78" r="2.5" fill="#fff"/>
      </g>`,

    fishtoy: `
      <path d="M8 30 Q20 10 30 26 Q38 40 26 44" ${SN} stroke="#d58fd1"/>
      <path d="M66 50 L90 36 L84 50 L90 64 Z" fill="#ffd166" ${S}/>
      <path d="M14 52 Q30 30 56 36 Q70 42 68 52 Q70 62 56 66 Q30 72 14 52 Z" fill="#c7a6f2" ${S}/>
      <path d="M34 36 L30 66 M44 36 L42 68 M54 38 L54 66" stroke="#9b74e0" stroke-width="4" stroke-linecap="round"/>
      ${eye(24, 49, 3.6)}
      <path d="M18 58 Q21 60 24 58" ${SN} stroke-width="2"/>
      <circle cx="26" cy="44" r="3" fill="#ff7fa8" ${S} stroke-width="1.5"/>`,

    mousedoll: `
      <path d="M78 66 Q96 70 90 50 Q86 38 94 30" ${SN} stroke="#d68a9a" stroke-width="3.5"/>
      <ellipse cx="50" cy="62" rx="30" ry="22" fill="#c9c2d3" ${S}/>
      <circle cx="30" cy="34" r="12" fill="#c9c2d3" ${S}/><circle cx="30" cy="34" r="6.5" fill="#ffb7c5"/>
      <circle cx="60" cy="32" r="12" fill="#c9c2d3" ${S}/><circle cx="60" cy="32" r="6.5" fill="#ffb7c5"/>
      <circle cx="45" cy="50" r="18" fill="#d8d2e1" ${S}/>
      <circle cx="39" cy="48" r="3" fill="#3a2a22"/><circle cx="51" cy="48" r="3" fill="#3a2a22"/>
      <circle cx="45" cy="56" r="3" fill="#ff8fa3"/>
      <path d="M38 70 l4 4 M46 72 l4 4 M54 70 l4 4" stroke="#8e86a0" stroke-width="2" stroke-dasharray="2 2"/>
      ${blush(35, 56)}${blush(55, 56)}`,

    bowl: `
      <ellipse cx="50" cy="46" rx="34" ry="10" fill="#9a5b32" ${S}/>
      <circle cx="38" cy="43" r="4" fill="#c07a44"/><circle cx="50" cy="40" r="4.5" fill="#c07a44"/><circle cx="62" cy="43" r="4" fill="#c07a44"/><circle cx="45" cy="47" r="3.5" fill="#b0683a"/>
      <path d="M16 46 Q20 80 50 80 Q80 80 84 46 Z" fill="#ff8fa3" ${S}/>
      <ellipse cx="50" cy="86" rx="22" ry="5" fill="#ff7090" ${S} stroke-width="2.5"/>
      <circle cx="50" cy="64" r="5" fill="#fff"/><circle cx="42" cy="58" r="2.6" fill="#fff"/><circle cx="50" cy="55" r="2.6" fill="#fff"/><circle cx="58" cy="58" r="2.6" fill="#fff"/>`,

    waterbowl: `
      <path d="M16 46 Q20 80 50 80 Q80 80 84 46 Z" fill="#7fb8ef" ${S}/>
      <ellipse cx="50" cy="46" rx="34" ry="10" fill="#cdeeff" ${S}/>
      <path d="M32 46 Q40 42 48 46 Q56 50 64 46" fill="none" stroke="#7fc2ee" stroke-width="2.5" stroke-linecap="round"/>
      <ellipse cx="50" cy="86" rx="22" ry="5" fill="#5f9fe0" ${S} stroke-width="2.5"/>
      <path d="M72 14 Q80 26 72 30 Q64 26 72 14 Z" fill="#a8dcff" ${S} stroke-width="2"/>
      <path d="M30 60 Q50 70 70 60" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>`,

    /* ---------------- CHAPTER 2 : 주방 ---------------- */
    cup: `
      <path d="M30 18 L70 18 L64 86 L36 86 Z" fill="#e3f5ff" fill-opacity=".9" ${S}/>
      <path d="M33 46 L67 46 L64 86 L36 86 Z" fill="#a6dcf7" fill-opacity=".8"/>
      <path d="M30 18 L70 18 L64 86 L36 86 Z" fill="none" ${S}/>
      <path d="M38 26 L40 76" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
      <ellipse cx="50" cy="18" rx="20" ry="4" fill="#f4fbff" ${S} stroke-width="2.5"/>`,

    wineglass: `
      <path d="M28 14 Q26 52 50 56 Q74 52 72 14 Z" fill="#eaf7ff" fill-opacity=".9" ${S}/>
      <path d="M30 32 Q30 52 50 54 Q70 52 70 32 Z" fill="#ffb3c7" fill-opacity=".85"/>
      <path d="M28 14 Q26 52 50 56 Q74 52 72 14 Z" fill="none" ${S}/>
      <path d="M50 56 L50 82" ${S}/>
      <ellipse cx="50" cy="86" rx="18" ry="5" fill="#eaf7ff" ${S}/>
      <path d="M36 20 Q34 36 38 46" stroke="#fff" stroke-width="3.5" stroke-linecap="round" fill="none"/>`,

    plate: `
      <ellipse cx="50" cy="54" rx="42" ry="27" fill="#fff" ${S}/>
      <ellipse cx="50" cy="54" rx="29" ry="17" fill="#f5f0e8" stroke="#d9cfc2" stroke-width="2"/>
      <circle cx="16" cy="54" r="2.6" fill="#6aa7e8"/><circle cx="84" cy="54" r="2.6" fill="#6aa7e8"/>
      <circle cx="30" cy="35" r="2.6" fill="#6aa7e8"/><circle cx="70" cy="35" r="2.6" fill="#6aa7e8"/>
      <circle cx="30" cy="73" r="2.6" fill="#6aa7e8"/><circle cx="70" cy="73" r="2.6" fill="#6aa7e8"/>
      <circle cx="50" cy="29" r="2.6" fill="#6aa7e8"/><circle cx="50" cy="79" r="2.6" fill="#6aa7e8"/>`,

    glassbowl: `
      <path d="M12 40 Q16 86 50 86 Q84 86 88 40 Z" fill="#d4f0ff" fill-opacity=".85" ${S}/>
      <ellipse cx="50" cy="40" rx="38" ry="10" fill="#effaff" fill-opacity=".9" ${S}/>
      <path d="M24 52 Q28 72 40 78" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none"/>
      <path d="M62 60 L66 64 M70 54 L73 57" ${SN} stroke="#8cc8e8" stroke-width="2"/>`,

    pot: `
      <rect x="20" y="42" width="60" height="40" rx="8" fill="#ff9f70" ${S}/>
      <path d="M20 52 L8 50 M80 52 L92 50" ${S} stroke-width="5"/>
      <ellipse cx="50" cy="42" rx="34" ry="8" fill="#ffc3a3" ${S}/>
      <rect x="44" y="24" width="12" height="10" rx="4" fill="#5b4636"/>
      <path d="M34 38 Q50 30 66 38" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".7"/>
      <path d="M28 60 L72 60" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".6"/>`,

    ladle: `
      <path d="M78 10 Q72 30 52 56" fill="none" stroke="${O}" stroke-width="10" stroke-linecap="round"/>
      <path d="M78 10 Q72 30 52 56" fill="none" stroke="#c4cfd9" stroke-width="5" stroke-linecap="round"/>
      <circle cx="78" cy="10" r="5" fill="#ff8fa3" ${S} stroke-width="2"/>
      <path d="M22 62 Q22 88 42 88 Q62 88 62 62 Z" fill="#c4cfd9" ${S}/>
      <ellipse cx="42" cy="62" rx="20" ry="6" fill="#e9eff4" ${S} stroke-width="2.5"/>`,

    flour: `
      <path d="M24 30 L76 30 L80 88 L20 88 Z" fill="#f4e7cc" ${S}/>
      <path d="M24 30 Q30 16 38 26 Q46 14 54 26 Q62 14 70 26 Q74 22 76 30 Z" fill="#efdcb4" ${S}/>
      <rect x="30" y="46" width="40" height="26" rx="4" fill="#fff" ${S} stroke-width="2"/>
      <text x="50" y="63.5" font-size="11" font-weight="700" text-anchor="middle" fill="#c58b3c" font-family="sans-serif">밀가루</text>
      <path d="M50 76 L50 86 M50 78 l-5 -3 M50 78 l5 -3 M50 82 l-5 -3 M50 82 l5 -3" stroke="#d1a254" stroke-width="2" stroke-linecap="round"/>
      <circle cx="84" cy="24" r="6" fill="#fff" opacity=".95"/><circle cx="90" cy="34" r="4" fill="#fff" opacity=".95"/>`,

    sponge: `
      <rect x="16" y="40" width="68" height="34" rx="9" fill="#ffe36b" ${S}/>
      <rect x="16" y="28" width="68" height="16" rx="7" fill="#7cd18a" ${S}/>
      <circle cx="30" cy="58" r="3" fill="#f2c94c"/><circle cx="46" cy="64" r="2.5" fill="#f2c94c"/><circle cx="60" cy="54" r="3.4" fill="#f2c94c"/><circle cx="72" cy="64" r="2.4" fill="#f2c94c"/>
      <circle cx="76" cy="20" r="5" fill="#e8f7ff" ${S} stroke-width="1.5"/><circle cx="86" cy="12" r="3" fill="#e8f7ff" ${S} stroke-width="1.5"/>`,

    spoon: `
      <path d="M48 46 L76 90" stroke="${O}" stroke-width="10" stroke-linecap="round"/>
      <path d="M48 46 L76 90" stroke="#d6dde4" stroke-width="5" stroke-linecap="round"/>
      <ellipse cx="38" cy="28" rx="14" ry="20" transform="rotate(-32 38 28)" fill="#d6dde4" ${S}/>
      <ellipse cx="35" cy="25" rx="5" ry="9" transform="rotate(-32 35 25)" fill="#fff" opacity=".8"/>`,

    mitt: `
      <path d="M28 82 L26 40 Q26 16 50 16 Q72 16 72 40 L72 54 Q86 44 90 56 Q92 64 76 72 L72 82 Z" fill="#ff9b9b" ${S}/>
      <rect x="24" y="76" width="52" height="14" rx="5" fill="#fff3d6" ${S}/>
      <circle cx="40" cy="34" r="3.5" fill="#fff"/><circle cx="56" cy="30" r="3.5" fill="#fff"/><circle cx="46" cy="50" r="3.5" fill="#fff"/><circle cx="62" cy="48" r="3.5" fill="#fff"/><circle cx="38" cy="64" r="3.5" fill="#fff"/><circle cx="56" cy="66" r="3.5" fill="#fff"/>`,

    /* ---------------- CHAPTER 3 : 아들 방 (작은 친구들) ---------------- */
    mouse: `
      <path d="M78 64 Q96 66 92 48 Q90 38 96 32" ${SN} stroke="#e39aa8" stroke-width="3"/>
      <ellipse cx="54" cy="62" rx="28" ry="18" fill="#a9a4b3" ${S}/>
      <circle cx="40" cy="38" r="11" fill="#a9a4b3" ${S}/><circle cx="40" cy="38" r="6" fill="#ffb7c5"/>
      <path d="M50 54 Q36 46 22 58 Q30 70 46 68 Z" fill="#b8b3c2" ${S}/>
      ${eye(34, 57, 3.2)}
      <circle cx="21" cy="59" r="3.2" fill="#ff8fa3"/>
      <path d="M24 62 L12 64 M24 60 L12 58" stroke="${O}" stroke-width="1.4" stroke-linecap="round"/>
      <ellipse cx="46" cy="80" rx="6" ry="3" fill="#ffb7c5"/><ellipse cx="66" cy="80" rx="6" ry="3" fill="#ffb7c5"/>`,

    spider: `
      <path d="M50 4 L50 34" stroke="#bbb" stroke-width="1.5"/>
      <g ${SN} stroke-width="3.2">
        <path d="M36 50 Q20 36 12 44"/><path d="M36 56 Q18 52 10 60"/><path d="M38 62 Q22 68 16 80"/><path d="M42 66 Q32 80 30 90"/>
        <path d="M64 50 Q80 36 88 44"/><path d="M64 56 Q82 52 90 60"/><path d="M62 62 Q78 68 84 80"/><path d="M58 66 Q68 80 70 90"/>
      </g>
      <circle cx="50" cy="60" r="16" fill="#7a68a0" ${S}/>
      <circle cx="50" cy="40" r="11" fill="#8e7bb8" ${S}/>
      ${eye(45, 39, 3.2)}${eye(55, 39, 3.2)}
      <path d="M47 46 Q50 48 53 46" ${SN} stroke-width="1.8"/>
      <circle cx="50" cy="62" r="4" fill="#c3b4e6"/>`,

    cockroach: `
      <path d="M40 22 Q30 6 18 8 M52 22 Q60 6 72 6" ${SN} stroke-width="2"/>
      <g ${SN} stroke-width="3"><path d="M30 46 L14 40"/><path d="M28 60 L12 62"/><path d="M32 74 L18 84"/><path d="M66 46 L82 40"/><path d="M68 60 L86 62"/><path d="M64 74 L78 84"/></g>
      <ellipse cx="48" cy="60" rx="20" ry="28" fill="#b07a4f" ${S}/>
      <path d="M48 40 L48 86" stroke="${O}" stroke-width="2"/>
      <ellipse cx="46" cy="30" rx="13" ry="10" fill="#8f5d3a" ${S}/>
      ${eye(41, 29, 2.8)}${eye(51, 29, 2.8)}
      <path d="M38 52 Q42 64 40 76" stroke="#d9a77e" stroke-width="3" stroke-linecap="round" fill="none"/>`,

    butterfly: `
      <g class="wing">
        <path d="M48 46 Q20 10 10 30 Q4 48 46 52 Z" fill="#ffb3d1" ${S}/>
        <path d="M48 54 Q14 58 20 80 Q30 92 48 60 Z" fill="#ffd6a5" ${S}/>
        <path d="M52 46 Q80 10 90 30 Q96 48 54 52 Z" fill="#a8d8ff" ${S}/>
        <path d="M52 54 Q86 58 80 80 Q70 92 52 60 Z" fill="#c9b3ff" ${S}/>
        <circle cx="26" cy="34" r="5" fill="#fff" opacity=".9"/><circle cx="74" cy="34" r="5" fill="#fff" opacity=".9"/>
        <circle cx="30" cy="74" r="3.5" fill="#fff" opacity=".9"/><circle cx="70" cy="74" r="3.5" fill="#fff" opacity=".9"/>
      </g>
      <ellipse cx="50" cy="54" rx="5" ry="20" fill="#6e5a4a" ${S} stroke-width="2"/>
      <path d="M48 36 Q42 22 36 20 M52 36 Q58 22 64 20" ${SN} stroke-width="2"/>`,

    ant: `
      <path d="M26 40 Q16 24 8 26 M30 38 Q28 22 20 16" ${SN} stroke-width="2"/>
      <g ${SN} stroke-width="2.6"><path d="M50 52 L40 72"/><path d="M54 52 L56 76"/><path d="M58 50 L70 70"/><path d="M50 48 L42 32"/><path d="M58 48 L66 30"/></g>
      <circle cx="28" cy="48" r="11" fill="#8a3b2b" ${S}/>
      <ellipse cx="52" cy="50" rx="10" ry="8" fill="#9b4532" ${S}/>
      <ellipse cx="76" cy="52" rx="15" ry="12" fill="#8a3b2b" ${S}/>
      ${eye(24, 46, 3)}
      <circle cx="72" cy="47" r="3" fill="#c46a54"/>`,

    cricket: `
      <path d="M26 42 Q20 14 8 8 M30 40 Q34 14 26 4" ${SN} stroke-width="2"/>
      <path d="M58 56 L80 30 L92 70" fill="none" stroke="${O}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>
      <path d="M58 56 L80 30 L92 70" fill="none" stroke="#6fb35d" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>
      <path d="M38 62 L32 80 M48 64 L48 82" ${SN} stroke-width="2.6"/>
      <ellipse cx="54" cy="56" rx="28" ry="13" fill="#8acb72" ${S}/>
      <path d="M40 50 Q60 42 80 54" stroke="#6fb35d" stroke-width="3" fill="none"/>
      <circle cx="30" cy="50" r="11" fill="#9bd682" ${S}/>
      ${eye(27, 48, 3)}`,

    lizard: `
      <path d="M62 60 Q84 66 90 82 Q92 92 80 88" fill="none" stroke="${O}" stroke-width="10" stroke-linecap="round"/>
      <path d="M62 60 Q84 66 90 82 Q92 92 80 88" fill="none" stroke="#86cf6a" stroke-width="5" stroke-linecap="round"/>
      <g ${SN} stroke-width="3.5"><path d="M36 52 L24 42"/><path d="M36 64 L24 74"/><path d="M60 52 L70 42"/><path d="M60 66 L70 78"/></g>
      <ellipse cx="48" cy="58" rx="20" ry="12" fill="#97da78" ${S}/>
      <ellipse cx="22" cy="54" rx="13" ry="10" fill="#a6e386" ${S}/>
      ${eye(18, 50, 3.2)}
      <circle cx="46" cy="54" r="3" fill="#ffd36b"/><circle cx="56" cy="60" r="2.5" fill="#ffd36b"/><circle cx="38" cy="62" r="2.2" fill="#ffd36b"/>
      <path d="M12 58 Q16 60 20 58" ${SN} stroke-width="1.6"/>`,

    centipede: `
      <g ${SN} stroke-width="2.2">
        <path d="M30 70 l-4 10 M30 70 l6 9"/><path d="M42 62 l-6 9 M42 62 l6 9"/><path d="M54 56 l-6 -9 M54 56 l4 10"/><path d="M66 54 l-4 -10 M66 54 l4 10"/><path d="M78 58 l-2 -10 M78 58 l6 8"/>
      </g>
      <circle cx="84" cy="64" r="7" fill="#f08c5a" ${S} stroke-width="2.4"/>
      <circle cx="74" cy="56" r="8" fill="#e8744c" ${S} stroke-width="2.4"/>
      <circle cx="62" cy="54" r="8.5" fill="#f08c5a" ${S} stroke-width="2.4"/>
      <circle cx="50" cy="58" r="9" fill="#e8744c" ${S} stroke-width="2.4"/>
      <circle cx="38" cy="66" r="9" fill="#f08c5a" ${S} stroke-width="2.4"/>
      <circle cx="22" cy="72" r="11" fill="#ff9d6b" ${S}/>
      <path d="M16 63 Q10 50 4 50 M24 62 Q26 48 20 42" ${SN} stroke-width="2"/>
      ${eye(19, 71, 2.8)}`,

    fly: `
      <g class="wing">
        <ellipse cx="36" cy="34" rx="18" ry="11" transform="rotate(-30 36 34)" fill="#dff3ff" fill-opacity=".9" ${S} stroke-width="2.4"/>
        <ellipse cx="64" cy="34" rx="18" ry="11" transform="rotate(30 64 34)" fill="#dff3ff" fill-opacity=".9" ${S} stroke-width="2.4"/>
      </g>
      <g ${SN} stroke-width="2.4"><path d="M40 60 L28 72"/><path d="M44 64 L40 80"/><path d="M60 60 L72 72"/><path d="M56 64 L60 80"/></g>
      <ellipse cx="50" cy="58" rx="15" ry="18" fill="#5d6470" ${S}/>
      <path d="M38 58 L62 58 M40 66 L60 66" stroke="#8a93a2" stroke-width="2.5"/>
      <circle cx="50" cy="36" r="11" fill="#6c7380" ${S}/>
      <circle cx="43" cy="35" r="5.5" fill="#e0555a" ${S} stroke-width="1.8"/><circle cx="57" cy="35" r="5.5" fill="#e0555a" ${S} stroke-width="1.8"/>
      <circle cx="44.5" cy="33.5" r="1.8" fill="#fff"/><circle cx="58.5" cy="33.5" r="1.8" fill="#fff"/>`,

    toymouse: `
      <path d="M76 52 L86 52 M86 44 Q94 44 94 52 Q94 60 86 60 Z" fill="#ffd166" ${S} stroke-width="2.4"/>
      <path d="M14 62 Q22 30 54 34 Q78 38 78 62 Z" fill="#8fd3e0" ${S}/>
      <circle cx="30" cy="38" r="9" fill="#8fd3e0" ${S}/><circle cx="30" cy="38" r="4.5" fill="#ffb7c5"/>
      <circle cx="24" cy="54" r="3.2" fill="#3a2a22"/>
      <circle cx="12" cy="61" r="3.5" fill="#ff8fa3" ${S} stroke-width="1.5"/>
      <rect x="10" y="62" width="70" height="8" rx="3" fill="#6fb7c6" ${S} stroke-width="2.4"/>
      <circle cx="28" cy="74" r="6" fill="#fff" ${S} stroke-width="2.4"/><circle cx="62" cy="74" r="6" fill="#fff" ${S} stroke-width="2.4"/>
      <path d="M40 44 Q50 40 60 46" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".8"/>`,

    /* ---------------- 방해용 소품 (찾는 대상 아님) ---------------- */
    d_book: `
      <rect x="20" y="24" width="60" height="52" rx="4" fill="#8ec5ff" ${S}/>
      <rect x="20" y="24" width="12" height="52" fill="#6aa7e8" ${S} stroke-width="2.5"/>
      <rect x="40" y="36" width="30" height="8" rx="2" fill="#fff"/>`,
    d_ball: `
      <circle cx="50" cy="50" r="30" fill="#ff9aa2" ${S}/>
      <path d="M22 44 Q50 60 78 44" stroke="#fff" stroke-width="6" fill="none"/>
      <path d="M50 20 Q40 50 50 80" stroke="#ffd166" stroke-width="6" fill="none"/>`,
    d_block: `
      <rect x="24" y="30" width="44" height="44" rx="4" fill="#ffd166" ${S}/>
      <path d="M24 30 L36 18 L80 18 L68 30 Z" fill="#ffe29a" ${S}/>
      <path d="M68 30 L80 18 L80 62 L68 74 Z" fill="#f2b84b" ${S}/>
      <text x="46" y="62" font-size="24" font-weight="800" text-anchor="middle" fill="#ff7b7b" font-family="sans-serif">A</text>`,
    d_sock: `
      <path d="M36 14 L60 14 L60 56 Q60 66 70 70 L82 74 Q90 80 84 88 L56 88 Q36 86 36 66 Z" fill="#b8e0a8" ${S}/>
      <rect x="36" y="14" width="24" height="10" fill="#ff9aa2" ${S} stroke-width="2.5"/>
      <path d="M36 40 L60 40 M36 52 L60 52" stroke="#7fbf72" stroke-width="4"/>`,
    d_crayon: `
      <g transform="rotate(-35 50 50)">
        <rect x="22" y="40" width="50" height="20" rx="3" fill="#a78bfa" ${S}/>
        <path d="M72 40 L88 50 L72 60 Z" fill="#c4b5fd" ${S}/>
        <path d="M34 40 L34 60 M60 40 L60 60" stroke="#fff" stroke-width="3"/>
      </g>`,
    d_leaf: `
      <path d="M20 80 Q20 24 80 20 Q78 78 20 80 Z" fill="#9fdc8a" ${S}/>
      <path d="M22 78 Q46 50 74 24" ${SN} stroke-width="2.4"/>`,
    d_button: `
      <circle cx="50" cy="50" r="24" fill="#ffb86b" ${S}/>
      <circle cx="43" cy="44" r="3.5" fill="${O}"/><circle cx="57" cy="44" r="3.5" fill="${O}"/><circle cx="43" cy="57" r="3.5" fill="${O}"/><circle cx="57" cy="57" r="3.5" fill="${O}"/>`,
    d_star: `
      <path d="M50 14 L60 38 L86 40 L66 57 L72 84 L50 70 L28 84 L34 57 L14 40 L40 38 Z" fill="#ffe066" ${S}/>`,
    d_yarn: `
      <circle cx="48" cy="52" r="28" fill="#f7a8c8" ${S}/>
      <path d="M26 40 Q48 56 70 36 M24 58 Q48 74 72 54 M36 26 Q30 52 44 78 M58 26 Q70 52 60 78" ${SN} stroke="#d97aa3" stroke-width="2.2"/>
      <path d="M74 66 Q90 74 86 90" ${SN} stroke="#d97aa3"/>`,
    d_apple: `
      <path d="M50 30 Q30 18 20 38 Q12 64 34 82 Q44 88 50 82 Q56 88 66 82 Q88 64 80 38 Q70 18 50 30 Z" fill="#ff8a80" ${S}/>
      <path d="M50 30 Q50 20 56 12" ${SN}/><path d="M54 22 Q66 12 74 20 Q64 28 54 22 Z" fill="#8fd17a" ${S} stroke-width="2"/>`,
    d_carrot: `
      <g transform="rotate(30 50 50)">
        <path d="M38 30 L62 30 L50 92 Z" fill="#ffa94d" ${S}/>
        <path d="M44 30 Q38 12 46 8 M50 30 Q50 10 56 6 M56 30 Q64 14 68 16" ${SN} stroke="#5fa84f" stroke-width="4"/>
        <path d="M42 46 L50 46 M46 60 L54 60" stroke="#e8822a" stroke-width="2.5"/>
      </g>`,
    d_jar: `
      <rect x="28" y="30" width="44" height="56" rx="10" fill="#fff1c9" ${S}/>
      <rect x="30" y="18" width="40" height="14" rx="4" fill="#ff9aa2" ${S}/>
      <rect x="34" y="50" width="32" height="18" rx="3" fill="#ffd166"/>`,
    d_robot: `
      <rect x="28" y="38" width="44" height="40" rx="6" fill="#b5c7d6" ${S}/>
      <rect x="34" y="16" width="32" height="24" rx="5" fill="#cfdde8" ${S}/>
      <circle cx="44" cy="28" r="3.5" fill="#3a2a22"/><circle cx="56" cy="28" r="3.5" fill="#3a2a22"/>
      <path d="M50 16 L50 8" ${SN}/><circle cx="50" cy="7" r="3" fill="#ff7b7b"/>
      <rect x="38" y="50" width="24" height="10" rx="2" fill="#ffd166"/>`,
  };

  // 이미지로 교체된 물건 (예: CG.Art.setImage('tuna', 'assets/items/tuna.png'))
  const IMAGES = {};

  CG.Art = {
    has(key) { return !!(ART[key] || IMAGES[key]); },
    setImage(key, src) { IMAGES[key] = src; },
    /** 100x100 상자 기준 SVG 조각 (장면 안에 넣을 때 사용) */
    inner(key) {
      if (IMAGES[key]) return `<image href="${IMAGES[key]}" x="0" y="0" width="100" height="100"/>`;
      return ART[key] || `<circle cx="50" cy="50" r="30" fill="#ccc"/>`;
    },
    /** UI용 완성된 <svg> 아이콘 */
    icon(key, cls = '') {
      return `<svg class="${cls}" viewBox="-6 -6 112 112" aria-hidden="true">${this.inner(key)}</svg>`;
    },
  };
})();
