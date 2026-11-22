//
// sw.js — cache-first service worker. Everything under assets/ and src/
// (plus the shell) is served from Cache Storage once seen, so repeat visits
// and repeat scenes are instant and the game works offline after one run.
//
const CACHE = 'mathalley-assets-v7';
const SHELL = ['index.html', 'sw.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL).catch(() => {})));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  // drop caches from older versions
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
  ).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;

  // media + code: cache-first (assets are immutable per deploy — bump CACHE
  // to invalidate). The shell page itself: network-first so updates land.
  const cacheFirst = /\/(assets|src)\//.test(url.pathname) || url.pathname.endsWith('sw.js');
  if (cacheFirst) {
    // on a miss, refill through BOTH stale layers: the versioned query busts
    // CDN edge copies (Cloudflare caches per full URL and ignores a client's
    // no-cache), and cache:'no-cache' busts the browser's year-long immutable
    // copy — so a CACHE version bump pulls genuinely new bytes. The response
    // is stored under the CLEAN url so lookups keep matching.
    const bust = u => u + (u.includes('?') ? '&' : '?') + 'swv=' + CACHE;
    e.respondWith(
      caches.match(e.request).then(hit => hit ?? fetch(bust(e.request.url), { cache: 'no-cache' }).then(res => {
        if (res.ok) {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
        }
        return res;
      }))
    );
  } else {
    e.respondWith(
      fetch(e.request).then(res => {
        if (res.ok) {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
        }
        return res;
      }).catch(() => caches.match(e.request).then(hit => hit ?? caches.match('index.html')))
    );
  }
});
