// What Coast says about something you just did, or that did not work. Only true right now, so it is said and never kept in Activity. Anything in the new interface can call it.
import { lasts, type NoteContent } from 'coastal';
import { api, ApiError, message } from '#lib/ui/client.js';
import { didOf, noteWords, type Did } from './local';
import type { History } from './history.svelte';
import type { Words } from './kinds';

type Undo = () => unknown;
/** What it is about, and a way back if there is one. */
export type About = { title?: string; art?: string; undo?: Undo };

export class Told {
  #history?: Pick<History, 'say' | 'change' | 'leave' | 'joined'>;
  #made = 0;
  /** The history that says it. Whoever makes that hands it over, and nothing when it stops. */
  by(history?: Pick<History, 'say' | 'change' | 'leave' | 'joined'>) { this.#history = history; }

  /** Something worked: saved, changes kept, a link copied. */
  did(what: Did, { undo, ...about }: About = {}) {
    const id = `did ${what} ${++this.#made}`;
    this.#say({ id, ...didOf(what, about), stays: undo ? lasts.undo : lasts.brief, actions: undo && [{ text: 'Undo', icon: 'undo', runs: true, run: () => void this.#back(id, undo) }] });
  }
  /** Something that worked and has words of its own: what was marked, added, started or asked for. With a way back when there is one, and before that something more to say about it. */
  say(words: Words, undo?: Undo, also?: { text: string; run: () => void }) {
    const id = `said ${++this.#made}`;
    this.#say({ id, ...words, stays: undo ? lasts.undo : lasts.brief, actions: undo && [...(also ? [also] : []), { text: 'Undo', icon: 'undo', runs: true, run: () => void this.#back(id, undo) }] });
  }
  /** Something you did that did not. `what` starts the sentence, like "Your rating". */
  failed(what: string, cause?: unknown, again?: () => unknown) {
    // Then nothing works, and that is what there is to say.
    if (cause instanceof ApiError && !cause.status) return this.offline(again);
    const id = `failed ${what}`;
    this.#trouble({ id, ...noteWords.failed(what, cause === undefined ? undefined : message(cause)) }, 'Try again', again, () => ({ id, icon: 'check', tone: 'success', title: `${what} is saved`, stays: lasts.brief }));
  }
  /** Coast does not answer. `again` throws while that is still so. */
  offline(again: () => unknown = () => api('session', undefined, 'GET')) { this.#trouble({ id: 'offline', ...noteWords.offline }, 'Try again', again, () => ({ id: 'offline', ...noteWords.back, stays: lasts.brief })); }
  /** It answers again, by itself. */
  online() { this.#history?.change({ id: 'offline', ...noteWords.back, stays: lasts.brief }); }
  /** In a party, from wherever that was pressed, so its invite asks no longer. */
  joined(party: string) { this.#history?.joined(party); }
  /** The session ran out. */
  signedOut(signIn: () => void) { this.#say({ id: 'signedout', ...noteWords.signedOut, actions: [{ text: 'Sign in', run: signIn }] }); }
  /** Coast was updated while this page was open. */
  newer(reload: () => void = () => location.reload()) { this.#say({ id: 'newer', ...noteWords.newer, actions: [{ text: 'Reload', run: reload }] }); }

  #say(note: NoteContent) { this.#history?.say(note); }
  /** Stays until it is dealt with. While it is tried again it cannot be pressed twice. */
  #trouble(note: NoteContent, text: string, again: (() => unknown) | undefined, then: () => NoteContent) {
    let busy = false;
    const run = async () => {
      if (busy) return;
      busy = true;
      try { if ((await again!()) !== false) this.#history?.change(then()); }
      catch (cause) { if (note.id !== 'offline') this.#history?.change({ ...whole, line: message(cause) }); }
      finally { busy = false; }
    };
    const whole: NoteContent = { ...note, stays: again ? undefined : lasts.read, actions: again && [{ text, run: () => void run() }] };
    this.#say(whole);
  }
  async #back(id: string, undo: Undo) {
    try { await undo(); this.#history?.change({ id, ...noteWords.undone, stays: lasts.brief }); }
    catch (cause) { this.#history?.leave({ id }); this.failed('Your change', cause); }
  }
}
export const told = new Told();
