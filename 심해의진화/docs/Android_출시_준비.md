# Android 출시 준비

지금은 웹 게임입니다. 아래는 앱으로 만들 때의 순서이며, 아직 실행해 보지 않은 계획입니다.

## 1. 앱으로 감싸기 (Capacitor)

준비물: Node.js, Android Studio

```
npm install @capacitor/core @capacitor/cli @capacitor/android
npm run build
npx cap add android
npx cap sync
npx cap open android
```

설정은 `capacitor.config.json` 에 있습니다. `appId` 는 한 번 출시하면 바꿀 수 없으니 먼저 본인 것으로 정하세요.

## 2. 광고

- 자리: `src/services/ads.js` 의 `REVIVE`(게임 오버 후 부활), `BONUS_FEED`(보너스 먹이)
- AdMob 플러그인을 설치한 뒤 `setAdProvider({ hasAds: true, showRewarded: async 자리 => 끝까지 봤는지 })` 를 호출하면 버튼 글자가 "광고 보고 …"로 바뀝니다.
- 지금은 광고 없이 보상을 바로 줍니다.

## 3. 인앱 결제

- 상품 목록: `src/services/shop.js`. 모두 꾸미기와 편의 상품이고 능력치 상품은 없습니다.
- `setShopProvider()` 로 Google Play 결제를 연결합니다. 스킨 그림과 상점 화면은 아직 없습니다.

## 4. 저장을 서버로 옮기기

`src/core/Save.js` 의 `new Save(storage)` 에 `load()` 와 `save(데이터)` 가 있는 객체를 넣으면 LocalStorage 대신 사용합니다. `load()` 는 바로 값을 돌려줘야 하므로, Firebase 데이터는 게임을 켜기 전에 먼저 읽어 두세요.

## 5. 출시 전 확인

- 실제 저사양 휴대폰에서 속도와 터치 확인
- 개인정보처리방침 주소
- 어린이가 주 이용자라면 Google Play 가족 정책과 어린이용 광고 설정 확인
- 앱 아이콘, 스토어 그림, 64비트 AAB 파일
