// Service Worker för SWEREF 99 TM PWA
// Hanterar offline-caching av alla nödvändiga resurser

const CACHE_VERSION = '73';
const CACHE_NAME = `sweref99-${CACHE_VERSION}`;
const SKIP_WAITING_MESSAGE = 'SKIP_WAITING';

// Alla resurser som behövs för att appen ska fungera offline
const ASSETS_TO_CACHE = [
	'/',
	'/index.html',
	'/om.html',
	'/stil.css',
	'/copy.svg',
	'/play.svg',
	'/pause.svg',
	'/avg-play.svg',
	'/avg-pause.svg',
	'/share.svg',
	'/share-apple.svg',
	'/share-windows.svg',
	'/countdown.svg',
	'/script.js',
	'/core.js',
	'/proj4.js',
	'/app.webmanifest',
	'/favicon.ico',
	'/icon-192.png',
	'/icon-512.png',
	'/apple-touch-icon.png',
	'/images/splash-320x568-2-portrait.png',
	'/images/splash-320x568-2-landscape.png',
	'/images/splash-360x780-3-portrait.png',
	'/images/splash-360x780-3-landscape.png',
	'/images/splash-375x667-2-portrait.png',
	'/images/splash-375x667-2-landscape.png',
	'/images/splash-375x812-3-portrait.png',
	'/images/splash-375x812-3-landscape.png',
	'/images/splash-390x844-3-portrait.png',
	'/images/splash-390x844-3-landscape.png',
	'/images/splash-393x852-3-portrait.png',
	'/images/splash-393x852-3-landscape.png',
	'/images/splash-402x874-3-portrait.png',
	'/images/splash-402x874-3-landscape.png',
	'/images/splash-414x896-2-portrait.png',
	'/images/splash-414x896-2-landscape.png',
	'/images/splash-414x896-3-portrait.png',
	'/images/splash-414x896-3-landscape.png',
	'/images/splash-420x912-3-portrait.png',
	'/images/splash-420x912-3-landscape.png',
	'/images/splash-428x926-3-portrait.png',
	'/images/splash-428x926-3-landscape.png',
	'/images/splash-430x932-3-portrait.png',
	'/images/splash-430x932-3-landscape.png',
	'/images/splash-440x956-3-portrait.png',
	'/images/splash-440x956-3-landscape.png'
];
const PRECACHED_ASSET_PATHS = new Set(ASSETS_TO_CACHE);

function createTextResponse(message, status) {
	return new Response(message, {
		status,
		statusText: status === 503 ? 'Service Unavailable' : 'Internal Server Error',
		headers: new Headers({
			'Content-Type': 'text/plain; charset=utf-8'
		})
	});
}

function announceToClients(message) {
	if (!self.clients) {
		return;
	}

	self.clients.matchAll({ includeUncontrolled: true, type: 'window' })
		.then((clients) => {
			clients.forEach((client) => {
				client.postMessage({ type: 'pwa-status', message });
			});
		})
		.catch((error) => {
			console.warn('ServiceWorker: Kunde inte meddela klienter:', error);
		});
}

function shouldHandleRequest(request) {
	if (request.method !== 'GET') {
		return false;
	}

	const url = new URL(request.url);
	return url.protocol === 'http:' || url.protocol === 'https:';
}

function shouldCacheResponse(request) {
	const url = new URL(request.url);
	return url.origin === self.location.origin && PRECACHED_ASSET_PATHS.has(url.pathname);
}

function isNavigationRequest(request) {
	return request.mode === 'navigate';
}

async function getOfflineFallback(request) {
	if (request.headers.get('accept')?.includes('text/html')) {
		const fallbackResponse = await matchCurrentCache('/index.html');
		if (fallbackResponse) {
			return fallbackResponse;
		}
	}

	return createTextResponse('Offline och resurs saknas i cache', 503);
}

