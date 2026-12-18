/*
 * UIManager - 화면 전환과 팝업(오버레이)을 담당합니다.
 * 화면: title, world, chapters, story, game, collection
 * 팝업: pause, clear, fail, settings, ad, confirm
 */
window.CG = window.CG || {};

(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const starStr = (n, max = 3) => '★'.repeat(n) + '☆'.repeat(max - n);

  const UI = {
    current: null,
    world: 'home',

    init() {
      this.titleCat = new CG.CatController($('#title-cat'), { mood: 'normal' });
      this.storyCat = new CG.CatController($('#story-cat'));
      this.resultCat = new CG.CatController($('#fail-cat'));

      // 공통: data-go 버튼은 해당 화면으로 이동
      document.addEventListener('click', (e) => {
        const b = e.target.closest('[data-go]');
        if (b) { CG.Audio.play('click'); this.show(b.dataset.go); }
        const a = e.target.closest('[data-act]');
        if (a) { CG.Audio.play('click'); this.act(a.dataset.act, a); }
      });

      // 첫 터치 시 오디오 시작 (브라우저 정책)
      const unlock = () => { CG.Audio.unlock(); CG.Audio.refreshBgm(); };
      document.addEventListener('pointerdown', unlock, { once: true });

      // 앱이 백그라운드로 가면 자동 일시정지 + 소리 정지
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          CG.Audio.suspend();
          if (this.current === 'game') CG.Game.pause(true);
        } else CG.Audio.resume();
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && this.current === 'game') {
          if (this.openOv === 'pause') { this.closeOverlay(); CG.Game.resume(); }
          else if (!this.openOv) CG.Game.pause(true);
        }
      });

      $('#btn-pause').addEventListener('click', () => { CG.Audio.play('click'); CG.Game.pause(true); });
      this.show('title');
    },

    /* ---------- 화면 전환 ---------- */
    show(name) {
      $$('.screen').forEach(s => s.classList.toggle('active', s.id === 'screen-' + name));
      this.closeOverlay();
      this.current = name;
      const fn = this['render_' + name];
      if (fn) fn.call(this);
    },

    act(name, el) {
      const G = CG.Game;
      switch (name) {
        case 'world': this.world = el.dataset.world; this.show('chapters'); break;
        case 'chapter': this.openStory(el.dataset.ch); break;
        case 'start-game': this.startGame(this.storyCh); break;
        case 'resume': this.closeOverlay(); G.resume(); break;
        case 'restart': this.closeOverlay(); this.startGame(G.ch); break;
        case 'to-chapters': G.running = false; this.world = G.ch ? G.ch.world : this.world; this.show('chapters'); break;
        case 'next': {
          const next = this.nextChapter(G.ch);
          if (next && CG.Save.isUnlocked(next.id)) this.openStory(next.id); else this.show('chapters');
          break;
        }
        case 'continue-coin': {
          if (CG.Save.spendCoins(CG.Data.economy.continueCoinCost)) { this.closeOverlay(); G.continueGame(); }
          else this.toast('코인이 부족해요!');
          break;
        }
        case 'continue-ad': this.watchAd('continue'); break;
        case 'double-ad': this.watchAd('double'); break;
        case 'settings': this.openOverlay('settings'); break;
        case 'close-settings':
          this.closeOverlay();
          if (this.current === 'game' && G.running) this.openOverlay('pause');
          break;
        case 'toggle': {
          const k = el.dataset.key;
          CG.Save.setSetting(k, !CG.Save.data.settings[k]);
          if (k === 'bgm') CG.Audio.refreshBgm();
          this.render_settings();
          break;
        }
        case 'reset-ask': $('#reset-confirm').hidden = false; break;
        case 'reset-no': $('#reset-confirm').hidden = true; break;
        case 'reset-yes':
          CG.Save.reset(); $('#reset-confirm').hidden = true;
          this.toast('처음부터 다시 시작해요!'); this.render_settings(); this.show('title');
          break;
        case 'collection-tab': this.colTab = el.dataset.ch; this.render_collection(); break;
        case 'col-item': this.toast(el.dataset.say || '아직 못 찾았어요'); break;
        case 'skip-story': this.startGame(this.storyCh); break;
      }
    },

    /* ---------- 타이틀 ---------- */
    render_title() {
      const sv = CG.Save.data;
      $('#title-stars').textContent = CG.Save.totalStars();
      $('#title-coins').textContent = sv.coins;
      this.titleCat.setMood('normal');
      this.titleCat.react('happy', { sticky: true });
      clearTimeout(this._titleT);
      this._titleT = setTimeout(() => { this.titleCat.idle(); this.titleCat.say('오늘은 무슨 일이 생길까옹?', 3000); }, 1600);
    },

    /* ---------- 월드 선택 ---------- */
    render_world() {
      $('#world-list').innerHTML = CG.Data.worlds.map(w => {
        const chs = CG.Data.chaptersOf(w.id);
        const open = chs.some(c => CG.Save.isUnlocked(c.id));
        const stars = chs.reduce((a, c) => a + ((CG.Save.result(c.id) || {}).stars || 0), 0);
        return `<button class="world-card ${open ? '' : 'locked'}" ${open ? `data-act="world" data-world="${w.id}"` : 'disabled'}>
          <span class="world-emoji">${open ? w.emoji : '🔒'}</span>
          <span class="world-text"><b>${w.name}</b><small>${open ? w.desc : '챕터 1을 클리어하면 열려요'}</small></span>
          <span class="world-stars">★ ${stars}/${chs.length * 3}</span>
        </button>`;
      }).join('');
    },

    /* ---------- 챕터 선택 ---------- */
    render_chapters() {
      const w = CG.Data.worlds.find(x => x.id === this.world);
      $('#chapters-title').textContent = w.name;
      const chs = CG.Data.chaptersOf(this.world);
      $('#chapter-list').innerHTML = chs.map(c => {
        const open = CG.Save.isUnlocked(c.id);
        const r = CG.Save.result(c.id);
        let thumb;
        if (c.type === 'image') thumb = `<img src="${c.img}" alt="">`;
        else { const m = CG.sceneMarkup(c.scene); thumb = `<svg viewBox="0 0 ${m.w} ${m.h}" preserveAspectRatio="xMidYMid slice">${m.back}${m.front}</svg>`; }
        return `<button class="chapter-card ${open ? '' : 'locked'}" ${open ? `data-act="chapter" data-ch="${c.id}"` : 'disabled'}>
          <span class="ch-thumb">${thumb}${open ? '' : '<span class="lock">🔒</span>'}</span>
          <span class="ch-info">
            <small>${c.world === 'home' ? 'CHAPTER ' + c.no : 'BONUS ' + c.no}</small>
            <b>${c.title}</b>
            <span class="ch-stars">${starStr(r ? r.stars : 0)}</span>
            <span class="ch-best">${r ? `최고 기록 ${CG.fmtTime(r.bestTime)} · ${r.bestScore}점` : (open ? '찾을 것 ' + c.items.length + '개' : '이전 챕터를 클리어하세요')}</span>
          </span>
        </button>`;
      }).join('');
    },

    /* ---------- 스토리 ---------- */
    openStory(chId) {
      const ch = CG.Data.getChapter(chId);
      this.storyCh = ch;
      this.show('story');
      $('#story-chapter').textContent = ch.world === 'home' ? `CHAPTER ${ch.no}` : `BONUS ${ch.no}`;
      $('#story-title').textContent = ch.title;
      const sc = ch.type === 'svg' ? CG.sceneMarkup(ch.scene) : null;
      $('#story-art').innerHTML = sc
        ? `<svg viewBox="0 0 ${sc.w} ${sc.h}" preserveAspectRatio="xMidYMid slice">${sc.back}${sc.front}</svg>`
        : `<img src="${ch.img}" alt="">`;
      $('#story-items').innerHTML = ch.items.map(it => `<span class="mini-chip">${CG.itemIcon(ch, it, 28)}</span>`).join('');
      this.storyCat.setMood(ch.catMood || 'normal');
      this.storyCat.setFat(0); this.storyCat.setFloured(false);
      const lines = $('#story-lines'); lines.innerHTML = '';
      clearTimeout(this._storyT);
      const btn = $('#story-start'); btn.classList.remove('ready');
      ch.intro.forEach((t, i) => {
        this._storyT = setTimeout(() => {
          const p = document.createElement('p'); p.textContent = t; lines.appendChild(p);
          if (i === 0) this.storyCat.react('walk');
          if (i === 1) this.storyCat.react(ch.catMood === 'hunter' ? 'hunt' : ch.catMood === 'naughty' ? 'push' : 'surprise');
          if (i === ch.intro.length - 1) { this.storyCat.react('happy'); btn.classList.add('ready'); }
        }, 350 + i * 900);
      });
    },

    startGame(ch) {
      if (!ch) return;
      this.show('game');
      CG.Game.start(ch, { seed: CG.forcedSeed });
      if (!CG.Save.data.tutorialSeen) {
        CG.Save.data.tutorialSeen = true; CG.Save.save();
        this.toast('그림을 터치해 물건을 찾아요! 두 손가락(또는 휠)으로 확대할 수 있어요', 4200);
      }
    },

    /* ---------- 결과 ---------- */
    nextChapter(ch) {
      if (!ch) return null;
      return CG.Data.chaptersOf(ch.world).find(c => c.no === ch.no + 1) || null;
    },
    /** 클리어 후 다음 챕터 열기. 새로 열린 챕터 제목 목록을 돌려줌 */
    unlockAfter(ch) {
      const opened = [];
      const tryOpen = (c) => { if (c && !CG.Save.isUnlocked(c.id)) { CG.Save.unlock(c.id); opened.push(c.title); } };
      tryOpen(this.nextChapter(ch));
      if (ch.id === 'ch1') tryOpen(CG.Data.getChapter('g1'));
      return opened;
    },

    showClear(r) {
      this.lastResult = r;
      const next = this.nextChapter(r.ch);
      $('#clear-label').textContent = (r.ch.world === 'home' ? `CHAPTER ${r.ch.no}` : `BONUS ${r.ch.no}`) + ' CLEAR!';
      $('#clear-img').src = r.ch.outro.img;
      $('#clear-text').textContent = r.ch.outro.text;
      $$('#clear-stars .st').forEach((s, i) => {
        s.classList.remove('on');
        if (i < r.stars) setTimeout(() => { s.classList.add('on'); CG.Audio.play('star'); }, 500 + i * 420);
      });
      $('#clear-stats').innerHTML = `
        <div><span>⏱ 시간</span><b>${CG.fmtTime(r.time)}</b></div>
        <div><span>💡 힌트 사용</span><b>${r.hintsUsed}개</b></div>
        <div><span>🔥 최고 콤보</span><b>x${r.comboMax}</b></div>
        <div><span>⭐ 점수</span><b>${r.score} <small>(시간 보너스 +${r.timeBonus})</small></b></div>
        <div class="coin-row"><span>💰 획득 코인</span><b>+${r.coins}</b></div>`;
      $('#clear-guide').textContent = r.stars < 3
        ? `별 2개: ${CG.fmtTime(r.ch.star2)} 안에 / 별 3개: ${CG.fmtTime(r.ch.star3)} 안에 + 힌트 ${r.ch.maxHints3}개 이하`
        : '완벽해요! 별 3개 달성!';
      $('#clear-unlock').textContent = r.unlocked.length ? `🔓 새로 열림: ${r.unlocked.join(', ')}` : '';
      $('#btn-next').hidden = !(next && CG.Save.isUnlocked(next.id));
      $('#btn-double-ad').hidden = !CG.Ads.available;
      this.openOverlay('clear');
    },

    showFail(info) {
      const eco = CG.Data.economy;
      $('#fail-text').textContent = `${info.total}개 중 ${info.found}개를 찾았어요.`;
      const canCoin = info.canContinue && CG.Save.data.coins >= eco.continueCoinCost;
      const btn = $('#btn-continue-coin');
      btn.hidden = !info.canContinue;
      btn.disabled = !canCoin;
      btn.textContent = `💰${eco.continueCoinCost} 쓰고 +${eco.continueSeconds}초 더하기${canCoin ? '' : ' (코인 부족)'}`;
      $('#btn-continue-ad').hidden = !(info.canContinue && CG.Ads.available);
      this.resultCat.setMood('normal');
      this.resultCat.react('fail', { sticky: true });
      this.openOverlay('fail');
    },

    async watchAd(kind) {
      const ok = await CG.Ads.showRewarded(kind);
      if (!ok) { this.toast('광고를 불러오지 못했어요. 게임은 계속할 수 있어요.'); return; }
      if (kind === 'continue') { this.closeOverlay(); CG.Game.continueGame(); }
      if (kind === 'hint') { CG.Save.setHints(CG.Save.data.hints + 1); CG.Game.updateHud(); this.closeOverlay(); this.toast('힌트 +1!'); }
      if (kind === 'double' && this.lastResult) { CG.Save.addCoins(this.lastResult.coins); $('#btn-double-ad').hidden = true; this.toast(`코인 +${this.lastResult.coins} 추가!`); }
    },
    offerAd(kind) {
      if (!CG.Ads.available) return;
      CG.Game.pause(false);
      this.adKind = kind;
      this.openOverlay('ad');
    },

    /* ---------- 도감 ---------- */
    render_collection() {
      const chs = CG.Data.chapters;
      this.colTab = this.colTab || chs[0].id;
      const total = chs.reduce((a, c) => a + c.items.length, 0);
      const got = chs.reduce((a, c) => a + c.items.filter(it => CG.Save.data.collection[it.key]).length, 0);
      $('#col-progress').textContent = `${got} / ${total}`;
      $('#col-tabs').innerHTML = chs.map(c => `<button class="tab ${c.id === this.colTab ? 'on' : ''}" data-act="collection-tab" data-ch="${c.id}">${c.world === 'home' ? 'CH' + c.no : '보너스' + c.no}</button>`).join('');
      const ch = CG.Data.getChapter(this.colTab);
      $('#col-chapter').textContent = ch.title;
      $('#col-grid').innerHTML = ch.items.map(it => {
        const has = CG.Save.data.collection[it.key];
        return `<button class="col-item ${has ? 'has' : ''}" data-act="col-item" data-say="${has ? `${it.name}: “${it.say}”` : ''}">
          <span class="col-icon">${has ? CG.itemIcon(ch, it, 52) : '?'}</span>
          <span class="col-name">${has ? it.name : '???'}</span></button>`;
      }).join('');
    },

    /* ---------- 설정 ---------- */
    render_settings() {
      const st = CG.Save.data.settings;
      $$('#ov-settings [data-key]').forEach(b => {
        const on = !!st[b.dataset.key];
        b.classList.toggle('on', on);
        b.querySelector('.tg-state').textContent = on ? 'ON' : 'OFF';
      });
      $('#reset-confirm').hidden = true;
      $('#ads-status').textContent = CG.Ads.available ? '광고: 연결됨' : '광고: 사용 안 함 (광고 SDK 미연결)';
    },

    /* ---------- 오버레이 ---------- */
    openOverlay(name) {
      $$('.overlay').forEach(o => o.classList.toggle('show', o.id === 'ov-' + name));
      this.openOv = name;
      if (name === 'settings') this.render_settings();
    },
    closeOverlay() {
      $$('.overlay').forEach(o => o.classList.remove('show'));
      this.openOv = null;
    },

    toast(msg, ms = 2200) {
      const t = $('#toast');
      t.textContent = msg;
      t.classList.add('show');
      clearTimeout(this._toastT);
      this._toastT = setTimeout(() => t.classList.remove('show'), ms);
    },
  };

  CG.UI = UI;
})();
