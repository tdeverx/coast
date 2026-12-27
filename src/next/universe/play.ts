import type { UniverseTitle } from '#lib/universes/model.js';
import { api } from '#lib/ui/client.js';
import { told } from '../notes/told';
import { plays } from '../plays.svelte';
import type { Detail } from '../title/pages';

/** Plays it from where you are in it. Which episode that is, only the show knows, so it is asked right then. */
export async function playTitle({ item }: UniverseTitle) {
  if (!item) return;
  if (item.kind === 'movie') return plays.media(item.id);
  try {
    const { next } = await api<Detail>(`media/${item.id}`, undefined, 'GET');
    if (next) await plays.media(next.id, { continuationId: item.id });
    else told.say({ icon: 'play', title: 'No episode to play yet', line: item.title });
  } catch (cause) { told.failed('Playing', cause); }
}
