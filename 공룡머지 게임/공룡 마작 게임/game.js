// ============================================================
// 공룡 머지 배틀 - game.js
// ============================================================

// ============================================================
// 1. 공룡 데이터 (50단계)
// ============================================================
const DINO_DATA = [
    // Era 1: 알과 새끼 (1~10)
    { id:1,  name:"공룡 알",        emoji:"🥚",  bg:"#1e272e", glow:"#dfe6e9", power:1,     era:1 },
    { id:2,  name:"아기 공룡",      emoji:"🐣",  bg:"#00695c", glow:"#4db6ac", power:4,     era:1 },
    { id:3,  name:"꼬마 렉스",      emoji:"🦖",  bg:"#5d4037", glow:"#ff8a65", power:10,    era:1 },
    { id:4,  name:"꼬마 브론토",    emoji:"🦕",  bg:"#1565c0", glow:"#64b5f6", power:20,    era:1 },
    { id:5,  name:"아기 트리케",    emoji:"🐊",  bg:"#4a148c", glow:"#ce93d8", power:35,    era:1 },
    { id:6,  name:"꼬마 스테고",    emoji:"🦎",  bg:"#00838f", glow:"#80deea", power:56,    era:1 },
    { id:7,  name:"아기 안킬로",    emoji:"🐢",  bg:"#37474f", glow:"#90a4ae", power:84,    era:1 },
    { id:8,  name:"꼬마 프테라",    emoji:"🦅",  bg:"#e65100", glow:"#ffcc80", power:120,   era:1 },
    { id:9,  name:"아기 스피노",    emoji:"🐉",  bg:"#880e4f", glow:"#f48fb1", power:165,   era:1 },
    { id:10, name:"꼬마 랩터",      emoji:"⚡",  bg:"#b71c1c", glow:"#ef9a9a", power:220,   era:1 },
    // Era 2: 청소년 공룡 (11~20)
    { id:11, name:"랩터",           emoji:"🦅",  bg:"#e65100", glow:"#ffb74d", power:286,   era:2 },
    { id:12, name:"딜로포사우루스", emoji:"💧",  bg:"#00695c", glow:"#80cbc4", power:364,   era:2 },
    { id:13, name:"카르노타우루스", emoji:"🔴",  bg:"#c62828", glow:"#ef5350", power:455,   era:2 },
    { id:14, name:"알로사우루스",   emoji:"🟠",  bg:"#bf360c", glow:"#ff7043", power:560,   era:2 },
    { id:15, name:"세라토사우루스", emoji:"🟡",  bg:"#f57f17", glow:"#ffee58", power:680,   era:2 },
    { id:16, name:"스피노사우루스", emoji:"🌊",  bg:"#0d47a1", glow:"#42a5f5", power:816,   era:2 },
    { id:17, name:"기가노토",       emoji:"💀",  bg:"#4a148c", glow:"#ab47bc", power:969,   era:2 },
    { id:18, name:"트리케라톱스",   emoji:"🛡️",  bg:"#1b5e20", glow:"#66bb6a", power:1140,  era:2 },
    { id:19, name:"스테고사우루스", emoji:"⚔️",  bg:"#7b1fa2", glow:"#ba68c8", power:1330,  era:2 },
    { id:20, name:"안킬로사우루스", emoji:"🪨",  bg:"#455a64", glow:"#b0bec5", power:1540,  era:2 },
    // Era 3: 어른 공룡 (21~30)
    { id:21, name:"티라노사우루스", emoji:"👑",  bg:"#b71c1c", glow:"#ff5252", power:1770,  era:3 },
    { id:22, name:"브라키오사우루스",emoji:"🏔️", bg:"#0d47a1", glow:"#448aff", power:2020,  era:3 },
    { id:23, name:"파라사우롤로푸스",emoji:"🎺", bg:"#e65100", glow:"#ff6d00", power:2290,  era:3 },
    { id:24, name:"이구아노돈",     emoji:"🌿",  bg:"#1b5e20", glow:"#69f0ae", power:2580,  era:3 },
    { id:25, name:"파키케팔로",     emoji:"💥",  bg:"#4a148c", glow:"#ea80fc", power:2890,  era:3 },
    { id:26, name:"디플로도쿠스",   emoji:"🌊",  bg:"#0d47a1", glow:"#40c4ff", power:3220,  era:3 },
    { id:27, name:"콤프소그나투스", emoji:"🦊",  bg:"#f57f17", glow:"#ffd740", power:3570,  era:3 },
    { id:28, name:"오비랍토르",     emoji:"🥚",  bg:"#880e4f", glow:"#ff4081", power:3940,  era:3 },
    { id:29, name:"벨로시랩터",     emoji:"⚡",  bg:"#212121", glow:"#e0e0e0", power:4330,  era:3 },
    { id:30, name:"케라토사우루스", emoji:"🔥",  bg:"#6d4c41", glow:"#ff6e40", power:4740,  era:3 },
    // Era 4: 거대 공룡 (31~40)
    { id:31, name:"거대 렉스",      emoji:"👹",  bg:"#7f0000", glow:"#ff1744", power:5170,  era:4 },
    { id:32, name:"용암 공룡",      emoji:"🌋",  bg:"#870000", glow:"#ff6d00", power:5620,  era:4 },
    { id:33, name:"빙하 공룡",      emoji:"❄️",  bg:"#01579b", glow:"#b3e5fc", power:6090,  era:4 },
    { id:34, name:"번개 공룡",      emoji:"⚡",  bg:"#f57f17", glow:"#ffff00", power:6580,  era:4 },
    { id:35, name:"독 공룡",        emoji:"☠️",  bg:"#1a0030", glow:"#ce93d8", power:7090,  era:4 },
    { id:36, name:"강철 공룡",      emoji:"⚙️",  bg:"#212121", glow:"#e0e0e0", power:7620,  era:4 },
    { id:37, name:"황금 공룡",      emoji:"✨",  bg:"#3e2723", glow:"#ffd740", power:8170,  era:4 },
    { id:38, name:"심연 공룡",      emoji:"🌑",  bg:"#0a0014", glow:"#7c4dff", power:8740,  era:4 },
    { id:39, name:"불꽃 공룡",      emoji:"🔥",  bg:"#6d0000", glow:"#ff3d00", power:9330,  era:4 },
    { id:40, name:"고대 제왕",      emoji:"👑",  bg:"#0d0d3a", glow:"#536dfe", power:9940,  era:4 },
    // Era 5: 전설 공룡 (41~50)
    { id:41, name:"신화 공룡",      emoji:"🌟",  bg:"#1a003a", glow:"#e040fb", power:10570, era:5 },
    { id:42, name:"우주 공룡",      emoji:"🌌",  bg:"#000814", glow:"#00e5ff", power:11220, era:5 },
    { id:43, name:"시간 공룡",      emoji:"⏳",  bg:"#00264d", glow:"#80d8ff", power:11890, era:5 },
    { id:44, name:"대지 공룡",      emoji:"🌍",  bg:"#003300", glow:"#69f0ae", power:12580, era:5 },
    { id:45, name:"해양 공룡",      emoji:"🌊",  bg:"#001433", glow:"#40c4ff", power:13290, era:5 },
    { id:46, name:"폭풍 공룡",      emoji:"🌪️",  bg:"#001a33", glow:"#b3e5fc", power:14020, era:5 },
    { id:47, name:"빛 공룡",        emoji:"☀️",  bg:"#332900", glow:"#fff176", power:14770, era:5 },
    { id:48, name:"어둠 공룡",      emoji:"🌑",  bg:"#050505", glow:"#d500f9", power:15540, era:5 },
    { id:49, name:"창조 공룡",      emoji:"🌈",  bg:"#0a0028", glow:"#ff4081", power:16330, era:5 },
    { id:50, name:"용왕 공룡",      emoji:"🐲",  bg:"#200000", glow:"#ff1744", power:17140, era:5 },
];

