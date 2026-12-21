// 인앱 결제 자리. 아직 판매하지 않으므로 게임 화면에는 나오지 않습니다.
// 모두 꾸미기·편의 상품이며 능력치를 올리는 상품은 넣지 않습니다(밸런스 보호).
export const PRODUCTS = [
  { id: 'remove_ads', type: 'once', name: '광고 제거' },
  { id: 'skin_ichthyosaur_01', type: 'once', name: '특별한 어룡 스킨', group: 'ichthyosaur' },
  { id: 'skin_plesiosaur_01', type: 'once', name: '특별한 수장룡 스킨', group: 'plesiosaur' },
  { id: 'skin_mosasaur_01', type: 'once', name: '특별한 모사사우루스 스킨', group: 'mosasaur' },
  { id: 'deco_pack_01', type: 'once', name: '캐릭터 꾸미기 묶음' },
  { id: 'map_pack_01', type: 'once', name: '추가 바다 묶음' },
];
// provider: { purchase(id) → Promise<boolean>, restore() → Promise<string[]> }
let provider = null;
export const setShopProvider = p => { provider = p; };
export const shopReady = () => !!provider;
export const purchase = id => (provider ? provider.purchase(id) : Promise.resolve(false));
