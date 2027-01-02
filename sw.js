// Service Worker — Khoa Cấp cứu (PWA v97.2)
// Quy tắc: KHÔNG bao giờ lưu đệm API (chấm công, lịch trực, thiết bị luôn là dữ liệu thời gian thực)
const CACHE_NAME = 'chamcong-cc-pwa-v308';
const STATIC_ASSETS = [
  './',
  './index.html',
  './css/app1.css?v=98.0',
  './css/app2.css?v=98.0',
  './css/app3.css?v=98.0',
  './css/vanban.css?v=98.0',
  './css/ai.css?v=98.0',
  './js/ui_enhancements.js?v=98.0',
  './vendor/xlsx-0.20.3.js',
  './js/mod_docx.js?v=97.166',
  './js/mod_xeplich.js?v=97.158',
  './js/mod_admin.js?v=97.156',
  './js/mod_thietbi.js?v=98.1',
  './js/mod_hopkhoa.js?v=98.1',
  './js/mod_dashboard.js?v=97.142',
  './js/mod_vanban.js?v=98.1',
  './js/mod_doitruc.js?v=97.7',
  './js/mod_qrbc.js?v=97.124',
  './js/mod_canhan.js?v=97.109',
  './js/mod_trash.js?v=98.0',
  './js/mod_backup.js?v=97.124',
  './js/mod_ai.js?v=97.64',
  './baocaobenh.html',
  './thuchi.html',
  './congcu/chandoan.html',
  './congcu/qd2131.html',
  './congcu/qd3925.html',
  './congcu/qd3892.html',
  './congcu/qd4079.html',
  './congcu/tdkt2026.html',
  './manifest.json',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './quetqr.html',
  './manifest-qr.json',
  './icons/qr-icon.svg',
  './icons/qr-icon-192.png',
  './icons/qr-icon-512.png',
  './icons/qr-icon-maskable-192.png',
  './icons/qr-icon-maskable-512.png',
  './icons/qr-apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  // Tự kích hoạt âm thầm trong nền để dọn cache cũ mà không cần thanh nút "Cập nhật ngay"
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

self.addEventListener('message', (event) => {
  if (event && event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/api') || url.searchParams.has('action')) return;
  // Tệp tài liệu nặng (PDF/DOCX/XLSX/ZIP): luôn tải theo yêu cầu từ mạng / R2, không lưu đệm PWA
  if (/\.(pdf|docx|xlsx|zip)$/i.test(url.pathname)) return;

  // Trang HTML / điều hướng: ưu tiên mạng (Network-First) để luôn nhận bản cập nhật mới nhất ngay khi mở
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

  // Module JS rời (đã có ?v=97.2), biểu tượng & manifest: dùng bản đệm tức thì + cập nhật nền
  if (url.pathname.includes('/js/') || url.pathname.includes('/icons/') || (url.pathname.endsWith('/manifest.json') || url.pathname.endsWith('/manifest-qr.json'))) {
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
