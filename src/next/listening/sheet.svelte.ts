// What the page of an audiobook has that is no book Coast knows. One that is has the page of that book, so this one leads there. No looks in here.
import { untrack } from 'svelte';
import { goto } from '$app/navigation';
import { page } from '$app/state';
import type { BookChoice } from '#lib/audiobooks/link.server.js';
import type { AudiobookAnswer } from '#lib/audiobooks/model.js';
import { change } from '#lib/ui/client.js';
import { Asked } from '../makers/asked.svelte';
import { told } from '../notes/told';
import type { Fill, Spec } from '../page/sheet';
import { under } from '../page/under';
import { plays } from '../plays.svelte';
import { chaptersOf, hears } from './does';
import { audiobookHero } from './words';

export const spoken = (id: string): Fill => (hands) => {
  const asked = new Asked<AudiobookAnswer>(`audiobooks/${id}`), like = new Asked<BookChoice[]>(`audiobooks/${id}/books`);
  $effect(() => { void hands.revision; untrack(() => void asked.load(asked.stage === 'ready')); return asked.stop; });
  $effect(() => like.stop);
  /** One with a book of its own is on its way there. */
  const book = $derived(asked.answer?.workId ? undefined : asked.answer), heard = $derived(plays.ears?.heard(id));
  $effect(() => { const work = asked.answer?.workId; if (work) void goto(`/media/${work}`, { replaceState: true }); });
  let busy = $state(false);
  async function choose(externalId: string) {
    busy = true;
    try { const { workId } = await change<{ workId: string }>(`audiobooks/${id}/book`, { externalId }); await goto(`/media/${workId}`, { replaceState: true }); }
    catch (cause) { told.failed('That book', cause); }
    finally { busy = false; }
  }
  const rows = $derived.by((): Spec[] => (!book ? [] : [
    { key: 'chapters', name: 'To listen to', as: 'lines', groups: chaptersOf(book, hands.can.play) },
    // Which book it is counts for everyone here, so only who runs Coast is asked.
    { key: 'which', name: 'Which book is this?', as: 'lines', ask: () => { if (page.data.user?.role === 'admin') return like.load(); }, groups: [{ label: 'Which book is this?', lines: (like.answer ?? []).map((one) => ({ icon: 'book', label: one.title, line: [one.by, one.year].filter(Boolean).join(', ') || undefined, disabled: busy, onclick: () => void choose(one.externalId) })) }] },
    under(hands, 'book', id),
  ]));
  return {
    get name() { return book?.title; }, lives: 'book',
    get waits() { return book ? undefined : { stage: asked.stage === 'ready' ? 'loading' as const : asked.stage, what: 'audiobook', again: () => void asked.load() }; },
    get top() { return book && [audiobookHero(book)]; }, acts: () => ({ main: book && hands.can.play ? [hears(book, heard)] : [] }), get rows() { return rows; },
  };
};
