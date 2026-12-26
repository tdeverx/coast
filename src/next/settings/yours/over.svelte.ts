// Starting over with your own settings, and the way back. Coast hands over what it took away, and only this page has it, so it is gone when the page is.
import { change } from '#lib/ui/client.js';
import { told } from '../../notes/told';

class Over {
  #before = $state.raw<{ who: string; what: Record<string, unknown> }>();
  busy = $state(false);
  /** There is something of theirs to bring back. */
  has = (who: string) => this.#before?.who === who;
  #once = async (what: string, run: () => Promise<void>) => { if (this.busy) return; this.busy = true; try { await run(); } catch (cause) { told.failed(what, cause, run); } finally { this.busy = false; } };
  start = (who: string) => this.#once('Starting over', async () => {
    const { preferences: what } = await change<{ preferences: Record<string, unknown> }>('settings/reset', {});
    this.#before = Object.keys(what).length ? { who, what } : undefined;
    told.say({ icon: 'check', tone: 'success', title: 'Everything is as it was at first' });
  });
  back = () => this.#once('Bringing it back', async () => {
    if (!this.#before) return;
    await change('settings/undo-reset', this.#before.what);
    this.#before = undefined;
    told.say({ icon: 'check', tone: 'success', title: 'Your settings are back' });
  });
}
export const over = new Over();