const ERA_LABELS = ['', '알과 새끼의 시대', '청소년의 시대', '성인의 시대', '거인의 시대', '전설의 시대'];

// ============================================================
// 2. 상수
// ============================================================
const ROWS = 8;
const COLS = 6;
const MAX_HP = 100;
const SPAWN_MS   = 5000;
const AI_MS      = 2000;
const BATTLE_MS  = 20000;
const ATK_CD_MS  = 8000;

// ============================================================
// 3. 게임 상태
// ============================================================
let G = {
    pb: [],   // playerBoard [row][col] = level (0=empty)
    ab: [],   // aiBoard
    php: MAX_HP,
    ahp: MAX_HP,
    pscore: 0,
    ascore: 0,
    sel: null,       // {r,c} selected player cell
    running: false,
    atkCd: 0,
    battleSec: BATTLE_MS / 1000,
    spawnSec: SPAWN_MS / 1000,
};

let spawnTmr, aiTmr, battleTmr, battleCdTmr, spawnCdTmr, atkCdTmr;
let merging = false;
let transforming = false;

// ============================================================
// 4. 유틸
// ============================================================
function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
function dino(lv) { return DINO_DATA[lv - 1]; }

function board() { return Array.from({length:ROWS}, () => Array(COLS).fill(0)); }

