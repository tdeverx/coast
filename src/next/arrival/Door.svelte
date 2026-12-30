<!-- The way into Coast: signing in, an invite and a new server in the sidebar, and the whole screen for who is watching. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { goto, replaceState } from '$app/navigation';
  import Viewport from '../Viewport.svelte';
  import { Button, Dialog, Edge, Frame, Hero, Page, Pill, Sky, Stage, Swap, softer, theme } from 'coastal';
  import type { Arriving } from '#lib/server/auth/arrival.server.js';
  import { softerOf } from '../pictures';
  import { onDevice } from '../settings/themes.svelte';
  import Face from '../switching/Face.svelte';
  import { handOver } from '../switching/handoff';
  import { Arrival } from './arrival.svelte';
  import In from './In.svelte';
  let { data }: { data: { door: Arriving } } = $props();

  softer.of = softerOf;
  Object.assign(theme, onDevice().theme);
  // svelte-ignore state_referenced_locally (what the way in starts with is what the page came with)
  const arrival = new Arrival(data.door, {
    at: (path) => replaceState(path, {}),
    land: async ({ to, fresh }) => {
      handOver({ art: arrival.art, who: arrival.whole ? { ...arrival.picking.known!, me: arrival.picking.front, choosing: false } : undefined });
      // Someone who uses the classic interface gets that one, and it is another page altogether.
      if (fresh) await goto(to, { invalidateAll: true, replaceState: true }); else location.assign(to);
    },
  });
  const { picking } = arrival;
  let helps = $state(false), up = $state(false);
  onMount(() => { up = true; });
  $effect(() => { document.title = `${arrival.missing ? 'Not found' : arrival.whole ? 'Who’s watching' : arrival.title} · Coast`; });
  /** What stands where the pill is once someone is in. */
  const corner = $derived.by(() => {
    if (arrival.whole) return { icon: 'plus', label: 'Someone else', onclick: arrival.other } as const;
    if (data.door.as !== null) return { icon: 'close', label: 'Close', onclick: () => location.assign(data.door.next) } as const;
    if (data.door.way === 'who') return { icon: 'friends', label: 'Who’s watching', onclick: () => { arrival.whole = true; } } as const;
    if (arrival.server || arrival.me) return { icon: 'logout', label: 'Log out', onclick: arrival.out, shown: !!arrival.me } as const;
    return { icon: 'info', label: 'Can’t get in?', onclick: () => (helps = true) } as const;
  });
</script>

<svelte:window onkeydown={(event) => { if (event.key !== 'Escape' || arrival.whole || !arrival.backs) return; event.preventDefault(); arrival.back(); }} />

{#snippet hero()}<Hero full titles={[{ id: 'gone', name: 'This page isn’t here', story: 'The link may have been used already, or it’s not right.', sky: 'dusk' }]}>
  {#snippet actions()}<Button material="clear" icon="arrow" label="Sign in" onclick={() => location.assign('/login')} />{/snippet}
</Hero>{/snippet}
{#snippet content()}{#if arrival.missing}<Page {hero} />{/if}
  <Dialog bind:open={helps} title="Can’t get in?" message={arrival.mails ? 'Sign in with a code from your email, then set a new password in Security.' : 'This server can’t send email. Whoever runs it can set a new password for you.'}>
    {#snippet actions()}<Button label="Close" onclick={() => (helps = false)} />{/snippet}
  </Dialog>
{/snippet}
{#snippet stage()}<Stage art={arrival.art} who={arrival.whole ? picking.person?.name : undefined}>
  <Swap by="fade" id="sky" what={arrival.art ? undefined : { weather: arrival.weather }}>{#snippet children({ weather })}<Sky {weather} moves={weather === 'search'} />{/snippet}</Swap>
  {#if arrival.whole}<Face {picking} />{/if}
</Stage>{/snippet}
{#snippet blur()}<Edge at="right" shade shown={up && !arrival.whole && !arrival.over} />{/snippet}
{#snippet side()}{#if up}<In {arrival} />{/if}{/snippet}
{#snippet pill()}<Pill notes={[]} you={{ name: arrival.name || 'Coast', art: arrival.face }} label="Coast" pressed shown={!arrival.over && (!('shown' in corner) || corner.shown)} onclick={() => {}}>
  {#snippet beside(connected)}<Button bare icon={corner.icon} label={corner.label} {connected} onclick={corner.onclick} />{/snippet}
</Pill>{/snippet}

<Viewport />
{#if arrival.missing}<Frame {content} />{:else}<Frame {content} {stage} {blur} hub={side} {pill} />{/if}
