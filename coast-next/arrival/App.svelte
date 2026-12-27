<!-- The way into Coast: signing in, an invite and a new server in the sidebar, and the full screen for who is watching. The button top left goes through all of it. -->
<script lang="ts">
  import { innerHeight } from 'svelte/reactivity/window';
  import { Button, Card, Cell, Dialog, Dock, Edge, Frame, Hero, lasts, Page, screen, Section, Sky, Stage, Swap } from '../../coastal';
  import { from } from '../for-you/media';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';
  import { Hub } from '../hub/sidebar.svelte';
  import { pageOf } from '../switching/picking.svelte';
  import Face from '../switching/takes/Face.svelte';
  import { Arrival, ways } from './arrival.svelte';
  import In from './In.svelte';

  const hub = new Hub(), arrival = new Arrival(hub), { picking } = arrival;
  const way = ways.find(({ id }) => id === location.hash.slice(1));
  if (way) arrival.start(way.id);
  $effect(() => () => hub.stop());
  let helps = $state(false);
  const side = $derived(!arrival.over && picking.there);
  // The page behind is that of whoever goes in, before anyone sees it.
  const titles = $derived(picking.open && !arrival.signed ? from(0) : pageOf(picking.open ? picking.front : hub.me));
  /** The round picture that flies into the pill. */
  const who = $derived(arrival.signed ? picking.person.name : undefined);
  /** What stands where the pill is once someone is in. */
  const instead = $derived.by(() => {
    if (!picking.open) return;
    if (!arrival.whole) return { icon: 'info', label: 'Can’t get in?', onclick: () => (helps = true) } as const;
    if (picking.asking || arrival.over) return { icon: picking.asking ? 'arrowLeft' : 'close', label: picking.asking ? 'Back' : 'Close', onclick: picking.back } as const;
    return { icon: 'plus', label: 'Someone else', onclick: () => arrival.start('fresh') } as const;
  });
</script>

<svelte:window onkeydown={(event) => { if (event.key !== 'Escape' || !picking.open) return; event.preventDefault(); if (picking.asking || arrival.over) picking.back(); else if (!arrival.whole) arrival.back(); }} />

{#snippet tries()}
  <Cell label="Way in" heading />
  {#each ways as { id, name } (id)}<Cell label={name} pressed={arrival.way === id} one onclick={() => arrival.start(id)} />{/each}
  <Cell label="What if" heading />
  <Cell label="The next answer is wrong" pressed={arrival.fails} onclick={() => (arrival.fails = !arrival.fails)} />
  <Cell label="The server can’t send email" pressed={!arrival.mails} onclick={() => (arrival.mails = !arrival.mails)} />
{/snippet}

{#snippet lead()}<Hero titles={[{ id: titles[0].id, name: titles[0].name, art: titles[0].wide }]} />{/snippet}
{#snippet content()}<Page hero={lead}>
  <Section title="Progress">{#each titles.slice(4) as title (title.id)}<Card shape="wide" art={title.wide} name={title.name} />{/each}</Section>
  <Section title="New to you">{#each titles.slice(1) as title (title.id)}<Card art={title.tall} name={title.name} />{/each}</Section>
</Page>{/snippet}
{#snippet stage()}<Stage art={arrival.art} open={picking.open} ongone={picking.gone} {who}>
  <Swap by="fade" id="sky" what={arrival.art ? undefined : { weather: arrival.weather }}>{#snippet children({ weather })}<Sky {weather} moves={weather === 'search'} />{/snippet}</Swap>
  {#if arrival.whole}<Face {picking} high={innerHeight.current ?? 0} />{/if}
</Stage>{/snippet}
{#snippet bar()}<Dock at="top" leave={hub.open ? hub.rest : hub.room} shown={!hub.over || picking.open}>{#snippet start()}<Button icon="sparkle" label={ways.find(({ id }) => id === arrival.way)!.name} bare={screen.phone} menu={tries} />{/snippet}</Dock>{/snippet}
{#snippet blur()}<Edge at="right" shade shown={hub.open || (side && picking.open && !arrival.whole)} />{/snippet}
{#snippet aside()}{#if side}{#key arrival.run}<In {arrival} />{/key}{#if screen.phone && picking.open && !arrival.whole}{@render bar()}{/if}{:else}<HubSide {hub} faces="fan" onswitch={arrival.widen} onlogout={() => arrival.start('known')} />{/if}{/snippet}
{#snippet pill()}<HubPill {hub} notes={arrival.brings ? [{ id: 'brings', title: 'Bringing in your library', line: 'It goes on while you look round', icon: 'server', stays: lasts.read }] : []} {instead} />{/snippet}

<Frame {content} stage={picking.there ? stage : undefined} {bar} {blur} hub={aside} {pill} />
<Dialog bind:open={helps} title="Can’t get in?" message={arrival.mails ? 'Sign in with a code from your email, then set a new password in Security.' : 'This server can’t send email. Whoever runs it can set a new password for you.'}>
  {#snippet actions()}<Button label="Close" onclick={() => (helps = false)} />{/snippet}
</Dialog>