function emptyCells(bd) {
    const cells = [];
    for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++)
            if (!bd[r][c]) cells.push({r, c});
    return cells;
}

function boardPower(bd) {
    let p = 0;
    for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++)
            if (bd[r][c]) p += dino(bd[r][c]).power;
    return p;
}

// ============================================================
// 5. DOM 참조
// ============================================================
function cellEl(bt, r, c) {
    return document.getElementById(`${bt}-${r}-${c}`);
}

// ============================================================
// 6. 렌더링
// ============================================================
function buildBoard(containerId, bt) {
    const con = document.getElementById(containerId);
    con.innerHTML = '';
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const el = document.createElement('div');
            el.className = 'dino-cell';
            el.id = `${bt}-${r}-${c}`;
            if (bt === 'player') el.onclick = () => onCellClick(r, c);
            con.appendChild(el);
        }
    }
}

function setCellContent(el, lv) {
    if (!lv) {
        el.innerHTML = '';
        el.style.background = '';
        el.style.boxShadow = '';
        el.className = 'dino-cell';
        el.dataset.lv = '0';
        return;
    }
    const d = dino(lv);
    el.innerHTML =
        `<span class="dino-lv">Lv.${lv}</span>` +
        `<span class="dino-emoji">${d.emoji}</span>` +
        `<span class="dino-name">${d.name}</span>`;
    el.style.background = d.bg;
    el.style.boxShadow = `0 0 8px ${d.glow}, inset 0 0 20px rgba(0,0,0,0.35)`;
    el.className = `dino-cell occupied era-${d.era}`;
    el.dataset.lv = String(lv);
}

function syncBoard(bd, bt) {
    for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++)
            setCellContent(cellEl(bt, r, c), bd[r][c]);
    if (G.sel) {
        const el = cellEl('player', G.sel.r, G.sel.c);
        if (el && G.pb[G.sel.r][G.sel.c]) el.classList.add('selected');
    }
}

