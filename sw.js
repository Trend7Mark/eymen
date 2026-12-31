// ReHa Takip - çevrimdışı önbellek (service worker)
// Uygulama dosyaları (sayfa, görseller, kodlar) önbelleğe alınır, böylece uygulama hızlı açılır.
// Veriler (api/) ve kişisel bilgiler ASLA önbelleğe alınmaz; her zaman sunucudan okunur.

const CACHE = 'reha-takip-v6';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(['./manifest.webmanifest', './icons/icon-192-v2.png']))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/api/')) return; // veriler: sadece ağdan

  // Sayfanın kendisi: önce ağ (yeni sürüm hemen gelsin), internet yoksa önbellek
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          // Sadece başarılı (giriş yapılmış) sayfa önbelleğe alınır; 404 kapısı alınmaz
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put('./', copy));
          }
          return res;
        })
        .catch(() => caches.match('./'))
    );
    return;
  }

  // Kod, stil ve görseller: önce önbellek (dosya adları her sürümde değiştiği için güvenli)
  event.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok && (url.pathname.includes('/assets/') || url.pathname.includes('/icons/'))) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
    )
  );
});
