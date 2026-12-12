// 오프라인 실행용 서비스워커: 한 번 열면 인터넷 없이도 플레이할 수 있습니다.
const CACHE = 'catday-v1';
const FILES = [
  './', './index.html', './css/style.css', './manifest.webmanifest',
  './js/data/chapters.js', './js/art/items.js', './js/art/scenes.js', './js/save.js', './js/audio.js',
  './js/ads.js', './js/cat.js', './js/game.js', './js/ui.js', './js/main.js',
  './assets/images/ch1_full_cat.png', './assets/images/kitchen_chaos.png',
  './assets/images/laundry_secret.png', './assets/images/good_night.png',
];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', (e) => {
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