function updateHUD() {
    const ppct = G.php / MAX_HP * 100;
    const apct = G.ahp / MAX_HP * 100;

    const pBar = document.getElementById('player-hp-bar');
    pBar.style.width = ppct + '%';
    pBar.className = 'hp-bar player-hp' + (ppct < 30 ? ' critical' : ppct < 60 ? ' warn' : '');

    const aBar = document.getElementById('ai-hp-bar');
    aBar.style.width = apct + '%';
    aBar.className = 'hp-bar ai-hp' + (apct < 30 ? ' critical' : apct < 60 ? ' warn' : '');

    document.getElementById('player-hp-text').textContent = G.php;
    document.getElementById('ai-hp-text').textContent = G.ahp;
    document.getElementById('player-score').textContent = G.pscore.toLocaleString();
    document.getElementById('ai-score').textContent = G.ascore.toLocaleString();
    document.getElementById('player-power').textContent = boardPower(G.pb).toLocaleString();
    document.getElementById('ai-power').textContent = boardPower(G.ab).toLocaleString();
}

// ============================================================
// 7. 소환
// ============================================================
function spawn(bd, bt) {
    const empty = emptyCells(bd);
    if (!empty.length) return false;
    const {r, c} = empty[Math.floor(Math.random() * empty.length)];
    bd[r][c] = 1;
    const el = cellEl(bt, r, c);
    setCellContent(el, 1);
    el.classList.add('anim-spawn');
    el.addEventListener('animationend', () => el.classList.remove('anim-spawn'), {once:true});
    return true;
}

// ============================================================
// 8. 머지 로직
// ============================================================
function onCellClick(r, c) {
    if (!G.running || merging) return;
    const lv = G.pb[r][c];

    if (!G.sel) {
        if (!lv) return;
        G.sel = {r, c};
        cellEl('player', r, c).classList.add('selected');
        return;
    }

    const {r:sr, c:sc} = G.sel;

    // 같은 셀 클릭 → 취소
    if (sr === r && sc === c) {
        cellEl('player', sr, sc).classList.remove('selected');
        G.sel = null;
        return;
    }

    const slv = G.pb[sr][sc];

    // 같은 레벨 → 머지
    if (lv && lv === slv && lv < 50) {
        cellEl('player', sr, sc).classList.remove('selected');
        G.sel = null;
        doMerge(G.pb, sr, sc, r, c, 'player', true);
        return;
    }

    // 다른 셀로 교체
    cellEl('player', sr, sc).classList.remove('selected');
    if (lv) {
        G.sel = {r, c};
        cellEl('player', r, c).classList.add('selected');
    } else {
        G.sel = null;
    }
}

async function doMerge(bd, r1, c1, r2, c2, bt, isPlayer) {
    if (merging && isPlayer) return;
    merging = true;

    const fromLv = bd[r1][c1];
    const newLv = fromLv + 1;

    const el1 = cellEl(bt, r1, c1);
    const el2 = cellEl(bt, r2, c2);

    // 사라지는 애니메이션
    el1.classList.add('anim-disappear');
    el2.classList.add('anim-disappear');
    await wait(220);

    // 상태 갱신
    bd[r1][c1] = 0;
    bd[r2][c2] = newLv;

    el1.classList.remove('anim-disappear');
    el2.classList.remove('anim-disappear');
    setCellContent(el1, 0);
    setCellContent(el2, newLv);

    // 등장 애니메이션
    el2.classList.add('anim-merge');
    el2.addEventListener('animationend', () => el2.classList.remove('anim-merge'), {once:true});

    // 파티클
    const rect = el2.getBoundingClientRect();
    particles.burst(rect.left + rect.width/2, rect.top + rect.height/2, dino(newLv).glow, 28);

    // 점수
    if (isPlayer) G.pscore += newLv * 10;
    else G.ascore += newLv * 10;

    updateHUD();

    // 진화 연출 (플레이어가 5 배수 레벨 달성 시)
    if (isPlayer && (newLv % 5 === 0)) {
        await showTransform(fromLv, newLv);
    }

    // 레벨 50 달성
    if (newLv === 50) {
        merging = false;
        await wait(300);
        endGame(isPlayer ? 'p_legendary' : 'a_legendary');
        return;
    }

    merging = false;
}

