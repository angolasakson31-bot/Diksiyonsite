// Sürümü her içerik güncellemesinde artır — eski önbellek silinir
const CACHE = 'diksipro-v4';
// Sayfa zorunlu: indirilemezse kurulum iptal olur ve eski önbellek korunur
const SAYFA = './index.html';
const ASSETS = ['./manifest.json', './gizlilik.html', './icons/icon-192.png', './icons/icon-512.png'];
// Uygulamanın ana sayfası (scope kökü veya index.html)
const ROOT = new URL('./', self.registration.scope).pathname;
function anaSayfaMi(url){
  const p = new URL(url).pathname;
  return p === ROOT || p === ROOT + 'index.html';
}

self.addEventListener('install', e => {
  self.skipWaiting();
  // Yardımcı dosyalardan biri eksik olsa bile kurulum başarısız olmasın
  e.waitUntil(caches.open(CACHE).then(c => c.add(new Request(SAYFA, {cache: 'reload'}))
    .then(() => Promise.all(ASSETS.map(a => c.add(a).catch(() => {}))))));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('diksipro-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  // Sayfa: önce ağ (güncel içerik), çevrimdışıysa önbellek
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(res => {
        // Yalnızca başarılı ana sayfa yanıtını önbelleğe al (404 vb. sayfalar önbelleği bozmasın)
        const html = (res.headers.get('content-type') || '').indexOf('text/html') !== -1;
        if (res.ok && html && anaSayfaMi(req.url)) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put('./index.html', copy));
        }
        return res;
      }).catch(() => anaSayfaMi(req.url) ? caches.match(SAYFA)
        : caches.match(req, {ignoreSearch: true}).then(r => r || caches.match(SAYFA)))
    );
    return;
  }
  // Diğer dosyalar: önce önbellek, yoksa ağ
  e.respondWith(caches.match(req, {ignoreSearch: true}).then(r => r || fetch(req)));
});
