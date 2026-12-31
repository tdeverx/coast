<!--
  A card in the middle of the screen while someone sets up its kind. The options go to the hub, and every change shows on it at once.
  It answers like any other card, but only for as long as it is looked at: what is made up about it changes, the title itself never does.
-->
<script module lang="ts">
  import { startGround, type Ground } from 'coastal/studio';
  /** What it stands on, the next time too. */
  let ground = $state.raw<Ground>(startGround);
</script>
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { page } from '$app/state';
  import { Card, Cell, Divider, Rating, Swap, screen, type Face } from 'coastal';
  import { Background, Studio, type Beside } from 'coastal/studio';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import { allOf } from '../library/lists';
  import { pagesOf } from '../library/pages.svelte';
  import { iconOf, picturesOf } from '../pictures';
  import { shownOf } from '../titles';
  import { useHub } from '../hub/hub.svelte';
  import { badgesOf, hereOf, kinds, type BadgeId, type Facts, type Kind } from './badges';
  import { minute } from './facts.svelte';
  import { places } from './places.svelte';
  import { does, homes, sampleOf } from './samples';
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
  /** What someone did with it here. Nobody keeps it, and another example starts without. */
  let mine = $state.raw<{ of: string; facts: Partial<Facts> }>();
  const example = $derived(`${kind} ${which}`), facts = $derived<Facts>({ ...sampleOf(kind, which, friends, minute()), ...(mine?.of === example ? mine.facts : undefined) });
  const change = (part: Partial<Facts>) => { mine = { of: example, facts: { ...(mine?.of === example ? mine.facts : undefined), ...part } }; };
  const behind: Partial<Record<BadgeId, Snippet>> = { rating: stars, match: stars, saved: keeps, watched: sees, friends: seenBy };
  const badges = $derived(badgesOf(facts, minute(), places.coloured).map((badge) => ({ ...badge, large: badge.id === 'watched', menu: behind[badge.id] ?? menu })));
  const action = $derived(hereOf(facts, minute()) ? does[kind] : undefined);
  // Without a picture of its own there is still something for the glass to stand on.
  const stood = $derived<Ground>(ground.on === 'art' && !art && list.known ? { ...ground, on: 'dots' } : ground);
  // On nothing but the page or its dots it is a canvas like that of an automation, which goes on under the hub.
  const hub = useHub();
  $effect(() => { if (screen.narrow || (stood.on !== 'dots' && stood.on !== 'none')) return; const was = untrack(() => hub.canvas); hub.canvas = true; return () => { hub.canvas = was; }; });
  const shape = $derived(places.shape(kind));
</script>

{#snippet options()}<Where {kind} onkind={(to) => (kind = to)} sample={which} onsample={(to) => (which = to)}>{#snippet stands()}<Background bind:ground />{/snippet}</Where>{/snippet}
{#snippet stars()}<Cell only label="Your rating"><Rating value={facts.rating ?? 0} onchange={(rating) => change({ rating: rating || undefined })} /></Cell>{/snippet}
{#snippet keeps()}<Cell icon="bookmark" label="Keep for later" pressed={!!facts.saved} onclick={() => change({ saved: !facts.saved })} />{/snippet}
{#snippet sees()}<Cell icon="check" label="Watched" pressed={!!facts.watched} onclick={() => change({ watched: !facts.watched })} />{/snippet}
{#snippet seenBy()}{#each facts.friends ?? [] as { name } (name)}<Cell icon="user" label={name} />{/each}{/snippet}
{#snippet menu()}{@render stars()}<Divider />{@render sees()}{@render keeps()}{/snippet}
<Studio id="card" title={kinds.find(({ id }) => id === kind)!.label} full {art} ground={stood} {open} {onbeside} {onclose} {options}>
  <Swap id={`${kind} ${shown?.id ?? ''} ${which} ${shape}`} what={{ kind, shown, line, shape, badges }} fit>{#snippet children(now, here)}
    <Card name={now.shown?.name ?? names[now.kind]} art={now.shape === 'poster' ? now.shown?.talls : now.shown?.thumbs} icon={iconOf(now.kind)} shape={now.shape} line={now.line} caption={places.caption(now.kind)} badges={here ? badges : now.badges} corners={places.now[now.kind]} action={action && { ...action, onclick: () => {} }} {menu} onclick={() => {}} />
  {/snippet}</Swap>
</Studio>
