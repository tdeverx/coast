/// <reference lib="webworker" />
import { createKeptPictures, isKept } from '#lib/media/kept-pictures.js';

// It keeps pictures and nothing else. Every other request goes its own way, as if this were not here.
const worker = self as unknown as ServiceWorkerGlobalScope;
const name = 'coast-pictures';
const pictures = createKeptPictures({ store: () => caches.open(name) });
// Read before the first picture asks, which comes a moment after the page.
void pictures.ready();
/** Signing out and clearing the saved pictures empty it, whichever page or interface they are pressed in. */
const empties = (request: Request, { pathname }: URL) => request.method === 'POST' && pathname === '/logout' || request.method === 'DELETE' && pathname === '/api/v1/settings/pictures';

type Route = { condition: { urlPattern: string } | { requestMode: string; requestMethod: string }; source: string };
worker.addEventListener('install', event => {
  void worker.skipWaiting();
  // A browser that knows it takes films and the app's own files past this without waking it up, and a page never waits for it: it only wakes up beside it.
  const routes = (event as unknown as { addRoutes?: (routes: Route[]) => Promise<void> });
  event.waitUntil(Promise.resolve(routes.addRoutes?.([
    ...['/_app/*', '/api/v1/playback/*'].map(urlPattern => ({ condition: { urlPattern }, source: 'network' })),
    { condition: { requestMode: 'navigate', requestMethod: 'GET' }, source: 'race-network-and-fetch-handler' }
  ])).catch(() => {}));
});
worker.addEventListener('activate', event => event.waitUntil(worker.clients.claim()));
worker.addEventListener('fetch', event => {
  const { request } = event;
  if (empties(request, new URL(request.url))) event.waitUntil(pictures.empty().catch(() => {}));
  else if (isKept(request, worker.location.origin)) event.respondWith(pictures.answer(request, work => event.waitUntil(work)));
});
worker.addEventListener('message', event => {
  const said = event.data as { limit?: unknown; who?: unknown } | null;
  if (typeof said?.limit === 'number' && typeof said.who === 'string') event.waitUntil(pictures.set({ limit: said.limit, who: said.who }).catch(() => {}));
});
