/*
 * AdsManager - 광고 모듈 (게임 핵심 로직과 분리)
 * ─────────────────────────────────────────────
 * 현재는 광고 SDK가 연결되어 있지 않으므로 available = false 입니다.
 * → 게임 화면에 광고 버튼이 아예 나타나지 않습니다. (가짜 광고 없음)
 *
 * 나중에 앱(Android WebView / Capacitor 등)으로 포장해 AdMob을 붙일 때:
 *   1) 네이티브 쪽에서 window.NativeAds = { showRewarded(placement) => Promise<boolean> } 를 제공
 *   2) 아래 config 의 testMode / ID 를 설정
 *   3) 그러면 힌트 +1, 이어하기, 코인 2배 버튼이 자동으로 나타납니다.
 * 보상은 광고 시청 "완료"(Promise 가 true)일 때만 지급됩니다.
 * 어린이 대상 게임이므로 AdMob 설정에서 '아동 대상(TFCD)' / 가족 정책을 반드시 적용하세요.
 */
window.CG = window.CG || {};

CG.Ads = {
  config: {
    testMode: true,
    rewardedId: { test: 'ca-app-pub-3940256099942544/5224354917', live: '' },
    removeAdsPurchased: false,
  },
  get available() {
    return !!(window.NativeAds && typeof window.NativeAds.showRewarded === 'function');
  },
  /** @returns {Promise<boolean>} 시청 완료 시 true */
  async showRewarded(placement) {
    if (!this.available) return false;
    try { return (await window.NativeAds.showRewarded(placement)) === true; }
    catch (e) { console.warn('[Ads] 광고 실패 - 게임은 계속됩니다.', e); return false; }
  },
};
