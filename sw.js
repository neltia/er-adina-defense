const CACHE_NAME = "adina-defense-pwa-v2";
const PRECACHE_URLS = [
  "./manifest.json",
  "./icon-192.svg",
  "./icon-512.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Unity WebGL Build/* 파일(해시 파일명)은 Service Worker가 가로채지 않고
  // 브라우저/UnityCache에 맡겨 구버전 wasm/data 혼합 크래시를 원천 방지합니다.
  if (url.pathname.includes("/Build/")) {
    return;
  }

  // HTML/매니페스트는 항상 네트워크 우선(no-cache)으로 최신 빌드 해시 인덱스를 로드
  if (req.mode === "navigate" || url.pathname.endsWith(".html") || url.pathname.endsWith("manifest.json")) {
    event.respondWith(
      fetch(req, { cache: "no-cache" })
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // 정적 아이콘 등만 캐시 우선
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      });
    })
  );
});
