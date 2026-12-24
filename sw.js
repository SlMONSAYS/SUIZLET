// Offline support. Online, files always come fresh from the site; offline, the saved copy is used.
const CACHE = 'suizlet-v1';
const FILES = [
  './',
  'css/app.css',
  'fonts/figtree-latin-ext-wght-normal.woff2',
  'fonts/figtree-latin-wght-normal.woff2',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/icon.svg',
  'js/app.js',
  'js/dom.js',
  'js/grading.js',
  'js/icons.js',
  'js/learn-engine.js',
  'js/nav.js',
  'js/parse.js',
  'js/questions.js',
  'js/rich.js',
  'js/samples.js',
  'js/speech.js',
  'js/srs.js',
  'js/store.js',
  'js/text.js',
  'js/ui.js',
  'js/modes/blast.js',
  'js/modes/blocks.js',
  'js/modes/charms.js',
  'js/modes/flashcards.js',
  'js/modes/grid-games.js',
  'js/modes/learn.js',
  'js/modes/match.js',
  'js/modes/picker.js',
  'js/modes/question.js',
  'js/modes/quiz.js',
  'js/modes/review.js',
  'js/modes/shell.js',
  'js/modes/test.js',
  'js/pages/editor.js',
  'js/pages/guide.js',
  'js/pages/home.js',
  'js/pages/import.js',
  'js/pages/library.js',
  'js/pages/print.js',
  'js/pages/set.js',
  'js/pages/shared.js',
  'js/pages/you.js',
  'vendor/preact.js',
  'manifest.webmanifest',
];
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then(async (c) => {
      await Promise.all(FILES.map(async (f) => {
        const r = await fetch(f, { cache: 'no-cache' });
        if (!r.ok) throw new Error(`${f}: ${r.status}`);
        await c.put(f, r);
      }));
      await self.skipWaiting();
    })
  );
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('suizlet-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const saved = () => cache.match(e.request, { ignoreSearch: true }).then((r) => r || (e.request.mode === 'navigate' ? cache.match('./') : undefined));
      const live = fetch(e.request, { cache: 'no-cache' }).then((r) => {
        if (r.ok && r.type === 'basic') {
          const copy = r.clone();
          e.waitUntil(cache.put(e.request.mode === 'navigate' ? './' : e.request, copy));
        }
        return r;
      });
      live.catch(() => {});
      try {
        // On a very slow connection, fall back to the saved copy instead of a blank page.
        const first = await Promise.race([live, new Promise((r) => setTimeout(r, 4000))]);
        if (first && (first.ok || first.type === 'opaqueredirect')) return first;
        return (await saved()) || first || (await live);
      } catch {
        return (await saved()) || Response.error();
      }
    })()
  );
});
