<!-- The credits roll in the small player, and one numbered idea at a time stands under it. Which one is top left, with whether it was an episode or a movie. `[` and `]` go through them, `?clean` leaves the choice out, `?hold` stops the clock. -->
<script lang="ts">
  import { Button, Cell, Dock, Frame, Plane, Player, Segmented, Stack, Text, screen } from '../../coastal';
  import { Hub } from '../hub/sidebar.svelte';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';
  import { ideas } from './ideas';
  import type { Moment } from './lib/data';
  import { Now } from './lib/now.svelte';

  const now = new Now(), hub = new Hub(), clean = new URLSearchParams(location.search).has('clean');
  $effect(() => hub.stop);
  const asked = () => { const [no, kind] = location.hash.slice(1).split('-'); return { no: ideas.some((one) => one.no === Number(no)) ? Number(no) : ideas[0]!.no, kind: (kind === 'movie' ? 'movie' : 'episode') as Moment['kind'] }; };
  let no = $state(asked().no), pinned = $state(true), room = $state(0);
  now.kind = asked().kind;
  const at = $derived(ideas.findIndex((one) => one.no === no)), one = $derived(ideas[at]!), Idea = $derived(one.idea);
  $effect(() => { history.replaceState(null, '', `#${no}${now.kind === 'movie' ? '-movie' : ''}`); });
  const go = (to: number) => { no = ideas[(to + ideas.length) % ideas.length]!.no; now.again(); };
  const keys = (event: KeyboardEvent) => { if (event.key === ']') go(at + 1); else if (event.key === '[') go(at - 1); };
  /** The credits, which run as long as the clock does and then start over. */
  const playing = $derived({ id: now.it.name, kind: 'film' as const, title: now.it.title.name, line: now.it.kind === 'episode' ? `S1 E3  ${now.it.name}` : 'Movie', art: now.it.still, at: now.it.minutes * 60 - now.left - 4, length: now.it.minutes * 60 });
</script>

<svelte:window onkeydown={keys} onhashchange={() => { no = asked().no; now.kind = asked().kind; }} />

{#snippet stage()}<Plane past><div class="screen" style:--mini="{room}px">{#key `${no}-${now.kind}`}<Idea {now} />{/key}</div></Plane>{/snippet}
{#snippet list()}{#each ideas as { no: n, name, group }, i (n)}{#if group !== ideas[i - 1]?.group}<Cell heading label={group} />{/if}<Cell label="{n}. {name}" pressed={n === no} onclick={() => go(i)} />{/each}{/snippet}
{#snippet start()}
  <Stack across gap="nest">
    <Button bare icon="left" label="The one before" onclick={() => go(at - 1)} />
    <Button label="{no}. {one.name}" menu={list} />
    <Button bare icon="right" label="The next one" onclick={() => go(at + 1)} />
    <Segmented label="What was watched" bare={screen.phone} options={[{ value: 'episode', label: 'Episode', icon: 'tv' }, { value: 'movie', label: 'Movie', icon: 'film' }]} value={now.kind} onchange={(to) => { now.kind = to as Moment['kind']; now.stars = 0; now.again(); }} />
  </Stack>
{/snippet}
{#snippet bar()}{#if !clean}<Dock at="top" {start} leave={room} />{/if}{/snippet}
{#snippet says()}{#if !clean && !screen.phone}<div class="says"><Text role="small" quiet lines={2}>{one.says}</Text></div>{/if}{/snippet}
{#snippet side()}<HubSide {hub} />{/snippet}
{#snippet pill()}
  <Player {playing} shown={!hub.open} lasting bind:pinned bind:width={room} onplay={() => {}} onstop={() => {}} onseek={() => {}}><HubPill {hub} /></Player>
{/snippet}

<Frame {stage} {bar} blur={says} hub={side} {pill} />

<style>
  /* `--top` is clear of what chooses and of what it says, `--mini-high` of the small player with the distance under it. */
  .screen { --top: calc(3 * var(--space-edge) + 2 * var(--size-control)); --mini-high: calc(var(--mini) * 0.5625 + 2 * var(--space-edge)); position: absolute; inset: var(--space-section); overflow: hidden; pointer-events: auto; background: var(--canvas); }
  /* Under what chooses, as wide as that is at most. */
  .says { position: absolute; inset: calc(2 * var(--space-edge) + var(--size-control)) auto auto var(--space-edge); max-width: var(--size-panel); }
</style>
