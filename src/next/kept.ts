// Pictures this browser keeps, up to the size set for it. The work is in the service worker; this starts it and says how much.
import { mebibyte } from '#lib/media/kept-pictures.js';

/** Only over a secure connection. Without one a browser keeps no pictures from Coast at all. */
export const keepsPictures = () => typeof navigator !== 'undefined' && 'serviceWorker' in navigator && isSecureContext;

export async function keepPictures(who: string, limit: number) {
  if (!keepsPictures()) return;
  try {
    const { active } = await navigator.serviceWorker.register('/service-worker.js').then(() => navigator.serviceWorker.ready);
    active?.postMessage({ who, limit: limit * mebibyte });
  } catch { /* A browser that will not keep them fetches them again. */ }
}
