// What a page has to do for its notes: keep the list, count down, and hand over a new one when something changes.
import type { Snippet } from 'svelte';
import type { NoteContent } from '../../coastal';
import type { Answer, Kind } from './kinds';

const stays = { passes: 4, stays: 6, waits: undefined };
type Own = Pick<NoteContent, 'own'>;

export class Talk {
  notes = $state.raw<NoteContent[]>([]);

  /** The activity: an invite that was sent away without an answer. The pill keeps its clock. */
  waiting = $state.raw<NoteContent>();
  /** The activity that was answered in the pill, so what comes of it is said there too. */
  answered = $state<string>();
  #count = setInterval(() => {
    for (const note of this.notes) if (note.left) this.#change(note.id, { left: note.left - 1 });
    if (this.waiting?.left) this.waiting = { ...this.waiting, left: this.waiting.left - 1 };
  }, 1000);

  note(kind: Kind, own?: Snippet): NoteContent {
    const { note } = kind;
    return {
      ...note, ...(kind.week && { own }), stays: note.done === 0 ? undefined : stays[kind.how],
      open: () => this.leave(this.notes.find(({ id }) => id === note.id) ?? note),
      actions: kind.undo ? [this.#undo(note.id)] : kind.answers?.map((answer, i) => ({ text: answer.text, main: !i, icon: answer.icon, run: () => this.#answer(kind, answer) })),
    };
  }
  say(kind: Kind, own?: Snippet) {
    const note = this.note(kind, own);
    if (note.id === this.waiting?.id) this.waiting = undefined;
    if (note.id === this.answered) this.answered = undefined;
    this.notes = [note, ...this.notes.filter(({ id }) => id !== note.id)];
    if (note.done === 0) this.#work(note.id);
  }
  leave = (note: NoteContent) => { if (note.left && note.id !== this.waiting?.id) this.waiting = note; this.notes = this.notes.filter(({ id }) => id !== note.id); };
  stop() { clearInterval(this.#count); }

  #change(id: string, change: Partial<NoteContent>) { this.notes = this.notes.map((note) => (note.id === id ? { ...note, ...change } : note)); }
  #undo(id: string) { return { text: 'Undo', run: () => this.#change(id, { title: 'Put back', actions: undefined, stays: 2 }) }; }
  #answer(kind: Kind, { then, undo }: Answer) {
    if (this.waiting?.id === kind.note.id) {
      this.answered = kind.note.id;
      // On top, where it was: the pill says the newest three.
      this.notes = this.notes.toSpliced(2, 0, this.waiting);
      this.waiting = undefined;
    }
    this.#change(kind.note.id, { left: undefined, stays: 4, ...then, actions: undo ? [{ text: 'Undo', run: () => this.#change(kind.note.id, this.note(kind)) }] : undefined });
  }
  #work(id: string) {
    const beat = setInterval(() => {
      const note = this.notes.find((one) => one.id === id), done = (note?.done ?? 1) + 1 / 24;
      if (!note || done >= 1) clearInterval(beat);
      if (note) this.#change(id, done < 1 ? { done } : { title: '24 films added', done: undefined, stays: 4, actions: [this.#undo(id)] });
    }, 120);
  }
}
