# 배포
## 1. 혼자 하기: GitHub Pages
`dist/index.html` 이 저장소에 있으므로 push 하면 `.../주사위게임/dist/` 주소로 열린다.

## 2. 온라인 서버: Render 무료 웹 서비스
GitHub Pages 는 실시간 서버를 돌릴 수 없어 따로 필요하다. (아직 배포해 보지 않은 설정)
1. render.com 에서 New → Web Service → 이 저장소 선택
2. Root Directory `주사위게임` · Runtime Node · Build `npm install --omit=dev` · Start `npm start` · 환경 변수 `NODE_VERSION` = `22.23.5` · Instance Free
3. 나온 주소(`https://이름.onrender.com`)를 열면 그대로 온라인까지 된다.
4. GitHub Pages 쪽에서도 쓰려면 `shared/balance.ts` 의 `ONLINE_SERVER` 에 `wss://이름.onrender.com` 을 넣고 `npm run build` 후 push.

무료 서버는 한동안 안 쓰면 잠들어 첫 접속이 느리고, 다시 켜지면 진행 중이던 방은 사라진다(메모리 저장).

## 3. 같은 와이파이
`npm start` 후 화면에 나온 주소로 접속. Windows 방화벽이 물으면 "개인 네트워크"를 허용.
