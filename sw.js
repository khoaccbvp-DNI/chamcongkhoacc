// Service Worker — Chấm công khoa Cấp cứu (PWA)
// Quy tắc: KHÔNG bao giờ lưu đệm API (chấm công, lịch trực, thiết bị luôn là dữ liệu thời gian thực)
const CACHE_NAME = 'chamcong-cc-pwa-v15';
const STATIC_ASSETS = [
  './',
  './index.html',
  './baocaobenh.html',
  './thuchi.html',
  './manifest.json',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Chỉ xử lý tài nguyên cùng nguồn gốc; bỏ qua hoàn toàn các yêu cầu API & domain bên ngoài
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/api') || url.searchParams.has('action')) return;

  // Trang HTML / điều hướng: ưu tiên mạng (Network-First) để luôn nhận bản cập nhật mới nhất ngay khi mở
  if (url.pathname.endsWith('/congcuddkhoacc.html')) return;
  if (req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html')) {
    const cacheKey = new Request(url.origin + url.pathname);
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(cacheKey, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(cacheKey).then((r) => r || caches.match('./index.html')))
    );
    return;
  }

  // Biểu tượng & manifest: dùng bản đệm trước, đồng thời cập nhật nền
  if (url.pathname.includes('/icons/') || url.pathname.endsWith('/manifest.json')) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const net = fetch(req).then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        }).catch(() => cached);
        return cached || net;
      })
    );
  }
});
