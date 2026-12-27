<!-- Picking who you are on the whole screen, at the door and from inside Coast. The button top left goes through the ideas. -->
<script lang="ts">
  import { Button, Card, Cell, Dock, Edge, Frame, Hands, Hero, Page, screen, Section, Stack } from '../../coastal';
  import { FrameRate } from '../../coastal/tools';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';
  import { Hub } from '../hub/sidebar.svelte';
  import { Playback } from '../player/playback.svelte';
  import Whole from '../player/Whole.svelte';
  import { pageOf, Picking, quick, takes, type Quick, type Take } from './picking.svelte';
  import Who from './Who.svelte';

  const hub = new Hub(), playback = new Playback(), hands = new Hands(), picking = new Picking(hub, (what) => { playback.start(what); playback.full(); });
  const asked = new URLSearchParams(location.hash.slice(1)), first = takes.find(({ id }) => id === asked.get('take') || asked.has(id));
  if (first) picking.take = first.id;
  if (asked.has('home')) picking.open = picking.there = !(picking.inside = true);
  $effect(() => () => hub.stop());
  // The page behind is that of whoever goes in, before anyone sees it.
  const titles = $derived(pageOf(picking.open ? picking.front : hub.me)), take = $derived(takes.find(({ id }) => id === picking.take)!);
  let controls = $state(false), stands = $state(0);
  let faces = $state<Quick>(quick.find(({ id }) => id === asked.get('side'))?.id ?? 'fan');
  /** Opens the side with everyone in it, once the whole screen is out of the way. */
  const side = (to: Quick) => { faces = to; if (picking.open) leave(); hub.open = hub.who = true; };
  const leave = () => { hub.me = 'morgan'; picking.inside = true; picking.look('morgan'); picking.open = false; };
  const go = (to: Take) => { picking.take = to; void picking.show(picking.inside); };
</script>

{#snippet tries()}
  <Cell label="Sidebar" heading />
  {#each quick as { id, name } (id)}<Cell label={name} pressed={faces === id} one onclick={() => side(id)} />{/each}
  <Cell label="Full screen" heading />
  {#each takes as { id, name } (id)}<Cell label={name} pressed={picking.take === id} one onclick={() => go(id)} />{/each}
  <Cell label="Where" heading />
  <Cell label="Signing in" pressed={!picking.inside} one onclick={() => void picking.show(false)} />
  <Cell label="Already in Coast" pressed={picking.inside} one onclick={() => { if (picking.open) leave(); else void picking.show(true); }} />
{/snippet}

{#snippet lead()}<Hero titles={[{ id: titles[0].id, name: titles[0].name, art: titles[0].wide }]} />{/snippet}
{#snippet content()}<Page hero={lead}>
  <Section title="Progress">{#each titles.slice(4) as title (title.id)}<Card shape="wide" art={title.wide} name={title.name} />{/each}</Section>
  <Section title="New to you">{#each titles.slice(1) as title (title.id)}<Card art={title.tall} name={title.name} />{/each}</Section>
</Page>{/snippet}
{#snippet stage()}{#if picking.there}<Who {picking} />{:else}<Whole {playback} {hands} covered={hub.open} bind:controls bind:stands />{/if}{/snippet}
{#snippet bar()}<Dock at="top" leave={hub.open ? hub.rest : hub.room} shown={!hub.over && !playback.whole}>{#snippet start()}<Stack across>
  <Button icon="sparkle" label={take.name} bare={screen.phone && picking.open} menu={tries} />
  {#if !picking.there}<Button icon="friends" label="Switch profile" onclick={() => void picking.show(true)} />{/if}
</Stack>{/snippet}</Dock>{/snippet}
{#snippet blur()}<Edge at="right" shade shown={hub.open} />{/snippet}
{#snippet aside()}<HubSide {hub} {faces} onswitch={() => void picking.show(true)} onlogout={() => void picking.show(false)} />{/snippet}
{#snippet pill()}<HubPill {hub} notes={[]} shown={!playback.whole || controls || hub.open} instead={!picking.open ? undefined : picking.inside ? { icon: 'close', label: 'Close', onclick: () => { picking.asking = false; picking.back(); } } : { icon: 'logout', label: 'Log out', onclick: () => {} }} />{/snippet}

<Frame {content} stage={picking.there || playback.there ? stage : undefined} {bar} {blur} hub={aside} {pill} />
<FrameRate />
