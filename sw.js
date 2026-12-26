'use strict';
/*
 * Service worker: guarda os arquivos do app para ele abrir sem internet.
 * Estratégia: busca primeiro na rede (sempre a versão mais nova); sem internet, usa a cópia guardada.
 * Os dados NÃO passam por aqui: ficam no IndexedDB e no Google Drive.
 */
const CACHE = 'tripret-v10';
const ARQUIVOS = [
  './', 'index.html', 'estilo.css', 'app.js', 'motor.js', 'armazem.js', 'sync.js', 'relatorio.js', 'config.js', 'voz.js',
  'manifest.webmanifest', 'vendor/echarts.min.js',
  'icones/icone-192.png', 'icones/icone-512.png', 'icones/icone-maskable-192.png', 'icones/icone-maskable-512.png', 'icones/voz-192.png', 'icones/jipe.png',
];

self.addEventListener('install', ev => {
  ev.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', ev => {
  ev.waitUntil(caches.keys()
    .then(chaves => Promise.all(chaves.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', ev => {
  const url = new URL(ev.request.url);
  // Fontes do nome (Google Fonts): guardadas na primeira vez e servidas do cache, para abrir sem internet.
  if (ev.request.method === 'GET' && /^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    ev.respondWith(caches.open(CACHE).then(async cache => (await cache.match(ev.request))
      || fetch(ev.request).then(r => { if (r.ok || r.type === 'opaque') cache.put(ev.request, r.clone()); return r; })));
    return;
  }
  if (ev.request.method !== 'GET' || url.origin !== location.origin) return;   // Google e Drive vão direto à rede
  ev.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // Com internet, sempre a versão mais nova (e o cache é atualizado); sem internet ou rede lenta, a guardada.
    const daRede = fetch(ev.request.url, { cache: 'no-cache' }).then(r => { if (r.ok) cache.put(ev.request, r.clone()); return r; });
    const limite = new Promise(ok => setTimeout(ok, 4000));
    try {
      const r = await Promise.race([daRede, limite]);
      if (r) return r;
    } catch { /* sem rede */ }
    return (await cache.match(ev.request, { ignoreSearch: true })) || daRede.catch(() => Response.error());
  })());
});
