// 보상형 광고 자리. MVP에는 광고가 없으므로 광고 없이 바로 보상을 줍니다.
// Android 빌드 단계에서 setAdProvider()로 AdMob 같은 실제 제공자를 연결하세요.
// provider.showRewarded(place) → Promise<boolean> (끝까지 봤으면 true)
export const AD_PLACES = { REVIVE: 'revive_after_game_over', BONUS_FEED: 'bonus_feed' };

const freeProvider = { hasAds: false, showRewarded: async () => true };
let provider = freeProvider, adsRemoved = false;
export const setAdProvider = p => { provider = p || freeProvider; };
export const setAdsRemoved = v => { adsRemoved = v; };          // 광고 제거 상품 구매 시 true
export const needsAd = () => provider.hasAds && !adsRemoved;    // 버튼에 '광고 보고'를 붙일지
export async function rewarded(place) { try { return adsRemoved ? true : await provider.showRewarded(place); } catch { return false; } }
