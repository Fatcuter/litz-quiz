// SPDX-License-Identifier: GPL-3.0-only
const SHELL = 'litz-quiz-v3-shell';
const assets = ['./','./manifest.webmanifest','./LICENSE.txt','./litz-banner.jpg','./stars.jpg','./stars-mobile.jpg',
  './ASSETS-LICENSE.txt','./litz-faces.png','./icons/litz-180.png','./icons/litz-192.png','./icons/litz-512.png'];
const urls = new Set(assets.map(path => new URL(path,self.registration.scope).href));
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    await cache.addAll(assets.map(path => new Request(new URL(path,self.registration.scope), {cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => /^(?:dfy-ttbk|litz-quiz)-v\d+-(shell|data)$/.test(k) && k !== SHELL).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).catch(async () => {
      const cache = await caches.open(SHELL);
      return (await cache.match(req)) || cache.match('./');
    }));
  } else if (urls.has(url.href)) {
    event.respondWith(caches.open(SHELL).then(async cache => (await cache.match(req)) || fetch(req)));
  }
});