// ============================================================
// 9. 진화 연출
// ============================================================
async function showTransform(fromLv, toLv) {
    if (transforming) return;
    transforming = true;

    const overlay   = document.getElementById('transform-overlay');
    const fromCell  = document.getElementById('t-from');
    const toCell    = document.getElementById('t-to');
    const nameEl    = document.getElementById('transform-name');
    const subEl     = document.getElementById('transform-sub');
    const titleEl   = document.getElementById('transform-title');

    const fd = dino(fromLv), td = dino(toLv);

    fromCell.innerHTML =
        `<span class="dino-emoji">${fd.emoji}</span><span class="dino-name">${fd.name}</span>`;
    fromCell.style.background = fd.bg;
    fromCell.style.boxShadow = `0 0 12px ${fd.glow}`;

    toCell.innerHTML =
        `<span class="dino-emoji">${td.emoji}</span><span class="dino-name">${td.name}</span>`;
    toCell.style.background = td.bg;
    toCell.style.boxShadow = `0 0 18px ${td.glow}`;

    nameEl.textContent = td.name;
    nameEl.style.color = td.glow;

    const isMajor = toLv % 10 === 0;
    const isMax   = toLv === 50;

    if (isMax) {
        titleEl.textContent = '👑 최강 진화!';
        subEl.textContent = '전설의 용왕 공룡 등장!';
    } else if (isMajor) {
        titleEl.textContent = '🌟 시대 전환!';
        subEl.textContent = ERA_LABELS[td.era] + ' 돌입!';
    } else {
        titleEl.textContent = '⚡ 진화!';
        subEl.textContent = `레벨 ${toLv} 달성!`;
    }

    overlay.classList.remove('hidden');

    if (isMajor || isMax) {
        // 화면 플래시 효과
        document.body.classList.add('screen-flash-anim');
        document.body.addEventListener('animationend',
            () => document.body.classList.remove('screen-flash-anim'), {once:true});
        // 대형 파티클 폭발
        const cx = window.innerWidth / 2, cy = window.innerHeight / 2;
        for (let i = 0; i < 4; i++) {
            setTimeout(() => particles.burst(cx, cy, td.glow, 50), i * 150);
        }
    }

    const holdMs = isMax ? 3000 : isMajor ? 2500 : 1800;
    await wait(holdMs);
    overlay.classList.add('hidden');
    transforming = false;
}

// ============================================================
// 10. AI 로직
// ============================================================
function aiMerge() {
    if (!G.running || merging) return;

    // 레벨별 위치 맵 구성
    const map = {};
    for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++) {
            const lv = G.ab[r][c];
            if (lv > 0 && lv < 50) {
                if (!map[lv]) map[lv] = [];
                map[lv].push({r, c});
            }
        }

    // 가장 높은 레벨의 쌍 찾기
    const lvs = Object.keys(map).map(Number).sort((a,b) => b - a);
    for (const lv of lvs) {
        if (map[lv].length >= 2) {
            const [p1, p2] = map[lv];
            doMerge(G.ab, p1.r, p1.c, p2.r, p2.c, 'ai', false);
            return;
        }
    }
}

