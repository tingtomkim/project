/*
 * SaveManager - 서버 없이 기기(localStorage)에 진행 상황을 저장합니다.
 * 앱(브라우저)을 껐다 켜도 유지됩니다.
 */
window.CG = window.CG || {};

CG.Save = (function () {
  const KEY = 'catday_save_v1';

  function defaults() {
    const eco = CG.Data.economy;
    return {
      version: 1,
      coins: eco.startCoins,
      hints: eco.startHints,
      unlocked: { ch1: true, g1: false },   // 열린 챕터
      results: {},                          // { ch1: { stars, bestTime, bestScore, clears } }
      collection: {},                       // { tuna: true, ... } 도감
      settings: { sfx: true, bgm: true, vibrate: true },
      tutorialSeen: false,
    };
  }

  let data = null;

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      data = raw ? Object.assign(defaults(), JSON.parse(raw)) : defaults();
      data.settings = Object.assign(defaults().settings, data.settings || {});
    } catch (e) {
      console.warn('[Save] 불러오기 실패, 새로 시작합니다.', e);
      data = defaults();
    }
    return data;
  }

  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); }
    catch (e) { console.warn('[Save] 저장 실패', e); }
  }

  return {
    load,
    get data() { return data || load(); },
    save: persist,
    reset() { data = defaults(); persist(); },

    isUnlocked(id) { return !!CG.Data.unlockAll || !!this.data.unlocked[id]; },
    unlock(id) { if (id) { this.data.unlocked[id] = true; persist(); } },

    addCoins(n) { this.data.coins = Math.max(0, this.data.coins + n); persist(); },
    spendCoins(n) {
      if (this.data.coins < n) return false;
      this.data.coins -= n; persist(); return true;
    },
    setHints(n) { this.data.hints = Math.max(0, n); persist(); },

    collect(key) {
      if (!this.data.collection[key]) { this.data.collection[key] = true; persist(); return true; }
      return false;
    },

    recordResult(chId, { stars, time, score }) {
      const r = this.data.results[chId] || { stars: 0, bestTime: null, bestScore: 0, clears: 0 };
      const first = r.clears === 0;
      r.stars = Math.max(r.stars, stars);
      r.bestTime = r.bestTime == null ? time : Math.min(r.bestTime, time);
      r.bestScore = Math.max(r.bestScore, score);
      r.clears += 1;
      this.data.results[chId] = r;
      persist();
      return { first, record: r };
    },
    result(chId) { return this.data.results[chId] || null; },
    totalStars() { return Object.values(this.data.results).reduce((a, r) => a + (r.stars || 0), 0); },

    setSetting(k, v) { this.data.settings[k] = v; persist(); },
  };
})();
