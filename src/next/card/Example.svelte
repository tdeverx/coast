<!-- A card in the middle of the screen while someone sets up its kind. The options go to the hub, and every change shows on it at once. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Card, Swap, type Face } from 'coastal';
  import { Studio, type Beside } from 'coastal/studio';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import { allOf } from '../library/lists';
  import { pagesOf } from '../library/pages.svelte';
  import { iconOf, picturesOf } from '../pictures';
  import { shownOf } from '../titles';
  import { badgesOf, kinds, type Kind } from './badges';
  import { minute } from './facts.svelte';
  import { places } from './places.svelte';
  import { homes, sampleOf } from './samples';
  import Where from './Where.svelte';
  let { kind = $bindable(), friends, open, onbeside, onclose }: {
    kind: Kind;
    /** A few of them, for the badge that has them. */
    friends: Face[];
    /** The side with its options is open. */
    open: boolean;
    onbeside: (beside: Beside | undefined) => void;
    onclose?: () => void;
  } = $props();
  let which = $state('all');
  const names: Record<Kind, string> = { film: 'A movie', series: 'A show', episode: 'An episode', album: 'An album', book: 'A book', game: 'A game' };
  // The newest of theirs that has a picture. Without one it is a card with only its icon, as such a title has everywhere.
  const revision = $derived(contentRevisionKey(page.data, ['tracking'])), list = $derived.by(() => { const type = homes[kind]; return untrack(() => pagesOf(allOf(type, type, 'added'), revision)); });
  $effect(() => { const mine = list; untrack(() => { if (!mine.known) void mine.first(); }); return () => mine.stop(); });
  const item = $derived(list.items.find((one) => picturesOf(one, false).length && picturesOf(one, true).length) ?? list.items[0]), shown = $derived(item && shownOf(item));
  const line = $derived(kind === 'episode' ? 'Season 1, episode 2' : shown?.line);
  const art = $derived(item && picturesOf(item, true, 'whole')[0]);
  const badges = $derived(badgesOf(sampleOf(kind, which, friends, minute()), minute(), places.coloured).map((badge) => ({ ...badge, large: badge.id === 'watched' })));
  const shape = $derived(places.shape(kind));
</script>

{#snippet options()}<Where {kind} onkind={(to) => (kind = to)} sample={which} onsample={(to) => (which = to)} />{/snippet}
<Studio id="card" title={kinds.find(({ id }) => id === kind)!.label} full {art} {open} {onbeside} {onclose} {options}>
  <Swap id={`${kind} ${shown?.id ?? ''} ${which} ${shape}`} what={{ kind, shown, line, shape, badges }} fit>{#snippet children(now, here)}
    <Card name={now.shown?.name ?? names[now.kind]} art={now.shape === 'poster' ? now.shown?.talls : now.shown?.wides} icon={iconOf(now.kind)} shape={now.shape} line={now.line} caption={places.caption(now.kind)} badges={here ? badges : now.badges} corners={places.now[now.kind]} />
  {/snippet}</Swap>
</Studio>