// ============================================================
// 11. 배틀 시스템
// ============================================================
async function doBattle() {
    if (!G.running) return;

    const pp = boardPower(G.pb);
    const ap = boardPower(G.ab);

    document.getElementById('player-board').classList.add('battle-shake');
    document.getElementById('ai-board').classList.add('battle-shake');
    setTimeout(() => {
        document.getElementById('player-board').classList.remove('battle-shake');
        document.getElementById('ai-board').classList.remove('battle-shake');
    }, 500);

    // 피해 계산
    let pdmg = 0, admg = 0;
    const diff = Math.abs(pp - ap);
    const dmg = Math.max(5, Math.min(30, Math.floor(diff / 800)));

    if (pp > ap) admg = dmg;
    else if (ap > pp) pdmg = dmg;
    else { pdmg = 3; admg = 3; }

    // 배틀 결과 표시
    const ov = document.getElementById('battle-overlay');
    const rt = document.getElementById('battle-result');
    const dt = document.getElementById('battle-damage');

    if (pp > ap) {
        rt.textContent = '⚔️ 공격 성공!';
        rt.style.color = '#27ae60';
        dt.textContent = `AI에게 -${admg} HP!`;
    } else if (ap > pp) {
        rt.textContent = '💀 방어 실패!';
        rt.style.color = '#e74c3c';
        dt.textContent = `플레이어 -${pdmg} HP!`;
    } else {
        rt.textContent = '🤝 무승부!';
        rt.style.color = '#f39c12';
        dt.textContent = '양쪽 -3 HP!';
    }

    // 파티클 효과
    particles.burst(window.innerWidth * 0.3, window.innerHeight * 0.5, pp > ap ? '#27ae60' : '#e74c3c', 20);
    particles.burst(window.innerWidth * 0.7, window.innerHeight * 0.5, ap > pp ? '#27ae60' : '#e74c3c', 20);

    ov.classList.remove('hidden');
    await wait(1600);
    ov.classList.add('hidden');

    G.php = Math.max(0, G.php - pdmg);
    G.ahp = Math.max(0, G.ahp - admg);
    updateHUD();

    if (!G.php && !G.ahp) { endGame('draw'); return; }
    if (!G.php) { endGame('p_lost'); return; }
    if (!G.ahp) { endGame('p_won'); return; }
}

function playerAttack() {
    if (!G.running || G.atkCd > 0) return;
    doBattle(true);

    G.atkCd = ATK_CD_MS / 1000;
    const btn = document.getElementById('attack-btn');
    btn.disabled = true;

    clearInterval(atkCdTmr);
    atkCdTmr = setInterval(() => {
        G.atkCd--;
        if (G.atkCd <= 0) {
            clearInterval(atkCdTmr);
            btn.disabled = false;
            btn.textContent = '⚔️ 공격!';
        } else {
            btn.textContent = `⏳ ${G.atkCd}s`;
        }
    }, 1000);
}

// ============================================================
// 12. 게임 종료
// ============================================================
function endGame(reason) {
    G.running = false;
    clearAllTimers();

    const ov = document.getElementById('gameover-overlay');
    const title = document.getElementById('gameover-title');
    const msg = document.getElementById('gameover-msg');
    const score = document.getElementById('gameover-score');

    const configs = {
        p_won:        { t:'🏆 승리!',        c:'#f1c40f', m:'AI를 물리쳤습니다!' },
        p_lost:       { t:'💀 패배!',         c:'#e74c3c', m:'다음에는 더 잘할 수 있어요!' },
        draw:         { t:'🤝 무승부!',       c:'#f39c12', m:'막상막하의 대결이었습니다!' },
        p_legendary:  { t:'👑 전설 달성!',    c:'#ff1744', m:'레벨 50 용왕 공룡 완성!' },
        a_legendary:  { t:'😱 AI 전설 달성!', c:'#e74c3c', m:'AI가 레벨 50 공룡을 완성했습니다...' },
    };

    const cfg = configs[reason] || configs.draw;
    title.textContent = cfg.t;
    title.style.color = cfg.c;
    msg.textContent = cfg.m;
    score.textContent = `최종 점수: ${G.pscore.toLocaleString()}점`;

    ov.classList.remove('hidden');
}

function restartGame() {
    document.getElementById('gameover-overlay').classList.add('hidden');
    initGame();
}

