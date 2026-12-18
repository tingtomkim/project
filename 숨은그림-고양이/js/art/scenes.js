/*
 * 챕터 배경 (SVG, 900 x 1200 세로형)
 * - back  : 물건보다 뒤에 그려지는 배경
 * - front : 물건보다 앞에 그려지는 전경 (물건을 살짝 가려 숨기는 역할)
 * - spots : 물건을 숨길 수 있는 자리 목록 {x, y, s(크기), r(회전)}
 *           매 판마다 물건이 무작위 자리에 배치됩니다.
 * - fixed : 특정 물건 전용 자리 (예: 금붕어는 어항 안에만)
 */
window.CG = window.CG || {};

(function () {
  const O = '#5b4636';
  const S = `stroke="${O}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;
  const S2 = `stroke="${O}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"`;

  const books = (x, y, list) => {
    // list: [width, height, color]
    let cx = x, out = '';
    for (const [w, h, c, lean] of list) {
      if (lean) out += `<rect x="${cx}" y="${y - h}" width="${w}" height="${h}" rx="3" fill="${c}" ${S2} transform="rotate(${lean} ${cx} ${y})"/>`;
      else out += `<rect x="${cx}" y="${y - h}" width="${w}" height="${h}" rx="3" fill="${c}" ${S2}/><rect x="${cx + 3}" y="${y - h + 10}" width="${w - 6}" height="5" fill="#fff" opacity=".6"/>`;
      cx += w + 2;
    }
    return out;
  };

  /* ================= CHAPTER 1 : 거실 ================= */
  const livingBack = `
  <defs>
    <pattern id="lvWall" width="60" height="60" patternUnits="userSpaceOnUse">
      <rect width="60" height="60" fill="#fde8d7"/>
      <circle cx="15" cy="15" r="4" fill="#f9d3bd"/><circle cx="45" cy="45" r="4" fill="#f9d3bd"/>
    </pattern>
    <pattern id="lvRug" width="40" height="40" patternUnits="userSpaceOnUse">
      <rect width="40" height="40" fill="#f8cfdc"/><circle cx="20" cy="20" r="5" fill="#fbe2ea"/>
    </pattern>
  </defs>
  <rect width="900" height="790" fill="url(#lvWall)"/>
  <rect y="780" width="900" height="420" fill="#ecc69f"/>
  ${[0, 1, 2, 3, 4, 5, 6].map(i => `<path d="M0 ${840 + i * 60} H900" stroke="#d9ab7f" stroke-width="3"/>`).join('')}
  ${[0, 1, 2, 3, 4, 5, 6].map(i => `<path d="M${(i % 2 ? 120 : 280) + i * 70} ${780 + i * 60} v60" stroke="#d9ab7f" stroke-width="3"/>`).join('')}
  <rect y="772" width="900" height="18" fill="#fff4e8" ${S}/>

  <!-- 액자 -->
  <rect x="40" y="105" width="140" height="115" rx="8" fill="#f7d08a" ${S}/>
  <rect x="55" y="120" width="110" height="85" rx="4" fill="#cfeaf7" ${S2}/>
  <path d="M55 190 Q90 150 120 180 Q140 160 165 185 V205 H55 Z" fill="#a8dba0"/>
  <circle cx="140" cy="140" r="10" fill="#ffe17a"/>

  <!-- 고양이 문이 달린 현관문 -->
  <rect x="25" y="250" width="170" height="530" rx="10" fill="#f3b985" ${S}/>
  <rect x="50" y="280" width="120" height="150" rx="8" fill="#f7c99e" ${S2}/>
  <rect x="50" y="450" width="120" height="150" rx="8" fill="#f7c99e" ${S2}/>
  <circle cx="172" cy="520" r="9" fill="#ffd36b" ${S2}/>
  <rect x="58" y="650" width="104" height="104" rx="18" fill="#d98d52" ${S}/>
  <rect x="68" y="662" width="84" height="84" rx="12" fill="#e7a873" ${S2} transform="translate(110 704) skewX(-6) translate(-110 -704)"/>
  <circle cx="104" cy="702" r="9" fill="#fff4e8"/><circle cx="92" cy="688" r="4.5" fill="#fff4e8"/><circle cx="104" cy="684" r="4.5" fill="#fff4e8"/><circle cx="116" cy="688" r="4.5" fill="#fff4e8"/>

  <!-- 책장 -->
  <rect x="215" y="110" width="215" height="660" rx="8" fill="#c98b5a" ${S}/>
  <rect x="232" y="128" width="181" height="630" fill="#a8704a"/>
  ${[250, 390, 530, 660].map(y => `<rect x="226" y="${y}" width="193" height="14" fill="#d9a06b" ${S2}/>`).join('')}
  ${books(236, 250, [[22, 92, '#ff9aa2'], [18, 80, '#ffd166'], [24, 98, '#8ec5ff'], [20, 86, '#b8e0a8'], [0, 0, '#fff']].slice(0, 4))}
  ${books(352, 250, [[20, 90, '#c7a6f2'], [22, 76, '#ff9aa2', -14]])}
  ${books(236, 390, [[20, 84, '#8ec5ff'], [24, 96, '#ffd166']])}
  ${books(320, 390, [[18, 88, '#ff9aa2'], [22, 80, '#b8e0a8'], [20, 92, '#c7a6f2'], [16, 70, '#8ec5ff']])}
  ${books(300, 530, [[22, 96, '#b8e0a8'], [18, 82, '#ff9aa2'], [24, 90, '#ffd166'], [20, 86, '#8ec5ff', 12]])}
  ${books(236, 660, [[20, 86, '#c7a6f2'], [22, 92, '#ffd166'], [18, 78, '#ff9aa2']])}
  <rect x="236" y="700" width="70" height="52" rx="6" fill="#ffe29a" ${S2}/>
  <path d="M250 716 h42 M250 732 h30" stroke="#d9a06b" stroke-width="4" stroke-linecap="round"/>

  <!-- 벽걸이 TV -->
  <rect x="452" y="170" width="160" height="115" rx="10" fill="#4e4a5c" ${S}/>
  <rect x="464" y="182" width="136" height="91" rx="5" fill="#9ad7f0"/>
  <path d="M480 240 Q500 222 520 240 Q500 256 480 240 Z M520 240 l10 -8 v16 Z" fill="#ffa53d"/>
  <path d="M540 220 q8 -8 16 0 M556 254 q8 -8 16 0" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>
  <rect x="520" y="285" width="24" height="18" fill="#4e4a5c"/>

  <!-- 어항과 받침대 -->
  <rect x="463" y="622" width="134" height="150" rx="6" fill="#dca16c" ${S}/>
  <rect x="478" y="650" width="104" height="40" rx="6" fill="#e9b884" ${S2}/>
  <circle cx="530" cy="670" r="6" fill="#fff4e8" ${S2}/>
  <rect x="452" y="460" width="156" height="164" rx="12" fill="#c5ecf8" ${S}/>
  <rect x="460" y="490" width="140" height="126" rx="6" fill="#9fdcf2"/>
  <path d="M460 596 Q490 582 520 596 T600 596 V616 H460 Z" fill="#f4d58d"/>
  <circle cx="480" cy="604" r="5" fill="#ff9aa2"/><circle cx="560" cy="606" r="6" fill="#b8e0a8"/><circle cx="586" cy="602" r="4" fill="#fff"/>
  <path d="M486 600 Q478 560 492 530 M500 600 Q508 566 496 540" stroke="#6fbf73" stroke-width="7" fill="none" stroke-linecap="round"/>
  <path d="M578 600 Q586 570 574 548" stroke="#6fbf73" stroke-width="7" fill="none" stroke-linecap="round"/>
  <g><path d="M560 515 q14 -10 26 0 q-12 10 -26 0 Z m26 0 l8 -6 v12 Z" fill="#7ab8ff" ${S2}/></g>
  <g><path d="M500 560 q12 -9 22 0 q-10 9 -22 0 Z m22 0 l7 -5 v10 Z" fill="#b39cf0" ${S2}/></g>
  <g><path d="M548 580 q10 -8 20 0 q-10 8 -20 0 Z m20 0 l6 -5 v10 Z" fill="#7fd6a0" ${S2}/></g>
  <circle cx="530" cy="520" r="4" fill="#fff" opacity=".8"/><circle cx="536" cy="506" r="3" fill="#fff" opacity=".8"/>
  <rect x="452" y="460" width="156" height="164" rx="12" fill="none" ${S}/>

  <!-- 창문 -->
  <rect x="630" y="70" width="250" height="16" rx="8" fill="#c98b5a" ${S2}/>
  <rect x="650" y="95" width="210" height="330" rx="8" fill="#fff" ${S}/>
  <rect x="664" y="110" width="182" height="300" fill="#cdeaf8"/>
  <ellipse cx="720" cy="170" rx="34" ry="16" fill="#fff"/><ellipse cx="800" cy="230" rx="30" ry="13" fill="#fff"/>
  <path d="M755 110 V410 M664 260 H846" stroke="#fff" stroke-width="10"/>
  <rect x="640" y="420" width="230" height="18" rx="6" fill="#fff4e8" ${S2}/>

  <!-- 화분 -->
  <path d="M712 650 L838 650 L826 772 L724 772 Z" fill="#f29e7f" ${S}/>
  <rect x="704" y="636" width="142" height="22" rx="6" fill="#f7b79c" ${S2}/>
  <path d="M775 640 Q770 560 790 480 M760 640 Q720 580 700 520 M790 640 Q840 590 860 530" stroke="#5fa84f" stroke-width="6" fill="none" stroke-linecap="round"/>

  <!-- 러그 -->
  <ellipse cx="420" cy="1090" rx="380" ry="96" fill="url(#lvRug)" ${S}/>
  <ellipse cx="420" cy="1090" rx="340" ry="76" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="14 10"/>

  <!-- 소파 -->
  <rect x="455" y="726" width="420" height="140" rx="40" fill="#9fd4c7" ${S}/>
  <rect x="440" y="836" width="450" height="90" rx="24" fill="#b6e3d8" ${S}/>
  <rect x="425" y="790" width="56" height="150" rx="26" fill="#8ccab9" ${S}/>
  <rect x="844" y="790" width="56" height="150" rx="26" fill="#8ccab9" ${S}/>
  <rect x="470" y="930" width="22" height="34" rx="6" fill="#a8704a" ${S2}/>
  <rect x="830" y="930" width="22" height="34" rx="6" fill="#a8704a" ${S2}/>
  <path d="M665 846 V916" stroke="#8ccab9" stroke-width="4"/>
  <rect x="492" y="760" width="110" height="88" rx="26" fill="#ffc2d1" ${S} transform="rotate(-8 547 804)"/>
  <rect x="745" y="762" width="100" height="86" rx="26" fill="#ffe29a" ${S} transform="rotate(7 795 805)"/>

  <!-- 커피 테이블 -->
  <rect x="100" y="1000" width="18" height="70" fill="#c98b5a" ${S2}/>
  <rect x="452" y="1000" width="18" height="70" fill="#c98b5a" ${S2}/>
  <rect x="112" y="1010" width="346" height="14" rx="5" fill="#d9a06b" ${S2}/>

  <!-- 장난감 상자 (뒤쪽) -->
  <rect x="18" y="1040" width="170" height="130" rx="10" fill="#f2bd52" ${S}/>`;

  const livingFront = `
  <!-- 테이블 상판 -->
  <rect x="85" y="950" width="400" height="34" rx="12" fill="#e7b07a" ${S}/>
  <rect x="95" y="984" width="380" height="18" rx="6" fill="#d9a06b" ${S2}/>
  <rect x="112" y="1002" width="346" height="16" fill="#000" opacity=".10"/>
  <!-- 장난감 상자 앞판 -->
  <rect x="14" y="1080" width="178" height="105" rx="12" fill="#ffd36b" ${S}/>
  <path d="M60 1120 l8 16 l18 2 l-13 12 l4 18 l-17 -9 l-17 9 l4 -18 l-13 -12 l18 -2 Z" fill="#fff4c2" ${S2}/>
  <circle cx="140" cy="1135" r="16" fill="#ff9aa2" ${S2}/>
  <!-- 화분 잎 -->
  <path d="M790 480 Q740 470 735 520 Q780 530 790 480 Z" fill="#8fd17a" ${S2}/>
  <path d="M700 520 Q660 545 690 590 Q730 560 700 520 Z" fill="#9fdc8a" ${S2}/>
  <path d="M860 530 Q900 560 870 600 Q835 575 860 530 Z" fill="#8fd17a" ${S2}/>
  <path d="M775 580 Q730 600 740 640 Q790 625 775 580 Z" fill="#7cc76a" ${S2}/>
  <path d="M800 560 Q850 560 850 610 Q805 610 800 560 Z" fill="#9fdc8a" ${S2}/>
  <!-- 소파 아래 그림자 -->
  <rect x="470" y="926" width="400" height="44" fill="#000" opacity=".12" rx="10"/>
  <!-- 커튼 -->
  <path d="M630 86 Q610 250 640 420 L690 420 Q660 260 680 86 Z" fill="#ffc2d1" ${S}/>
  <path d="M880 86 Q900 250 870 420 L830 420 Q855 260 835 86 Z" fill="#ffc2d1" ${S}/>`;

  /* ================= CHAPTER 2 : 주방 ================= */
  const kitchenBack = `
  <defs>
    <pattern id="ktTile" width="50" height="50" patternUnits="userSpaceOnUse">
      <rect width="50" height="50" fill="#d5f0e6"/><rect x="2" y="2" width="46" height="46" rx="6" fill="#e6f7f0"/>
    </pattern>
    <pattern id="ktFloor" width="100" height="100" patternUnits="userSpaceOnUse">
      <rect width="100" height="100" fill="#fff4e3"/><rect width="50" height="50" fill="#ffd9d0"/><rect x="50" y="50" width="50" height="50" fill="#ffd9d0"/>
    </pattern>
  </defs>
  <rect width="900" height="810" fill="#fff6dd"/>
  <rect x="0" y="380" width="640" height="190" fill="url(#ktTile)"/>
  <rect y="800" width="900" height="400" fill="url(#ktFloor)"/>
  <rect y="796" width="900" height="12" fill="#e9c9a5" ${S2}/>

  <!-- 찬장 (윗장) -->
  <rect x="25" y="55" width="560" height="250" rx="12" fill="#bfe3d4" ${S}/>
  <rect x="45" y="75" width="150" height="210" rx="10" fill="#cfeee1" ${S2}/>
  <rect x="215" y="75" width="180" height="210" rx="10" fill="#f8ecd6" ${S2}/>
  <rect x="215" y="188" width="180" height="12" fill="#d9b48a" ${S2}/>
  <rect x="415" y="75" width="150" height="210" rx="10" fill="#cfeee1" ${S2}/>
  <circle cx="178" cy="180" r="8" fill="#ffd36b" ${S2}/><circle cx="432" cy="180" r="8" fill="#ffd36b" ${S2}/>
  <rect x="226" y="140" width="32" height="48" rx="8" fill="#ffd166" ${S2}/>
  <rect x="352" y="148" width="30" height="40" rx="8" fill="#ff9aa2" ${S2}/>
  <rect x="226" y="240" width="40" height="45" rx="6" fill="#fff1c9" ${S2}/><rect x="226" y="232" width="40" height="12" rx="4" fill="#b8e0a8" ${S2}/>
  <rect x="345" y="236" width="38" height="49" rx="6" fill="#fff1c9" ${S2}/><rect x="345" y="228" width="38" height="12" rx="4" fill="#ff9aa2" ${S2}/>

  <!-- 조리도구 걸이 -->
  <path d="M60 330 H560" stroke="#a0a8b0" stroke-width="8" stroke-linecap="round"/>
  ${[110, 250, 330, 480, 540].map(x => `<path d="M${x} 330 v14" stroke="#7d858d" stroke-width="4"/>`).join('')}
  <g transform="translate(250 344)"><path d="M0 0 V60" stroke="${O}" stroke-width="7" stroke-linecap="round"/><rect x="-14" y="56" width="28" height="34" rx="6" fill="#ffb86b" ${S2}/></g>
  <g transform="translate(480 344)"><path d="M0 0 V54" stroke="${O}" stroke-width="7" stroke-linecap="round"/><path d="M-12 54 Q0 96 12 54 Z" fill="#cfd8df" ${S2}/><path d="M-6 58 Q0 86 6 58" stroke="#8a939c" stroke-width="2" fill="none"/></g>

  <!-- 냉장고 -->
  <rect x="640" y="110" width="235" height="690" rx="24" fill="#e9f5fc" ${S}/>
  <path d="M640 360 H875" stroke="${O}" stroke-width="4"/>
  <rect x="655" y="190" width="14" height="110" rx="7" fill="#bcd3e0" ${S2}/>
  <rect x="655" y="400" width="14" height="150" rx="7" fill="#bcd3e0" ${S2}/>
  <circle cx="760" cy="200" r="14" fill="#ff9aa2" ${S2}/><rect x="805" y="240" width="40" height="30" rx="6" fill="#ffe29a" ${S2} transform="rotate(8 825 255)"/>
  <rect x="720" y="430" width="90" height="70" rx="4" fill="#fff" ${S2} transform="rotate(-4 765 465)"/>
  <path d="M735 450 h50 M735 468 h40 M735 486 h30" stroke="#ffb3c7" stroke-width="4" stroke-linecap="round"/>

  <!-- 조리대 + 하부 수납장 -->
  <rect x="15" y="590" width="615" height="210" rx="8" fill="#bfe3d4" ${S}/>
  <rect x="35" y="612" width="170" height="170" rx="8" fill="#6f5b4d" ${S2}/>
  <rect x="35" y="692" width="170" height="10" fill="#a8846a"/>
  <rect x="225" y="612" width="190" height="170" rx="8" fill="#cfeee1" ${S2}/>
  <rect x="435" y="612" width="175" height="170" rx="8" fill="#cfeee1" ${S2}/>
  <circle cx="400" cy="700" r="8" fill="#ffd36b" ${S2}/><circle cx="450" cy="700" r="8" fill="#ffd36b" ${S2}/>
  <!-- 열린 수납장 문 -->
  <path d="M205 612 L250 600 L250 794 L205 782 Z" fill="#e2f5ec" ${S2}/>
  <!-- 가스레인지 -->
  <rect x="40" y="540" width="200" height="30" rx="6" fill="#5c5a66" ${S2}/>
  <ellipse cx="90" cy="552" rx="30" ry="8" fill="#333" /><ellipse cx="190" cy="552" rx="30" ry="8" fill="#333"/>
  <!-- 식기 건조대 -->
  <rect x="262" y="476" width="96" height="94" rx="6" fill="none" stroke="#9aa5ae" stroke-width="5"/>
  <path d="M276 476 v94 M292 476 v94 M308 476 v94 M324 476 v94 M340 476 v94" stroke="#b9c2c9" stroke-width="3"/>
  <ellipse cx="300" cy="510" rx="10" ry="34" fill="#b8e0a8" ${S2}/><ellipse cx="324" cy="514" rx="10" ry="32" fill="#ffe29a" ${S2}/>
  <!-- 싱크대 수전 -->
  <path d="M470 566 V480 Q470 455 495 455 Q520 455 520 480 V492" fill="none" stroke="#9aa5ae" stroke-width="12" stroke-linecap="round"/>
  <rect x="455" y="556" width="34" height="14" rx="4" fill="#9aa5ae"/>

  <!-- 식탁 -->
  <rect x="140" y="935" width="20" height="230" fill="#c98b5a" ${S2}/>
  <rect x="580" y="935" width="20" height="230" fill="#c98b5a" ${S2}/>
  <!-- 식탁 의자 -->
  <rect x="640" y="880" width="100" height="18" rx="6" fill="#ffb3c7" ${S2}/>
  <rect x="648" y="760" width="16" height="140" rx="6" fill="#e3a07f" ${S2}/><rect x="716" y="760" width="16" height="140" rx="6" fill="#e3a07f" ${S2}/>
  <rect x="648" y="770" width="84" height="18" rx="6" fill="#e3a07f" ${S2}/>
  <rect x="650" y="898" width="14" height="150" fill="#e3a07f" ${S2}/><rect x="716" y="898" width="14" height="150" fill="#e3a07f" ${S2}/>`;

  const kitchenFront = `
  <!-- 조리대 상판 + 싱크볼 테두리 -->
  <rect x="5" y="566" width="635" height="28" rx="8" fill="#f6d6b0" ${S}/>
  <rect x="400" y="568" width="150" height="14" rx="6" fill="#c9d3db" ${S2}/>
  <!-- 건조대 앞 철망 -->
  <path d="M262 530 H358 M262 552 H358" stroke="#9aa5ae" stroke-width="4"/>
  <!-- 식탁 상판 -->
  <rect x="110" y="905" width="520" height="34" rx="12" fill="#efc08e" ${S}/>
  <path d="M130 939 Q180 970 230 939 Q280 970 330 939 Q380 970 430 939 Q480 970 530 939 Q580 970 610 939" fill="#fff" ${S2}/>
  <rect x="160" y="975" width="420" height="180" fill="#000" opacity=".07"/>
  <!-- 앞쪽 의자 -->
  <rect x="300" y="1070" width="120" height="20" rx="6" fill="#ffb3c7" ${S2}/>
  <rect x="305" y="1090" width="16" height="110" fill="#e3a07f" ${S2}/><rect x="400" y="1090" width="16" height="110" fill="#e3a07f" ${S2}/>
  <rect x="308" y="960" width="14" height="112" rx="6" fill="#e3a07f" ${S2}/><rect x="398" y="960" width="14" height="112" rx="6" fill="#e3a07f" ${S2}/>
  <rect x="308" y="975" width="104" height="18" rx="6" fill="#e3a07f" ${S2}/>
  <!-- 냉장고 문 아래 그림자 -->
  <rect x="640" y="790" width="235" height="14" fill="#000" opacity=".08"/>`;

  /* ================= CHAPTER 3 : 아들 방 ================= */
  const roomBack = `
  <defs>
    <pattern id="rmWall" width="80" height="80" patternUnits="userSpaceOnUse">
      <rect width="80" height="80" fill="#dcebff"/>
      <path d="M20 14 l3 7 7 1 -5 5 1 7 -6 -3 -6 3 1 -7 -5 -5 7 -1 Z" fill="#c4dcff"/>
      <circle cx="60" cy="56" r="4" fill="#c4dcff"/>
    </pattern>
    <pattern id="rmRug" width="60" height="60" patternUnits="userSpaceOnUse">
      <rect width="60" height="60" fill="#c8e6c0"/><path d="M0 30 H60" stroke="#fff" stroke-width="4" stroke-dasharray="10 8"/>
    </pattern>
  </defs>
  <rect width="900" height="800" fill="url(#rmWall)"/>
  <rect y="790" width="900" height="410" fill="#d9c3a5"/>
  ${[0, 1, 2, 3, 4, 5].map(i => `<path d="M0 ${850 + i * 65} H900" stroke="#c6ab88" stroke-width="3"/>`).join('')}
  <rect y="784" width="900" height="16" fill="#f4ecff" ${S2}/>

  <!-- 창문 + 커튼 -->
  <rect x="70" y="80" width="230" height="330" rx="8" fill="#fff" ${S}/>
  <rect x="84" y="94" width="202" height="302" fill="#bfe4ff"/>
  <circle cx="230" cy="150" r="24" fill="#ffe17a"/>
  <path d="M84 340 Q140 300 190 330 Q240 300 286 330 V396 H84 Z" fill="#a8dba0"/>
  <path d="M185 94 V396 M84 245 H286" stroke="#fff" stroke-width="9"/>
  <rect x="58" y="408" width="254" height="16" rx="6" fill="#fff" ${S2}/>
  <rect x="50" y="62" width="270" height="14" rx="7" fill="#8ab4e8" ${S2}/>

  <!-- 벽 선반 -->
  <rect x="50" y="470" width="300" height="14" rx="5" fill="#f2c48d" ${S2}/>
  ${books(160, 470, [[18, 60, '#ff9aa2'], [20, 70, '#ffd166'], [16, 56, '#8ec5ff', 14]])}

  <!-- 옷장 -->
  <rect x="345" y="110" width="225" height="680" rx="12" fill="#f6d7a7" ${S}/>
  <rect x="360" y="130" width="96" height="640" rx="8" fill="#fbe3bd" ${S2}/>
  <rect x="460" y="130" width="96" height="640" rx="8" fill="#4d4458" ${S2}/>
  <path d="M470 180 H546" stroke="#a89cb5" stroke-width="5"/>
  <path d="M484 182 l-14 40 h44 Z" fill="#8ec5ff" ${S2}/><path d="M520 182 l-12 44 h36 Z" fill="#ffb3c7" ${S2}/>
  <circle cx="444" cy="450" r="8" fill="#ffd36b" ${S2}/>
  <!-- 포스터 -->
  <rect x="610" y="150" width="200" height="250" rx="8" fill="#fff6d8" ${S}/>
  <path d="M650 340 L700 220 L760 340 Z" fill="#9fdc8a" ${S2}/><circle cx="740" cy="210" r="18" fill="#ffd166" ${S2}/>
  <path d="M640 370 h130" stroke="#ff9aa2" stroke-width="6" stroke-linecap="round"/>

  <!-- 책상 -->
  <rect x="40" y="610" width="20" height="180" fill="#b88660" ${S2}/>
  <rect x="200" y="630" width="140" height="160" rx="6" fill="#f2c48d" ${S2}/>
  <rect x="212" y="645" width="116" height="60" rx="5" fill="#f8d6a8" ${S2}/><rect x="212" y="715" width="116" height="60" rx="5" fill="#f8d6a8" ${S2}/>
  <circle cx="270" cy="675" r="6" fill="#fff" ${S2}/><circle cx="270" cy="745" r="6" fill="#fff" ${S2}/>
  <!-- 스탠드 -->
  <path d="M90 595 L120 520 L80 490" stroke="#6a8fd8" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M60 470 L104 470 L96 500 L68 500 Z" fill="#8ec5ff" ${S2} transform="rotate(-20 82 485)"/>
  <ellipse cx="90" cy="598" rx="22" ry="6" fill="#6a8fd8"/>
  <rect x="270" y="565" width="34" height="34" rx="5" fill="#ff9aa2" ${S2}/>
  <path d="M276 565 L268 540 M286 565 L290 536 M296 565 L304 544" stroke="#ffd166" stroke-width="5" stroke-linecap="round"/>

  <!-- 침대 -->
  <rect x="845" y="560" width="45" height="330" rx="14" fill="#a8c8f0" ${S}/>
  <rect x="580" y="700" width="300" height="70" rx="14" fill="#fff" ${S}/>
  <rect x="590" y="890" width="20" height="70" fill="#8aa9d6" ${S2}/><rect x="860" y="890" width="20" height="70" fill="#8aa9d6" ${S2}/>
  <rect x="610" y="890" width="250" height="80" fill="#3d3550"/>
  <ellipse cx="790" cy="660" rx="58" ry="32" fill="#fff" ${S}/>

  <!-- 공룡 장난감 -->
  <path d="M700 1110 Q690 1040 730 1020 Q760 990 800 1010 Q830 980 850 1000 Q870 1020 845 1030 L830 1035 Q840 1080 820 1110 Z" fill="#9fdc8a" ${S}/>
  <path d="M735 1020 l8 -18 l10 16 l10 -20 l10 18 l10 -16" fill="#ffd166" ${S2}/>
  <circle cx="838" cy="1008" r="4" fill="${O}"/>
  <rect x="720" y="1100" width="26" height="30" rx="8" fill="#8acb72" ${S2}/><rect x="790" y="1100" width="26" height="30" rx="8" fill="#8acb72" ${S2}/>

  <!-- 러그 + 장난감 자동차 -->
  <ellipse cx="400" cy="1060" rx="320" ry="100" fill="url(#rmRug)" ${S}/>
  <g transform="translate(150 1100) rotate(-8)">
    <rect x="0" y="0" width="110" height="40" rx="12" fill="#ff7b7b" ${S}/>
    <path d="M20 0 L36 -26 H76 L92 0 Z" fill="#ffb3b3" ${S}/>
    <rect x="40" y="-20" width="30" height="16" rx="3" fill="#cdeaf8"/>
    <circle cx="25" cy="42" r="13" fill="#4e4a5c" ${S2}/><circle cx="85" cy="42" r="13" fill="#4e4a5c" ${S2}/>
  </g>
  <!-- 장난감 상자 뒷판 -->
  <rect x="345" y="975" width="190" height="80" rx="10" fill="#7fb8ef" ${S}/>`;

  const roomFront = `
  <!-- 커튼 -->
  <path d="M50 76 Q30 240 62 420 L110 420 Q86 250 104 76 Z" fill="#8ec5ff" ${S}/>
  <path d="M320 76 Q338 240 308 420 L262 420 Q284 250 266 76 Z" fill="#8ec5ff" ${S}/>
  <circle cx="78" cy="200" r="7" fill="#fff"/><circle cx="292" cy="300" r="7" fill="#fff"/><circle cx="84" cy="340" r="6" fill="#fff"/>
  <!-- 책상 상판 -->
  <rect x="25" y="596" width="330" height="26" rx="8" fill="#f8cf98" ${S}/>
  <rect x="60" y="622" width="140" height="160" fill="#000" opacity=".10"/>
  <!-- 이불 -->
  <path d="M570 690 Q700 670 880 700 L882 812 Q880 860 860 880 L600 900 Q575 880 572 820 Z" fill="#9fb8ff" ${S}/>
  <path d="M620 740 l10 -14 l10 14 M700 780 l10 -14 l10 14 M790 740 l10 -14 l10 14 M650 840 l10 -14 l10 14 M770 840 l10 -14 l10 14" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>
  <!-- 침대 밑 어둠 -->
  <rect x="610" y="896" width="250" height="74" fill="#1d1830" opacity=".42"/>
  <!-- 장난감 상자 앞판 -->
  <rect x="335" y="1010" width="210" height="110" rx="12" fill="#a8d1ff" ${S}/>
  <text x="440" y="1080" font-size="40" font-weight="800" text-anchor="middle" fill="#fff" font-family="sans-serif">TOY</text>
  <!-- 옷장 문 그림자 -->
  <rect x="460" y="130" width="96" height="640" rx="8" fill="#000" opacity=".18"/>`;

  /**
   * 장면 SVG 문자열을 고유 ID로 바꿔서 돌려줍니다.
   * (같은 패턴 id 가 숨겨진 화면에 중복되면 배경이 안 보이는 브라우저 문제 방지)
   */
  let uidSeq = 0;
  CG.sceneMarkup = function (key) {
    const sc = CG.Scenes[key];
    const uid = 'u' + (++uidSeq);
    const fix = (s) => s.replace(/id="([\w-]+)"/g, `id="$1_${uid}"`).replace(/url\(#([\w-]+)\)/g, `url(#$1_${uid})`);
    return { back: fix(sc.back), front: fix(sc.front), w: sc.w, h: sc.h };
  };

  CG.Scenes = {
    living: {
      w: 900, h: 1200, back: livingBack, front: livingFront,
      spots: [
        { x: 300, y: 222, s: 58 }, { x: 290, y: 362, s: 56 }, { x: 262, y: 500, s: 58, r: -6 },
        { x: 350, y: 632, s: 54 }, { x: 330, y: 82, s: 58 }, { x: 532, y: 140, s: 52, r: 8 },
        { x: 704, y: 404, s: 56 }, { x: 758, y: 560, s: 60, r: 10 }, { x: 680, y: 818, s: 66 },
        { x: 870, y: 776, s: 52, r: -10 }, { x: 610, y: 948, s: 58 }, { x: 180, y: 922, s: 60, r: -8 },
        { x: 380, y: 920, s: 56, r: 6 }, { x: 290, y: 1008, s: 56 }, { x: 590, y: 1110, s: 66, r: 14 },
        { x: 320, y: 1150, s: 60, r: -12 }, { x: 760, y: 1080, s: 60, r: 8 }, { x: 98, y: 1060, s: 64, r: -10 },
        { x: 230, y: 830, s: 56, r: 4 }, { x: 140, y: 800, s: 50, r: -4 }, { x: 860, y: 1000, s: 56, r: -14 },
        { x: 752, y: 54, s: 50 }, { x: 105, y: 82, s: 52, r: 6 },
      ],
      fixed: {
        goldfish: [{ x: 500, y: 540, s: 46 }, { x: 560, y: 560, s: 44, r: 6 }, { x: 520, y: 520, s: 44, r: -8 }],
      },
    },
    kitchen: {
      w: 900, h: 1200, back: kitchenBack, front: kitchenFront,
      spots: [
        { x: 255, y: 160, s: 54 }, { x: 320, y: 162, s: 50, r: -8 }, { x: 120, y: 30, s: 52 },
        { x: 460, y: 32, s: 52, r: 8 }, { x: 110, y: 372, s: 58, r: 12 }, { x: 330, y: 374, s: 56, r: -10 },
        { x: 540, y: 372, s: 52, r: 6 }, { x: 175, y: 528, s: 56 }, { x: 420, y: 540, s: 56, r: -8 },
        { x: 600, y: 534, s: 50 }, { x: 95, y: 662, s: 52 }, { x: 150, y: 752, s: 54, r: 10 },
        { x: 760, y: 82, s: 56 }, { x: 790, y: 330, s: 48, r: -8 }, { x: 770, y: 870, s: 58, r: 6 },
        { x: 850, y: 1010, s: 58, r: -12 }, { x: 70, y: 1090, s: 58, r: 10 }, { x: 470, y: 1160, s: 56, r: -6 },
        { x: 220, y: 878, s: 56 }, { x: 420, y: 874, s: 56, r: 10 }, { x: 560, y: 880, s: 50, r: -6 },
        { x: 250, y: 1060, s: 54 }, { x: 690, y: 858, s: 48, r: 8 }, { x: 560, y: 1180, s: 50 },
      ],
      fixed: {},
    },
    room: {
      w: 900, h: 1200, back: roomBack, front: roomFront,
      spots: [
        { x: 180, y: 392, s: 48, r: 6 }, { x: 74, y: 300, s: 44, r: -10 }, { x: 740, y: 440, s: 46, r: 12 },
        { x: 470, y: 72, s: 48 }, { x: 507, y: 420, s: 48, r: -6 }, { x: 505, y: 690, s: 46, r: 8 },
        { x: 100, y: 450, s: 46 }, { x: 320, y: 450, s: 44, r: -10 }, { x: 160, y: 572, s: 48, r: 6 },
        { x: 220, y: 760, s: 50, r: -8 }, { x: 690, y: 724, s: 50, r: 10 }, { x: 828, y: 640, s: 44, r: -10 },
        { x: 660, y: 935, s: 48 }, { x: 815, y: 938, s: 46, r: 12 }, { x: 290, y: 1030, s: 50, r: -12 },
        { x: 590, y: 1070, s: 48, r: 14 }, { x: 140, y: 1170, s: 46, r: -6 }, { x: 440, y: 1000, s: 50, r: 6 },
        { x: 770, y: 980, s: 44, r: -16 }, { x: 870, y: 1170, s: 46, r: 10 }, { x: 700, y: 300, s: 44, r: 8 },
        { x: 400, y: 840, s: 46, r: -8 },
      ],
      fixed: {},
    },
  };
})();
