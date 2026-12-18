/*
 * Game - 숨은그림찾기 한 판(세션)을 담당합니다.
 *  - HiddenObject : 물건 배치, 터치 판정 (정규화 좌표 0~1 사용 → 어떤 화면 비율에서도 정확)
 *  - Board        : 확대/축소, 이동 (두 손가락, 마우스 휠, +/- 버튼)
 *  - Timer / Hint / Combo / Score / Stars
 */
window.CG = window.CG || {};

(function () {
  const $ = (s, r = document) => r.querySelector(s);

  /* ---------- 유틸 ---------- */
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, rnd) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fmtTime = (sec) => { sec = Math.max(0, Math.ceil(sec)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };
  CG.fmtTime = fmtTime;

  /** 이미지 챕터 물건 아이콘: 그림에서 해당 영역을 잘라 보여줌 */
  function cropIcon(ch, it, size = 44) {
    const [x1, y1, x2, y2] = it.thumb || it.boxes[0];
    const cw = (x2 - x1) / 100 * ch.imgW, chh = (y2 - y1) / 100 * ch.imgH;
    const k = size / Math.max(cw, chh);
    const bw = ch.imgW * k, bh = ch.imgH * k;
    const px = -(x1 / 100 * ch.imgW * k) + (size - cw * k) / 2;
    const py = -(y1 / 100 * ch.imgH * k) + (size - chh * k) / 2;
    return `<span class="crop-icon" style="width:${size}px;height:${size}px;background-image:url('${ch.img}');background-size:${bw}px ${bh}px;background-position:${px}px ${py}px"></span>`;
  }
  CG.itemIcon = function (ch, it, size) {
    return ch.type === 'image' ? cropIcon(ch, it, size) : CG.Art.icon(it.key, 'item-svg');
  };

  /* =========================================================
   * Board : 확대/이동
   * ========================================================= */
  class Board {
    constructor(area, board, aspectW, aspectH) {
      this.area = area; this.board = board;
      this.aw = aspectW; this.ah = aspectH;
      this.z = 1; this.x = 0; this.y = 0; this.maxZ = 4;
      this.pointers = new Map();
      this.onTap = null;
      this._bind();
      this.fit();
    }
    fit() {
      const W = this.area.clientWidth, H = this.area.clientHeight;
      const k = Math.min(W / this.aw, H / this.ah);
      this.bw = this.aw * k; this.bh = this.ah * k;
      this.board.style.width = this.bw + 'px';
      this.board.style.height = this.bh + 'px';
      // 가로로 긴 그림은 세로 화면에서 작으므로 더 크게 확대 가능
      this.maxZ = Math.max(3, Math.min(6, (H / this.bh) * 2.2, (W / this.bw) * 2.2));
      this.setView(this.z, this.x, this.y);
    }
    /** 처음 보기: z 배율로 가운데 정렬 */
    reset(z = 1) {
      const W = this.area.clientWidth, H = this.area.clientHeight;
      this.z = clamp(z, 1, this.maxZ);
      this.setView(this.z, (W - this.bw * this.z) / 2, (H - this.bh * this.z) / 2);
    }
    setView(z, x, y) {
      const W = this.area.clientWidth, H = this.area.clientHeight;
      this.z = clamp(z, 1, this.maxZ);
      const sw = this.bw * this.z, sh = this.bh * this.z;
      this.x = sw <= W ? (W - sw) / 2 : clamp(x, W - sw, 0);
      this.y = sh <= H ? (H - sh) / 2 : clamp(y, H - sh, 0);
      this.apply();
    }
    apply() {
      this.board.style.transform = `translate(${this.x}px, ${this.y}px) scale(${this.z})`;
      this.area.classList.toggle('zoomed', this.z > 1.01);
    }
    zoomAt(px, py, newZ) {
      const z = clamp(newZ, 1, this.maxZ), r = z / this.z;
      this.setView(z, px - (px - this.x) * r, py - (py - this.y) * r);
    }
    zoomBy(f) { this.zoomAt(this.area.clientWidth / 2, this.area.clientHeight / 2, this.z * f); }
    /** 정규화 좌표(nx, ny)가 화면 가운데 오도록 이동 (힌트용) */
    focus(nx, ny, minZ) {
      const z = Math.max(this.z, minZ || 1);
      const W = this.area.clientWidth, H = this.area.clientHeight;
      this.board.classList.add('smooth');
      this.setView(z, W / 2 - nx * this.bw * z, H / 2 - ny * this.bh * z);
      setTimeout(() => this.board.classList.remove('smooth'), 450);
    }
    _local(e) { const r = this.area.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    _bind() {
      const a = this.area;
      a.addEventListener('pointerdown', (e) => {
        if (e.target.closest('button')) return;
        a.setPointerCapture(e.pointerId);
        const p = this._local(e);
        this.pointers.set(e.pointerId, { ...p, sx: p.x, sy: p.y, t: performance.now() });
        if (this.pointers.size === 2) {
          const [p1, p2] = [...this.pointers.values()];
          this.pinch = { d: Math.hypot(p1.x - p2.x, p1.y - p2.y), z: this.z, mx: (p1.x + p2.x) / 2, my: (p1.y + p2.y) / 2, x: this.x, y: this.y };
          this.moved = true;
        } else if (this.pointers.size === 1) {
          this.moved = false; this.pan = { x: this.x, y: this.y };
        }
      });
      a.addEventListener('pointermove', (e) => {
        const ptr = this.pointers.get(e.pointerId);
        if (!ptr) return;
        const p = this._local(e); ptr.x = p.x; ptr.y = p.y;
        if (this.pointers.size >= 2 && this.pinch) {
          const [p1, p2] = [...this.pointers.values()];
          const d = Math.hypot(p1.x - p2.x, p1.y - p2.y);
          const mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2;
          const z = clamp(this.pinch.z * d / this.pinch.d, 1, this.maxZ), r = z / this.pinch.z;
          this.setView(z, mx - (this.pinch.mx - this.pinch.x) * r, my - (this.pinch.my - this.pinch.y) * r);
        } else if (this.pointers.size === 1) {
          const dx = p.x - ptr.sx, dy = p.y - ptr.sy;
          if (!this.moved && Math.hypot(dx, dy) > 9) this.moved = true;
          if (this.moved && this.pan) this.setView(this.z, this.pan.x + dx, this.pan.y + dy);
        }
      });
      const up = (e) => {
        const ptr = this.pointers.get(e.pointerId);
        if (!ptr) return;
        this.pointers.delete(e.pointerId);
        if (this.pointers.size < 2) this.pinch = null;
        if (this.pointers.size === 1) { // 핀치 후 남은 손가락으로 이어서 이동
          const rest = [...this.pointers.values()][0]; rest.sx = rest.x; rest.sy = rest.y; this.pan = { x: this.x, y: this.y };
        }
        if (this.pointers.size === 0 && !this.moved && e.type === 'pointerup' && this.onTap) this.onTap(e.clientX, e.clientY);
      };
      a.addEventListener('pointerup', up);
      a.addEventListener('pointercancel', up);
      a.addEventListener('wheel', (e) => {
        e.preventDefault();
        const p = this._local(e);
        this.zoomAt(p.x, p.y, this.z * (e.deltaY < 0 ? 1.15 : 1 / 1.15));
      }, { passive: false });
    }
  }

  /* =========================================================
   * Game Session
   * ========================================================= */
  const Game = {
    ch: null,
    running: false,
    paused: false,

    init() {
      this.el = $('#screen-game');
      this.area = $('#scene-area');
      this.boardEl = $('#board');
      this.artEl = $('.board-art', this.boardEl);
      this.ovEl = $('.board-ov', this.boardEl);
      this.gridEl = $('#item-grid');
      this.flyLayer = $('#fly-layer');
      this.cat = new CG.CatController($('#game-cat'));
      $('.tray').appendChild(this.cat.bubbleEl);   // 말풍선은 트레이 위쪽(그림 쪽)에 표시
      this.board = null;

      $('#btn-hint').addEventListener('click', () => this.useHint());
      this.el.querySelectorAll('[data-zoom]').forEach(b => b.addEventListener('click', () => {
        if (!this.board) return;
        CG.Audio.play('click');
        this.board.zoomBy(b.dataset.zoom === 'in' ? 1.4 : 1 / 1.4);
      }));
      window.addEventListener('resize', () => { if (this.board && this.el.classList.contains('active')) this.board.fit(); });
      setInterval(() => this.tick(), 200);
    },

    /** 챕터 시작 */
    start(ch, opts = {}) {
      this.ch = ch;
      this.seed = opts.seed != null ? opts.seed : Math.floor(Math.random() * 1e9);
      this.rnd = mulberry32(this.seed);
      this.found = new Set();
      this.elapsed = 0; this.lastTs = performance.now();
      this.hintsUsed = 0; this.combo = 0; this.comboMax = 0; this.lastFindAt = -999;
      this.score = 0; this.comboCoins = 0; this.wrongs = 0; this.continued = false;
      this.limit = ch.time;
      this.running = true; this.paused = false; this.finished = false;

      $('#hud-chapter').textContent = ch.world === 'home' ? `CHAPTER ${ch.no}` : `보너스 ${ch.no}`;
      this.buildScene();
      this.buildGrid();
      this.cat.setMood(ch.catMood || 'normal');
      this.cat.setFat(0);
      this.cat.setFloured(false);
      this.updateMeter();
      this.updateHud();
      this.cat.say(ch.type === 'image' ? '그림을 잘 살펴봐옹!' : '어디 있을까옹?', 2400);
    },

    /* ---------- 장면 만들기 ---------- */
    buildScene() {
      const ch = this.ch;
      this.items = [];
      let html = '';
      if (ch.type === 'svg') {
        const sc = CG.Scenes[ch.scene];
        const mk = CG.sceneMarkup(ch.scene);
        this.sw = sc.w; this.sh = sc.h;
        const spots = shuffle(sc.spots, this.rnd);
        let itemSvg = '', decoySvg = '';
        for (const it of ch.items) {
          const fixed = sc.fixed && sc.fixed[it.key];
          const sp = fixed ? fixed[Math.floor(this.rnd() * fixed.length)] : spots.pop();
          if (!sp) { console.error('[Game] 자리가 부족합니다:', it.key); continue; }
          const rot = (sp.r || 0) + (this.rnd() * 16 - 8);
          const p = { ...it, x: sp.x, y: sp.y, s: sp.s, rot };
          this.items.push(p);
          itemSvg += this.svgItem(p, `hitem${ch.alive ? ' alive' : ''}`);
        }
        const decoys = shuffle(ch.decoys || [], this.rnd);
        for (const d of decoys) {
          const sp = spots.pop(); if (!sp) break;
          decoySvg += this.svgItem({ key: d, x: sp.x, y: sp.y, s: sp.s * 0.92, rot: (sp.r || 0) + (this.rnd() * 30 - 15) }, 'decoy');
        }
        html = `<svg class="scene-svg" viewBox="0 0 ${sc.w} ${sc.h}" preserveAspectRatio="xMidYMid meet">
          ${mk.back}<g class="decoys">${decoySvg}</g><g class="items">${itemSvg}</g>${mk.front}</svg>`;
      } else {
        this.sw = ch.imgW; this.sh = ch.imgH;
        this.items = ch.items.map(it => ({ ...it }));
        html = `<img class="scene-img" src="${ch.img}" alt="${ch.title}" draggable="false">`;
      }
      this.artEl.innerHTML = html;
      this.ovEl.innerHTML = '';
      this.area.classList.toggle('alive-scene', !!ch.alive);

      // 보드 (확대/이동) 준비
      this.board = this.board || new Board(this.area, this.boardEl, this.sw, this.sh);
      this.board.aw = this.sw; this.board.ah = this.sh;
      this.board.onTap = (cx, cy) => this.onTap(cx, cy);
      requestAnimationFrame(() => {
        this.board.fit();
        // 가로 그림은 세로 화면에서 작게 보이므로 처음부터 적당히 확대해서 보여줌
        const z0 = ch.type === 'image' ? Math.min(2, (this.area.clientHeight * 0.85) / this.board.bh) : 1;
        this.board.reset(z0);
        if (z0 > 1.05) setTimeout(() => CG.UI.toast('손가락으로 끌어서 그림 전체를 둘러보세요 👆', 2600), 300);
      });

      if (CG.debug) this.drawDebug();
    },

    svgItem(p, cls) {
      const k = p.s / 100;
      const delay = (this.rnd() * 2).toFixed(2);
      return `<g class="${cls}" data-key="${p.key}" transform="translate(${p.x} ${p.y}) rotate(${p.rot.toFixed(1)})">
        <g class="hfx" style="animation-delay:-${delay}s"><g transform="scale(${k}) translate(-50 -50)">${CG.Art.inner(p.key)}</g></g></g>`;
    },

    buildGrid() {
      const ch = this.ch;
      const cols = Math.ceil(ch.items.length / 2);
      this.gridEl.style.setProperty('--cols', cols);
      this.gridEl.classList.toggle('dense', cols > 5);
      const size = cols > 5 ? 32 : 38;
      this.gridEl.innerHTML = ch.items.map(it => `
        <div class="chip" data-key="${it.key}" title="${it.name}">
          <div class="chip-icon">${CG.itemIcon(ch, it, size)}</div>
          <div class="chip-name">${it.name}</div>
        </div>`).join('');
    },

    /* ---------- 좌표 계산 ---------- */
    /** 물건의 정규화 중심 좌표와 지름(보드 너비 대비 %) */
    geom(it) {
      if (this.ch.type === 'svg') {
        return { nx: it.x / this.sw, ny: it.y / this.sh, d: (it.s * 1.25) / this.sw * 100 };
      }
      const b = it.boxes[0];
      const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
      const wPct = b[2] - b[0], hPctAsW = (b[3] - b[1]) * this.sh / this.sw;
      return { nx: cx / 100, ny: cy / 100, d: Math.max(wPct, hPctAsW) * 1.15 + 1 };
    },

    /** 터치 위치가 어떤 물건에 해당하는지 판정 */
    hitTest(nx, ny, rectW) {
      const tolPx = 10;
      const hits = [];
      for (const it of this.items) {
        if (this.ch.type === 'svg') {
          const ppu = rectW / this.sw;                      // 화면 px / 장면 단위
          const dx = nx * this.sw - it.x, dy = ny * this.sh - it.y;
          const dist = Math.hypot(dx, dy);
          const r = it.s * 0.55 + tolPx / ppu;
          if (dist <= r) hits.push({ it, score: dist / r });
        } else {
          const tx = tolPx / rectW * 100, ty = tolPx / (rectW * this.sh / this.sw) * 100;
          for (const b of it.boxes) {
            if (nx * 100 >= b[0] - tx && nx * 100 <= b[2] + tx && ny * 100 >= b[1] - ty && ny * 100 <= b[3] + ty) {
              hits.push({ it, score: (b[2] - b[0]) * (b[3] - b[1]) });     // 작은 물건 우선
              break;
            }
          }
        }
      }
      const fresh = hits.filter(h => !this.found.has(h.it.key)).sort((a, b) => a.score - b.score);
      if (fresh.length) return { item: fresh[0].it };
      if (hits.length) return { already: hits[0].it };
      return null;
    },

    onTap(cx, cy) {
      if (!this.running || this.paused) return;
      const r = this.boardEl.getBoundingClientRect();
      const nx = (cx - r.left) / r.width, ny = (cy - r.top) / r.height;
      if (nx < 0 || nx > 1 || ny < 0 || ny > 1) return;
      this.ripple(nx, ny);
      const res = this.hitTest(nx, ny, r.width);
      if (res && res.item) this.onFound(res.item, cx, cy);
      else if (res && res.already) { this.floatText(nx, ny, '이미 찾았어요', 'muted'); CG.Audio.play('tap'); }
      else this.onWrong(nx, ny);
    },

    /* ---------- 정답 ---------- */
    onFound(it, cx, cy) {
      const ch = this.ch;
      this.found.add(it.key);
      const now = this.elapsed;
      this.combo = (now - this.lastFindAt <= CG.Data.economy.comboWindowSec) ? this.combo + 1 : 1;
      this.lastFindAt = now;
      this.comboMax = Math.max(this.comboMax, this.combo);

      let pts = 100;
      if (this.combo >= 3) pts += 50 * (this.combo - 2);
      this.score += pts;

      const g = this.geom(it);
      this.marker(g, 'found');
      this.sparkle(g.nx, g.ny);
      this.floatText(g.nx, g.ny, `+${pts}`, 'good');
      CG.Audio.play('found');
      if (navigator.vibrate && CG.Save.data.settings.vibrate) navigator.vibrate(25);

      // 콤보
      if (this.combo >= 2) {
        this.banner(`콤보 x${this.combo}!${this.combo >= 3 ? ` +${50 * (this.combo - 2)}` : ''}`);
        CG.Audio.play('combo');
      }
      if (this.combo > 0 && this.combo % 5 === 0) {
        this.comboCoins += 5; CG.Save.addCoins(5);
        setTimeout(() => { this.banner('💰 +5 코인!'); CG.Audio.play('coin'); this.updateHud(); }, 600);
      }

      // 장면 연출
      this.applyFx(it, cx, cy);

      // 고양이 반응
      this.cat.react(it.action, { say: it.say, itemKey: ch.type === 'svg' ? it.key : null });
      if (ch.fatten) this.cat.setFat(this.found.size / this.items.length);

      // 목록 체크
      const chip = this.gridEl.querySelector(`.chip[data-key="${it.key}"]`);
      if (chip) chip.classList.add('done');

      // 도감
      CG.Save.collect(it.key);

      this.updateMeter();
      if (this.found.size >= this.items.length) this.finish();
    },

    applyFx(it, cx, cy) {
      const fx = this.ch.type === 'svg' ? (it.fx || 'fly') : 'image';
      const g = this.geom(it);
      if (this.ch.type === 'svg') {
        const el = this.artEl.querySelector(`.hitem[data-key="${it.key}"]`);
        if (el) {
          el.classList.add('fx-' + fx, 'is-found');
        }
      }
      if (fx === 'fly' || fx === 'image') this.flyToCat(it, cx, cy);
      if (fx === 'break') { this.burst(g.nx, g.ny, '와장창!'); CG.Audio.play('crash'); }
      if (fx === 'fall' || fx === 'tip') setTimeout(() => { this.burst(g.nx, g.ny + 0.03, '쨍!'); CG.Audio.play('crash'); }, 450);
      if (fx === 'puff') { this.puff(g.nx, g.ny); CG.Audio.play('puff'); }
      if (fx === 'bounce' || fx === 'hop' || fx === 'squish') CG.Audio.play('boing');
      if (fx === 'runaway' || fx === 'flyaway') this.burst(g.nx, g.ny, ['쌩~', '휘릭!', '총총!'][Math.floor(Math.random() * 3)]);
    },

    /* ---------- 오답 ---------- */
    onWrong(nx, ny) {
      const eco = CG.Data.economy;
      this.wrongs++;
      this.combo = 0;
      this.elapsed += eco.wrongPenaltySec;
      const m = document.createElement('div');
      m.className = 'miss-mark'; m.style.left = nx * 100 + '%'; m.style.top = ny * 100 + '%';
      m.textContent = '✕';
      this.ovEl.appendChild(m); setTimeout(() => m.remove(), 700);
      this.floatText(nx, ny, `-${eco.wrongPenaltySec}초`, 'bad');
      this.area.classList.remove('shake'); void this.area.offsetWidth; this.area.classList.add('shake');
      CG.Audio.play('wrong');
      if (navigator.vibrate && CG.Save.data.settings.vibrate) navigator.vibrate(60);
      if (!this.cat.el.className.match(/anim-(eat|play|hunt|happy|push|jump|chase|hide|walk|sniff|wiggle|surprise)/)) this.cat.react('sad');
      this.updateHud();
    },

    /* ---------- 힌트 ---------- */
    useHint() {
      if (!this.running || this.paused) return;
      const eco = CG.Data.economy, sv = CG.Save;
      const left = this.items.filter(it => !this.found.has(it.key));
      if (!left.length) return;
      if (this.ovEl.querySelector('.marker.hint')) return;     // 힌트 표시 중
      if (sv.data.hints > 0) sv.setHints(sv.data.hints - 1);
      else if (!sv.spendCoins(eco.hintCoinCost)) {
        CG.UI.toast(`힌트가 없어요. 코인 ${eco.hintCoinCost}개가 필요해요!`);
        CG.Audio.play('wrong');
        if (CG.Ads.available) CG.UI.offerAd('hint');
        return;
      }
      this.hintsUsed++;
      const it = left[Math.floor(Math.random() * left.length)];
      const g = this.geom(it);
      const mk = this.marker(g, 'hint');
      setTimeout(() => mk.remove(), 2800);
      if (this.board.z > 1.01 || this.ch.type === 'image') this.board.focus(g.nx, g.ny, this.ch.type === 'image' ? 1.6 : 1);
      const chip = this.gridEl.querySelector(`.chip[data-key="${it.key}"]`);
      if (chip) { chip.classList.add('hinted'); setTimeout(() => chip.classList.remove('hinted'), 2800); }
      this.cat.react('sniff', { say: `${it.name}… 저쪽에서 냄새가 나!` });
      CG.Audio.play('hint');
      this.updateHud();
    },

    /* ---------- 타이머 ---------- */
    tick() {
      const now = performance.now();
      const dt = (now - this.lastTs) / 1000; this.lastTs = now;
      if (!this.running || this.paused || document.hidden) return;
      this.elapsed += Math.min(dt, 0.5);      // 백그라운드 복귀 시 시간이 튀지 않도록
      this.updateHud();
      if (this.elapsed >= this.limit) this.timeUp();
    },

    pause(show = true) {
      if (!this.running || this.paused) return;
      this.paused = true;
      if (show) CG.UI.openOverlay('pause');
    },
    resume() { this.paused = false; this.lastTs = performance.now(); },

    timeUp() {
      this.running = false;
      this.cat.react('fail', { say: '시간이 다 됐다옹…', sticky: true });
      CG.Audio.play('fail');
      setTimeout(() => CG.UI.showFail({ ch: this.ch, found: this.found.size, total: this.items.length, canContinue: !this.continued }), 900);
    },

    /** 시간 초과 후 이어하기 */
    continueGame() {
      this.continued = true;
      this.limit = this.elapsed + CG.Data.economy.continueSeconds;
      this.running = true; this.paused = false; this.lastTs = performance.now();
      this.cat.idle(); this.cat.say('조금만 더 찾아볼게!');
      this.updateHud();
    },

    finish() {
      this.running = false; this.finished = true;
      const ch = this.ch;
      const time = Math.round(this.elapsed);
      let stars = 1;
      if (time <= ch.star2) stars = 2;
      if (time <= ch.star3 && this.hintsUsed <= ch.maxHints3) stars = 3;
      const timeBonus = Math.max(0, Math.round(ch.time - this.elapsed)) * 10;
      const score = this.score + timeBonus;
      const coins = 20 + stars * 10;
      CG.Save.addCoins(coins);
      this.updateHud();
      const { first } = CG.Save.recordResult(ch.id, { stars, time, score });
      const unlocked = CG.UI.unlockAfter(ch);
      setTimeout(() => {
        this.cat.react('celebrate', { say: '다 찾았다옹!', sticky: true });
        CG.Audio.play('clear');
      }, 900);
      setTimeout(() => CG.UI.showClear({ ch, stars, time, score, timeBonus, coins: coins + this.comboCoins, hintsUsed: this.hintsUsed, comboMax: this.comboMax, first, unlocked }), 2300);
    },

    /* ---------- HUD ---------- */
    updateHud() {
      const remain = this.limit - this.elapsed;
      const t = $('#hud-timer');
      t.textContent = fmtTime(remain);
      t.classList.toggle('low', remain <= 30 && this.running);
      $('#hud-coins').textContent = CG.Save.data.coins;
      const h = CG.Save.data.hints;
      const hb = $('#btn-hint');
      hb.querySelector('.hint-count').textContent = h > 0 ? h : `💰${CG.Data.economy.hintCoinCost}`;
      hb.classList.toggle('buy', h <= 0);
    },
    updateMeter() {
      const m = this.ch.meter || { label: '진행', icon: '⭐' };
      const pct = Math.round(this.found.size / this.items.length * 100);
      $('#meter-fill').style.width = pct + '%';
      $('#meter-label').textContent = `${m.icon} ${m.label} ${this.found.size}/${this.items.length}`;
    },

    /* ---------- 오버레이 연출 ---------- */
    marker(g, kind) {
      const m = document.createElement('div');
      m.className = 'marker ' + kind;
      m.style.left = g.nx * 100 + '%'; m.style.top = g.ny * 100 + '%';
      m.style.width = Math.max(g.d, 3.5) + '%';
      if (kind === 'found') m.innerHTML = '<span class="check">✔</span>';
      this.ovEl.appendChild(m);
      return m;
    },
    ripple(nx, ny) {
      const d = document.createElement('div');
      d.className = 'ripple'; d.style.left = nx * 100 + '%'; d.style.top = ny * 100 + '%';
      this.ovEl.appendChild(d); setTimeout(() => d.remove(), 500);
    },
    floatText(nx, ny, text, kind) {
      const d = document.createElement('div');
      d.className = 'float-text ' + (kind || ''); d.textContent = text;
      d.style.left = nx * 100 + '%'; d.style.top = ny * 100 + '%';
      d.style.setProperty('--inv', 1 / (this.board ? this.board.z : 1));
      this.ovEl.appendChild(d); setTimeout(() => d.remove(), 1100);
    },
    sparkle(nx, ny) {
      for (let i = 0; i < 8; i++) {
        const s = document.createElement('div');
        s.className = 'spark'; s.textContent = ['✦', '★', '✧', '♥'][i % 4];
        s.style.left = nx * 100 + '%'; s.style.top = ny * 100 + '%';
        const ang = (i / 8) * Math.PI * 2;
        s.style.setProperty('--dx', Math.cos(ang) * 46 + 'px');
        s.style.setProperty('--dy', Math.sin(ang) * 46 + 'px');
        s.style.setProperty('--inv', 1 / (this.board ? this.board.z : 1));
        this.ovEl.appendChild(s); setTimeout(() => s.remove(), 800);
      }
    },
    burst(nx, ny, text) {
      const b = document.createElement('div');
      b.className = 'comic-burst'; b.textContent = text;
      b.style.left = nx * 100 + '%'; b.style.top = ny * 100 + '%';
      b.style.setProperty('--inv', 1 / (this.board ? this.board.z : 1));
      this.ovEl.appendChild(b); setTimeout(() => b.remove(), 1200);
    },
    puff(nx, ny) {
      const p = document.createElement('div');
      p.className = 'flour-puff';
      p.style.left = nx * 100 + '%'; p.style.top = ny * 100 + '%';
      p.innerHTML = '<i></i><i></i><i></i><i></i><i></i>';
      this.ovEl.appendChild(p); setTimeout(() => p.remove(), 1400);
    },
    banner(text) {
      const b = $('#combo-banner');
      b.textContent = text;
      b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
    },
    flyToCat(it, cx, cy) {
      const target = this.cat.el.getBoundingClientRect();
      const host = this.el.getBoundingClientRect();
      const f = document.createElement('div');
      f.className = 'fly-icon';
      f.innerHTML = CG.itemIcon(this.ch, it, 48);
      f.style.left = (cx - host.left - 24) + 'px'; f.style.top = (cy - host.top - 24) + 'px';
      this.flyLayer.appendChild(f);
      const dx = target.left + target.width / 2 - cx, dy = target.top + target.height * 0.45 - cy;
      const anim = f.animate([
        { transform: 'translate(0,0) scale(1)', opacity: 1 },
        { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 80}px) scale(1.25)`, opacity: 1, offset: 0.5 },
        { transform: `translate(${dx}px, ${dy}px) scale(.3)`, opacity: 0.2 },
      ], { duration: 650, easing: 'cubic-bezier(.5,0,.5,1)' });
      anim.onfinish = () => f.remove();
    },

    drawDebug() {
      for (const it of this.items) {
        if (this.ch.type === 'svg') {
          const g = this.geom(it);
          const d = document.createElement('div');
          d.className = 'debug-hit';
          d.style.left = g.nx * 100 + '%'; d.style.top = g.ny * 100 + '%'; d.style.width = (it.s * 1.1) / this.sw * 100 + '%';
          d.textContent = it.name;
          this.ovEl.appendChild(d);
        } else {
          for (const b of it.boxes) {
            const d = document.createElement('div');
            d.className = 'debug-box';
            Object.assign(d.style, { left: b[0] + '%', top: b[1] + '%', width: (b[2] - b[0]) + '%', height: (b[3] - b[1]) + '%' });
            d.textContent = it.name;
            this.ovEl.appendChild(d);
          }
        }
      }
    },
  };

  CG.Game = Game;
})();