async function matchCurrentCache(request, options) {
	const cache = await caches.open(CACHE_NAME);
	return cache.match(request, options);
}

async function cacheResponse(request, response) {
	if (!response.ok || !shouldCacheResponse(request)) {
		return response;
	}

	try {
		const cache = await caches.open(CACHE_NAME);
		await cache.put(request, response.clone());
	} catch (error) {
		console.warn('ServiceWorker: Kunde inte cacha resurs:', error);
	}

	return response;
}

async function cacheNavigationResponse(request, response) {
	if (!response.ok) {
		return response;
	}

	try {
		const cache = await caches.open(CACHE_NAME);
		const canonicalUrl = getCanonicalNavigationUrl(request);
		await cache.put(canonicalUrl.href, response.clone());
	} catch (error) {
		console.warn('ServiceWorker: Kunde inte cacha navigation:', error);
	}

	return response;
}

function getCanonicalNavigationUrl(request) {
	const url = new URL(request.url);
	const pathname = url.pathname === '/' ? '/index.html' : url.pathname;
	return new URL(pathname, self.location.origin);
}

async function handleRequest(request) {
	const cachedResponse = await matchCurrentCache(request);
	if (cachedResponse) {
		return cachedResponse;
	}

	try {
		const response = await fetch(request);
		return cacheResponse(request, response);
	} catch (error) {
		console.error('ServiceWorker: Fetch misslyckades:', error);
		return getOfflineFallback(request);
	}
}

self.addEventListener('message', (event) => {
	if (event.data === SKIP_WAITING_MESSAGE) {
		self.skipWaiting();
	}
});

// Install event - cacha alla resurser
self.addEventListener('install', (event) => {
	event.waitUntil(
		caches.open(CACHE_NAME)
			.then((cache) => {
				console.log('ServiceWorker: Cachar resurser');
				return cache.addAll(ASSETS_TO_CACHE);
			})
			.then(() => {
				announceToClients('Appen är redo för offline-användning.');
				return self.skipWaiting();
			})
			.catch((error) => {
				console.error('ServiceWorker: Install misslyckades:', error);
				throw error;
			})
	);
});

// Activate event - rensa gamla cachar
self.addEventListener('activate', (event) => {
	event.waitUntil(
		caches.keys()
			.then((cacheNames) => {
				return Promise.all(
					cacheNames
						.filter((cacheName) => cacheName !== CACHE_NAME)
						.map((cacheName) => {
							console.log('ServiceWorker: Tar bort gammal cache:', cacheName);
							return caches.delete(cacheName);
						})
				);
			})
			.then(() => {
				announceToClients('Ny version av appen är tillgänglig.');
				return self.clients.claim();
			})
			.catch((error) => {
				console.error('ServiceWorker: Activate misslyckades:', error);
			})
	);
});

// Fetch event - svara från cache först, fallback till nätverk
self.addEventListener('fetch', (event) => {
	if (!shouldHandleRequest(event.request)) {
		return;
	}

	if (isNavigationRequest(event.request)) {
		event.respondWith((async () => {
			try {
				const networkResponse = await fetch(event.request);
				if (networkResponse.ok) {
					return cacheNavigationResponse(event.request, networkResponse);
				}
				console.warn('ServiceWorker: Navigation svarade med felstatus, använder fallback:', networkResponse.status);
			} catch (error) {
				console.warn('ServiceWorker: Navigation nätverk misslyckades, använder cache:', error);
			}

			const canonicalUrl = getCanonicalNavigationUrl(event.request);
			const cachedResponse = await matchCurrentCache(canonicalUrl.href, { ignoreSearch: true });
			if (cachedResponse) {
				return cachedResponse;
			}

			return getOfflineFallback(event.request);
		})());
		return;
	}

	event.respondWith(
		handleRequest(event.request)
			.catch((error) => {
				console.error('ServiceWorker: Cache match misslyckades:', error);
				return createTextResponse('Cache-fel', 500);
			})
	);
});
