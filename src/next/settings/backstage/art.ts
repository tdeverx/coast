import { shownOf } from '../../titles';
import type { Stream } from './watching.svelte';

/** A picture of what someone watches, as it lies. */
export const artOf = ({ card }: Stream) => ('artwork' in card || 'artworkUrl' in card ? shownOf(card as Parameters<typeof shownOf>[0], true).wide || undefined : undefined);
