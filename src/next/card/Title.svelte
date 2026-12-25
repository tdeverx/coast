<!-- A title as Coast shows it anywhere: its card, with what is known about it, in the corners someone picked. What can be done with it comes with its menu. -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import { Card } from 'coastal';
  import type { Shown } from '../titles';
  import { facesOf } from '../titles';
  import { badgesOf, type Kind } from './badges';
  import type { Known } from './known.svelte';
  import { places } from './places.svelte';
  let { title, wide: lies = false, caption = false, guide = false, known }: {
    title: Shown;
    /** Its wide picture, whatever it is. */
    wide?: boolean;
    caption?: boolean;
    /** Among all the parts of one thing, where what you have seen is worth knowing whichever badges you picked. */
    guide?: boolean;
    /** Which friends were there, and how well it fits. */
    known?: Known;
  } = $props();
  const kind = $derived(title.kind);
  /** The kind whose look and badges it has. */
  const as = $derived<Kind | undefined>(kind === 'film' || kind === 'series' || kind === 'episode' || kind === 'album' ? kind : kind === 'season' ? 'series' : kind === 'collection' ? 'film' : kind === 'track' || kind === 'artist' ? 'album' : undefined);
  // A row of wide pictures stays one, whatever shape you picked for the rest.
  const shape = $derived(lies ? 'wide' : as ? places.shape(as) : 'poster'), wide = $derived(shape !== 'poster');
  const now = $derived({ ...title.facts, friends: facesOf(known?.social[title.id]), match: known?.matches[title.id] });
  const corners = $derived.by(() => {
    const set = places.now[as ?? 'film'], placed = Object.values(set).some((ids) => ids?.includes('watched'));
    return guide && !placed ? { ...set, 'top-left': [...(set['top-left'] ?? []), 'watched'] } : set;
  });
</script>

<Card name={title.name} art={(wide ? title.wide : title.tall) || undefined} {shape} caption={as && !lies ? places.caption(as, caption) : caption} line={title.line}
  badges={badgesOf(now)} {corners} href={title.href} onclick={(event) => { if (!event.metaKey && !event.ctrlKey) { event.preventDefault(); void goto(title.href); } }} />
