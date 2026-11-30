var APP_BUILD = '1.0.0';
var PREFIX = 'kilometrowka-pwa:';
var CACHE_NAME = PREFIX + APP_BUILD;

var CORE_ASSETS = [
  './',
  'index.html',
  'manifest.json',
  'icon.svg',
  'icon-180.png',
  'icon-192.png',
  'icon-512.png'
];

var CDN_LIBS = [
  'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js',
  'https://cdn.jsdelivr.net/npm/exifr@7/dist/lite.umd.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'
];

function isCacheableExternal(url) {
  return CDN_LIBS.indexOf(url) !== -1 ||
    url.indexOf('https://cdn.jsdelivr.net/npm/tesseract.js') === 0 ||
    url.indexOf('https://tessdata.projectnaptha.com/') === 0;
}

self.addEventListener('install', function(event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function(cache) {
      var corePromises = CORE_ASSETS.map(function(path) {
        return cache.add(new Request(path, { cache: 'reload' }));
      });
      var libPromises = CDN_LIBS.map(function(url) {
        return cache.add(url).catch(function() { return null; });
      });
      return Promise.all(corePromises.concat(libPromises));
    }).then(function() {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(
        keys.filter(function(k) {
          return k.indexOf(PREFIX) === 0 && k !== CACHE_NAME;
        }).map(function(k) {
          return caches.delete(k);
        })
      );
    }).then(function() {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function(event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var urlObj = new URL(req.url);
  var isSameOrigin = urlObj.origin === self.location.origin;
  if (!isSameOrigin && !isCacheableExternal(req.url)) return;

  // Never serve cached sw.js when checking for updates
  if (isSameOrigin && urlObj.pathname.endsWith('/sw.js')) return;

  event.respondWith(
    caches.open(CACHE_NAME).then(function(cache) {
      return cache.match(req, { ignoreSearch: isSameOrigin }).then(function(cached) {
        var networkFetch = fetch(req).then(function(res) {
          if (res && (res.ok || res.type === 'opaque') && !res.redirected) {
            cache.put(req, res.clone());
          }
          return res;
        }).catch(function() {
          return cached || Response.error();
        });

        if (cached) {
          if (isSameOrigin) {
            event.waitUntil(networkFetch);
          }
          return cached;
        }
        return networkFetch;
      });
    })
  );
});
