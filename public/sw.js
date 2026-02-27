/**
 * CANN.ON.AI Service Worker - Hardened
 * Provides offline capability, caching, and security enforcement
 */

const CACHE_NAME = 'cannon-ai-v2';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/index.css',
  '/index.tsx'
];

// Security: Only cache same-origin requests
const isSameOrigin = (url) => {
  try {
    const requestUrl = new URL(url);
    return requestUrl.origin === self.location.origin;
  } catch {
    return false;
  }
};

// Security: Validate URL before caching
const isCacheable = (request) => {
  // Only GET requests
  if (request.method !== 'GET') return false;
  
  // Only same-origin
  if (!isSameOrigin(request.url)) return false;
  
  // No sensitive paths
  const url = new URL(request.url);
  const sensitivePaths = ['/api/', '/admin/', '/.env', '/config'];
  if (sensitivePaths.some(path => url.pathname.includes(path))) {
    return false;
  }
  
  return true;
};

// Install event - cache static assets
self.addEventListener('install', (event) => {
  console.log('[SW] Installing...');
  
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('[SW] Caching static assets');
        return cache.addAll(STATIC_ASSETS);
      })
      .catch((err) => {
        console.error('[SW] Cache failed:', err);
      })
  );
  
  self.skipWaiting();
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating...');
  
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames
            .filter((name) => name !== CACHE_NAME)
            .map((name) => {
              console.log('[SW] Deleting old cache:', name);
              return caches.delete(name);
            })
        );
      })
      .then(() => {
        console.log('[SW] Claiming clients');
        return self.clients.claim();
      })
  );
});

// Fetch event - serve from cache or network with security checks
self.addEventListener('fetch', (event) => {
  const { request } = event;
  
  // Security: Skip non-cacheable requests
  if (!isCacheable(request)) {
    return;
  }
  
  // Strategy: Cache First for static assets
  if (isStaticAsset(request)) {
    event.respondWith(cacheFirst(request));
    return;
  }
  
  // Default: Network First with cache fallback
  event.respondWith(networkFirst(request));
});

// Helper functions
function isStaticAsset(request) {
  const staticExtensions = /\.(js|css|png|jpg|jpeg|gif|svg|ico|woff|woff2|ttf|otf|json)$/;
  return staticExtensions.test(request.url);
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  
  if (cached) {
    // Verify cached response integrity
    if (isValidResponse(cached)) {
      return cached;
    }
    // Invalid cached response, delete it
    await cache.delete(request);
  }
  
  try {
    const response = await fetch(request);
    if (response.ok && isValidResponse(response)) {
      // Clone before putting in cache
      cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    console.error('[SW] Fetch failed:', error);
    return new Response('Offline', { 
      status: 503,
      headers: { 'Content-Type': 'text/plain' }
    });
  }
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  
  try {
    const networkResponse = await fetch(request);
    
    if (networkResponse.ok && isValidResponse(networkResponse)) {
      // Update cache with fresh response
      cache.put(request, networkResponse.clone());
    }
    
    return networkResponse;
  } catch (error) {
    console.log('[SW] Network failed, trying cache:', request.url);
    const cached = await cache.match(request);
    
    if (cached && isValidResponse(cached)) {
      return cached;
    }
    
    // Return offline fallback
    return new Response(
      JSON.stringify({ 
        error: 'Offline',
        message: 'You are currently offline. Please check your connection.'
      }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }
}

// Validate response before caching
function isValidResponse(response) {
  // Check for required security headers
  const headers = response.headers;
  
  // Don't cache responses without proper content-type
  const contentType = headers.get('content-type');
  if (!contentType) return false;
  
  // Don't cache error responses
  if (response.status >= 400) return false;
  
  // Check for nosniff header
  if (headers.get('x-content-type-options') !== 'nosniff') {
    // Log but still cache (this is a warning)
    console.warn('[SW] Response missing X-Content-Type-Options');
  }
  
  return true;
}

// Background sync for offline messages
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-messages') {
    event.waitUntil(syncMessages());
  }
});

async function syncMessages() {
  console.log('[SW] Syncing messages...');
  // Implementation would sync queued messages when back online
  // This requires additional logic in the main app
}

// Push notifications with security validation
self.addEventListener('push', (event) => {
  if (!event.data) return;
  
  try {
    const data = event.data.json();
    
    // Validate push data
    if (!data.title || typeof data.title !== 'string') {
      console.error('[SW] Invalid push notification: missing title');
      return;
    }
    
    // Limit title and body length
    const title = data.title.slice(0, 100);
    const body = (data.body || '').slice(0, 200);
    
    event.waitUntil(
      self.registration.showNotification(title, {
        body: body,
        icon: '/icon-192x192.png',
        badge: '/badge-72x72.png',
        data: data.data,
        requireInteraction: false,
        silent: false,
        // Security: Prevent notification abuse
        tag: data.tag || 'default',
        renotify: false
      })
    );
  } catch (error) {
    console.error('[SW] Push notification error:', error);
  }
});

// Notification click handler
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  
  event.waitUntil(
    self.clients.matchAll({ type: 'window' })
      .then((clientList) => {
        // Focus existing window if open
        for (const client of clientList) {
          if (client.url === '/' && 'focus' in client) {
            return client.focus();
          }
        }
        // Open new window
        if (self.clients.openWindow) {
          return self.clients.openWindow('/');
        }
      })
  );
});

// Message handler from main thread
self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') {
    self.skipWaiting();
  }
  
  // Handle cache clearing requests
  if (event.data === 'clearCache') {
    event.waitUntil(
      caches.delete(CACHE_NAME)
        .then(() => console.log('[SW] Cache cleared'))
    );
  }
});

// Security: Handle fetch errors
self.addEventListener('error', (event) => {
  console.error('[SW] Error:', event.message);
});

console.log('[SW] Hardened Service Worker loaded');
