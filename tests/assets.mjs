import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const root = new URL('../public/', import.meta.url);
const read = name => readFileSync(new URL(name, root), 'utf8');
const scope = 'https://example.org/quiz/';
const events = {};
const cache = new Map();
const removed = [];
const self = {
  registration: { scope },
  location: { origin: new URL(scope).origin },
  addEventListener(type, handler) { events[type] = handler; },
  skipWaiting() {},
  clients: { claim() {} }
};
const caches = {
  keys: () => ['dfy-ttbk-v1-shell', 'dfy-ttbk-v1-data', 'other-app'],
  delete: name => removed.push(name),
  open: () => ({
    addAll(requests) {
      for (const req of requests) {
        assert.ok(req.url.startsWith(scope));
        const path = req.url.slice(scope.length) || 'index.html';
        cache.set(req.url, readFileSync(new URL(path, root)));
      }
    },
    match: req => cache.get(new URL(req.url ?? req, scope).href)
  })
};
runInNewContext(read('sw.js'), { self, caches, URL, Request,
  fetch: async () => { throw Error('offline'); }
});
let work;
for (const type of ['install', 'activate']) {
  events[type]({ waitUntil(promise) { work = promise; } });
  await work;
}
assert.deepEqual(removed.sort(), ['dfy-ttbk-v1-data', 'dfy-ttbk-v1-shell']);
for (const [file, source] of [['ASSETS-LICENSE.txt', '../ASSETS-LICENSE.md'], ['LICENSE.txt', '../LICENSE']]) {
  assert.ok(read('index.html').includes('href="' + file + '"'));
  events.fetch({
    request: { method: 'GET', mode: 'navigate', url: scope + file },
    respondWith(promise) { work = promise; }
  });
  assert.equal((await work).toString().replaceAll('\r\n', '\n'), read(source).replaceAll('\r\n', '\n'));
}
events.fetch({
  request: { method: 'GET', mode: 'navigate', url: scope },
  respondWith(promise) { work = promise; }
});
assert.equal((await work).toString(), read('index.html'));
const manifest = JSON.parse(read('manifest.webmanifest'));
const paths = new Set(manifest.icons.map(icon => icon.src));
for (const [, path] of read('index.html').matchAll(/(?:src="|href="|url\()([\w./-]+)(?:\)|")/g)) paths.add(path);
for (const path of paths) assert.ok(cache.has(new URL(path, scope).href), path);
console.log('PASS offline navigation, resources and cache cleanup');
