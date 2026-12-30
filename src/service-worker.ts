/// <reference lib="webworker" />
import { createKeptPictures, isKept } from '#lib/media/kept-pictures.js';
import { createKeptPage, isAway, offlineFor, offlineRoom } from '#lib/offline/kept-page.js';

// It keeps pictures, and the page that says Coast can't be reached. Every other request goes its own way, as if this were not here.
declare const InstallEvent: { prototype: object };
const worker = self as unknown as ServiceWorkerGlobalScope;
const name = 'coast-pictures';
const pictures = createKeptPictures({ store: () => caches.open(name) });
// Read before the first picture asks, which comes a moment after the page.
void pictures.ready();
const page = createKeptPage({ store: () => caches.open('coast-offline') });
/** A page someone opens comes from Coast, always. Only where nothing comes back they get the one that was kept. */
async function opened(request: Request, early: Promise<Response | undefined>): Promise<Response> {
  let response: Response | undefined, failed: unknown;
  try { response = await early ?? await fetch(request); } catch (error) { failed = error; }
  if (response && !isAway(response)) return response;
  if (await page.ready().catch(() => false)) return Response.redirect(offlineFor(new URL(request.url)), 302);
  if (response) return response;
  throw failed;
}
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
worker.addEventListener('activate', event => event.waitUntil(Promise.all([
  worker.clients.claim(),
  // The same for a browser without those routes: it asks for the page while this wakes up.
  'addRoutes' in InstallEvent.prototype ? undefined : worker.registration.navigationPreload?.enable().catch(() => {})
])));
worker.addEventListener('fetch', event => {
  const { request } = event, address = new URL(request.url);
  if (request.method === 'GET' && address.origin === worker.location.origin && address.pathname.startsWith(offlineRoom)) event.respondWith(page.answer(address).then(found => found ?? fetch(request)));
  else if (request.mode === 'navigate' && request.method === 'GET') event.respondWith(opened(request, event.preloadResponse));
  else if (empties(request, address)) event.waitUntil(pictures.empty().catch(() => {}));
  else if (isKept(request, worker.location.origin)) event.respondWith(pictures.answer(request, work => event.waitUntil(work)));
});
worker.addEventListener('message', event => {
  const said = event.data as { limit?: unknown; who?: unknown } | null;
  if (typeof said?.limit === 'number' && typeof said.who === 'string') event.waitUntil(Promise.all([pictures.set({ limit: said.limit, who: said.who }), page.refresh()]).catch(() => {}));
});