// ============================================================
// 13. 파티클 시스템
// ============================================================
class ParticleSystem {
    constructor(canvas) {
        this.cvs = canvas;
        this.ctx = canvas.getContext('2d');
        this.pts = [];
        this.running = false;
        this._resize();
        window.addEventListener('resize', () => this._resize());
    }
    _resize() {
        this.cvs.width = window.innerWidth;
        this.cvs.height = window.innerHeight;
    }
    burst(x, y, color, n = 20) {
        for (let i = 0; i < n; i++) {
            const angle = Math.random() * Math.PI * 2;
            const spd = 1.5 + Math.random() * 7;
            this.pts.push({
                x, y,
                vx: Math.cos(angle) * spd,
                vy: Math.sin(angle) * spd - 1.5,
                life: 1,
                decay: 0.014 + Math.random() * 0.022,
                color,
                size: 2 + Math.random() * 5,
            });
        }
        if (!this.running) this._loop();
    }
    _loop() {
        this.running = true;
        this.ctx.clearRect(0, 0, this.cvs.width, this.cvs.height);
        this.pts = this.pts.filter(p => p.life > 0.01);
        for (const p of this.pts) {
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.18;
            p.vx *= 0.98;
            p.life -= p.decay;
            this.ctx.globalAlpha = p.life;
            this.ctx.fillStyle = p.color;
            this.ctx.beginPath();
            this.ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
            this.ctx.fill();
        }
        this.ctx.globalAlpha = 1;
        if (this.pts.length) requestAnimationFrame(() => this._loop());
        else this.running = false;
    }
}

let particles;

// ============================================================
// 14. 타이머 관리
// ============================================================
function clearAllTimers() {
    [spawnTmr, aiTmr, battleTmr, battleCdTmr, spawnCdTmr].forEach(clearInterval);
}

// ============================================================
// 15. 게임 초기화
// ============================================================
function initGame() {
    clearAllTimers();
    merging = false;
    transforming = false;

    G = {
        pb: board(), ab: board(),
        php: MAX_HP, ahp: MAX_HP,
        pscore: 0, ascore: 0,
        sel: null, running: true,
        atkCd: 0,
        battleSec: BATTLE_MS / 1000,
        spawnSec: SPAWN_MS / 1000,
    };

    buildBoard('player-board', 'player');
    buildBoard('ai-board', 'ai');

    // 초기 공룡 소환 (각 3마리)
    for (let i = 0; i < 3; i++) {
        spawn(G.pb, 'player');
        spawn(G.ab, 'ai');
    }

    if (!particles) particles = new ParticleSystem(document.getElementById('particle-canvas'));

    const atkBtn = document.getElementById('attack-btn');
    atkBtn.disabled = false;
    atkBtn.textContent = '⚔️ 공격!';

    updateHUD();

    // 소환 타이머
    spawnTmr = setInterval(() => {
        if (!G.running) return;
        spawn(G.pb, 'player');
        spawn(G.ab, 'ai');
        updateHUD();
    }, SPAWN_MS);

    // AI 머지 타이머
    aiTmr = setInterval(() => { if (G.running) aiMerge(); }, AI_MS);

    // 자동 배틀 타이머
    battleTmr = setInterval(() => { if (G.running) doBattle(); }, BATTLE_MS);

    // 배틀 카운트다운 UI
    G.battleSec = BATTLE_MS / 1000;
    battleCdTmr = setInterval(() => {
        G.battleSec--;
        if (G.battleSec <= 0) G.battleSec = BATTLE_MS / 1000;
        const pct = (G.battleSec / (BATTLE_MS / 1000)) * 100;
        document.getElementById('battle-bar').style.width = pct + '%';
        document.getElementById('battle-countdown').textContent = G.battleSec + 's';
    }, 1000);

    // 소환 카운트다운 UI
    G.spawnSec = SPAWN_MS / 1000;
    spawnCdTmr = setInterval(() => {
        G.spawnSec--;
        if (G.spawnSec <= 0) G.spawnSec = SPAWN_MS / 1000;
        document.getElementById('spawn-countdown').textContent = G.spawnSec;
    }, 1000);
}

// ============================================================
// 16. 시작
// ============================================================
window.addEventListener('DOMContentLoaded', initGame);
