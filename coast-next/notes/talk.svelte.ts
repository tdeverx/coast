// What a page has to do for its notes: keep the list, count down, and hand over a new one when something changes.
import type { Snippet } from 'svelte';
import { lasts, type NoteContent } from '../../coastal';
import type { Answer, Kind } from './kinds';

const stays = { passes: lasts.undo, stays: lasts.read, waits: undefined };
type Own = Pick<NoteContent, 'own'>;

export class Talk {
  notes = $state.raw<NoteContent[]>([]);

  #count = setInterval(() => {
    for (const note of this.notes) if (note.left) this.#change(note.id, { left: note.left - 1 });
  }, 1000);

  note(kind: Kind, own?: Snippet): NoteContent {
    const { note } = kind;
    return {
      ...note, ...(kind.week && { own }), stays: note.done === 0 ? undefined : stays[kind.how],
      open: () => this.leave(this.notes.find(({ id }) => id === note.id) ?? note),
      actions: kind.undo ? [this.#undo(note.id)] : kind.answers?.map((answer) => ({ text: answer.text, tone: answer.tone, icon: answer.icon, run: () => this.#answer(kind, answer) })),
    };
  }
  say(kind: Kind, own?: Snippet) {
    const note = this.note(kind, own);
    this.notes = [note, ...this.notes.filter(({ id }) => id !== note.id)];
    if (note.done === 0) this.#work(note.id);
  }
  leave = (note: NoteContent) => { this.notes = this.notes.filter(({ id }) => id !== note.id); };
  stop() { clearInterval(this.#count); }

  #change(id: string, change: Partial<NoteContent>) { this.notes = this.notes.map((note) => (note.id === id ? { ...note, ...change } : note)); }
  #undo(id: string) { return { text: 'Undo', icon: 'undo' as const, runs: true, run: () => this.#change(id, { title: 'Put back', actions: undefined, stays: lasts.brief }) }; }
  #answer(kind: Kind, { then, undo }: Answer) {
    this.#change(kind.note.id, { left: undefined, stays: lasts.undo, ...then, actions: undo ? [{ text: 'Undo', icon: 'undo', runs: true, run: () => this.#change(kind.note.id, this.note(kind)) }] : undefined });
  }
  #work(id: string) {
    const beat = setInterval(() => {
      const note = this.notes.find((one) => one.id === id), done = (note?.done ?? 1) + 1 / 24;
      if (!note || done >= 1) clearInterval(beat);
      if (note) this.#change(id, done < 1 ? { done } : { title: '24 films added', done: undefined, stays: lasts.undo, actions: [this.#undo(id)] });
    }, 120);
  }
}
