// Coast as an app of its own on this device. Some browsers let a page ask for it, on others someone has to do it by hand.
import { byHand, type Device } from './install';

type Asks = Event & { prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' }> };
declare global { interface Window { /** Kept by app.html: a browser says it once, and maybe before anything else is here. */ coastInstall?: Asks } }
/** The one this page is on. */
export const here = (): Device => ({
  agent: navigator.userAgent, fingers: navigator.maxTouchPoints,
  standalone: matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true,
});

class Install {
  #asks = $state.raw<Asks>();
  constructor() {
    if (typeof window === 'undefined') return;
    this.#asks = window.coastInstall;
    addEventListener('beforeinstallprompt', (event) => { this.#asks = event as Asks; });
    addEventListener('appinstalled', () => { this.#asks = undefined; });
  }
  /** Nothing where it is one already, or where the browser knows no apps. */
  get way(): 'asks' | 'home' | 'dock' | undefined { return this.#asks ? 'asks' : typeof window === 'undefined' ? undefined : byHand(here()); }
  /** The browser asks once for each time it said it could. */
  ask = async () => { const asks = this.#asks; this.#asks = undefined; await asks?.prompt(); };
}
export const install = new Install();
