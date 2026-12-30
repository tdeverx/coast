// How someone gets into Coast and where they are signed in, as Coast keeps it. What decides who gets in asks who they are first, once in ten minutes.
import { browserSupportsWebAuthn, startAuthentication, startRegistration } from '@simplewebauthn/browser';
import type { NoteContent } from 'coastal';
import { page } from '$app/state';
import { api, message, refreshRouteDependencies } from '#lib/ui/client.js';
import { codeOf, shut, type Options } from '../../keys';
import { told } from '../../notes/told';
import { inside, moment, type View } from './safe';

type Answer = { security?: View; codes?: string[]; token?: string | null; changePassword?: boolean };

class Security {
  #who = '';
  view = $state.raw<View>();
  failed = $state('');
  /** What is on its way, by the name of the line it is on. */
  busy = $state('');
  /** What waits until it is certain who this is. */
  asks = $state.raw<() => unknown>();
  /** Recovery codes nobody saw yet. They are only handed over once. */
  codes = $state.raw<string[]>();
  /** Someone else was in with the password, so Security asks for a new one. */
  stolen = $state(false);
  /** A device that shows a code and wants in, with the code out of the address, or none for whoever types it. */
  lets = $state.raw<{ code: string }>();
  readonly browser = browserSupportsWebAuthn();

  /** `who` looks. Someone else gets nothing of what was here. */
  read = async (who = this.#who) => {
    if (who !== this.#who) { this.#who = who; this.view = undefined; this.asks = undefined; this.codes = undefined; }
    this.failed = '';
    try { const { security } = await api<Answer>('security', undefined, 'GET'); if (who === this.#who) this.view = security; } catch (cause) { this.failed = message(cause); }
  };
  /** Does it and takes how things stand after. Throws, for a form that says it itself. */
  send = async (path: string, body: object = {}, method = 'POST') => {
    const who = this.#who, answer = await api<Answer>(`security/${path}`, method === 'DELETE' ? undefined : body, method);
    if (who === this.#who) { if (answer.security) this.view = answer.security; if (answer.codes) this.codes = answer.codes; }
    return answer;
  };
  /** Goes on at once when they said who they are a moment ago, and asks first otherwise. */
  prove = (run: () => unknown) => { if (this.view?.provedUntil && new Date(this.view.provedUntil) > new Date()) void run(); else this.asks = run; };
  /** The server looks at its own clock, so it can still say no. */
  unproved = (cause: unknown, run: () => unknown) => { if (codeOf(cause) !== 'proof_required') return false; this.asks = run; return true; };
  /** An admin who came in with a PIN is one again from here on, so everything has to know before it goes on. */
  proved = async () => { const run = this.asks; this.asks = undefined; if (page.data.user?.adminLocked) await refreshRouteDependencies(['session']).catch(() => {}); void run?.(); };

  /** One line at a time. What went wrong is said as a note, because a line has no room for it. */
  does = async (line: string, what: string, run: () => Promise<unknown>): Promise<void> => {
    if (this.busy) return;
    this.busy = line;
    try { await run(); }
    catch (cause) { if (!shut(cause) && !this.unproved(cause, () => this.does(line, what, run))) told.failed(what, cause); }
    finally { this.busy = ''; }
  };
  /** The same, for what only they may do. */
  sure = (line: string, what: string, run: () => Promise<unknown>) => this.prove(() => this.does(line, what, run));

  /** The browser asks for the finger, the face or the PIN itself. */
  touch = async () => {
    const { token, options } = await api<Options<typeof startAuthentication>>('security/prove/passkey', {});
    await this.send('prove/passkey/answer', { token, response: await startAuthentication({ optionsJSON: options }) });
  };
  addPasskey = () => this.sure('add', 'Your passkey', async () => {
    const { token, options } = await api<Options<typeof startRegistration>>('security/passkeys', {});
    await this.send('passkeys/answer', { token, response: await startRegistration({ optionsJSON: options }) });
  });
  /** The link in the letter that asks whether an address is theirs. */
  confirm = async (link: string) => {
    try { await this.send('email/confirm', { link }); told.say({ icon: 'check', tone: 'success', title: 'Your email is confirmed', line: this.view?.email ?? undefined }); }
    catch (cause) { told.say({ icon: 'warning', tone: 'danger', title: 'That link didn’t work', line: message(cause) }); }
  };
  settle = (id: string, mine: boolean) => this.does(id, 'Your answer', async () => { if ((await this.send(`devices/${id}/settle`, { mine })).changePassword && !mine) this.stolen = true; });
  /** The sign-ins nobody vouched for. This one has no say in it while nobody vouched for it either. */
  notes = (onlook?: () => void): NoteContent[] => {
    const all = this.view?.devices ?? [], says = !all.some(({ strange, here }) => strange && here);
    return all.filter(({ strange, here }) => strange && !here).map(({ id, name, seenAt }) => ({
      id: `sign-in-${id}`, title: 'New sign-in', line: says ? `${name}, ${inside(moment(seenAt))}` : 'Answer on a device you used before', icon: 'warning', tone: 'warning', open: onlook,
      actions: says ? [{ text: 'That was me', icon: 'check', tone: 'success', run: () => void this.settle(id, true) }, { text: 'Not me', icon: 'close', tone: 'danger', run: () => void this.settle(id, false) }] : undefined,
    }));
  };
}
export const safe = new Security();
