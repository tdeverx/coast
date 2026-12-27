<!-- The controls themselves say it: what is on offer stands where the time does. -->
<script lang="ts">
  import { Button, Media, Surface, Swap, Text, clock } from '../../coastal';
  import { useLink } from '../../coastal/materials/linked.svelte';
  import type { Demo } from './demo.svelte';
  let { demo }: { demo: Demo } = $props();
  const next = $derived(demo.kind === 'next'), link = useLink();
  /** The intro has a line of its own in it, as wide as a panel. */
  const lined = $derived(demo.idea === 9);
  /** Hands `--done` how far along it is, with every picture. */
  const runs = (node: HTMLElement) => link.glide(() => { node.style.setProperty('--done', (1 - demo.share()).toFixed(4)); return node.isConnected; });
</script>

<div class="foot"><Surface material="glass" size="panel" shape="pill" nest fit interactive>
  <Swap fit stands="middle" id={demo.offers ? `${demo.kind}` : 'time'} what={{ offers: demo.offers, next }}>{#snippet children({ offers, next })}<div class="row">
    {#if offers && next}
      <Media size="control" shape="circle" art={demo.next.art} name="" />
      <span class="says"><Text lines={1}>{demo.name}</Text><Text role="small" quiet counts>Next in {demo.left}</Text></span>
      <Button bare icon="play" label="Play now" tinted tone="success" onclick={demo.take} /><Button bare icon="close" label="Stay with the credits" onclick={demo.leave} />
    {:else}
      <Button bare icon={demo.paused ? 'play' : 'pause'} label={demo.paused ? 'Play' : 'Pause'} onclick={demo.flip} />
      {#if offers && lined}<span class="run"><Text>Intro</Text><span class="line" data-lg-ignore aria-hidden="true" {@attach runs}><i></i></span><Text quiet counts>{clock(demo.left)}</Text></span><Button bare icon="skip" label="Skip intro" tinted onclick={demo.take} />
      {:else if offers}<span class="says"><Text>Skip intro</Text><Text role="small" quiet counts>{clock(demo.left)} left</Text></span><Button bare icon="skip" label="Skip intro" tinted onclick={demo.take} />
      {:else}<span class="time"><Text counts>{clock(demo.at)}</Text><Text quiet counts>−{clock(demo.item.length - demo.at)}</Text></span>{/if}
    {/if}
  </div>{/snippet}</Swap>
</Surface></div>

<style>
  .foot { position: absolute; inset: auto 0 var(--space-edge); display: grid; justify-items: center; }
  .row { display: flex; align-items: center; gap: var(--space-nest); width: max-content; }
  .says { display: grid; margin-inline: var(--space-tight) var(--space-nest); max-width: var(--width-half); }
  .run { display: flex; align-items: center; gap: var(--space-nest); width: calc(min(var(--size-panel), 100vw - 2 * var(--space-edge)) - 2 * var(--size-control) - 2 * var(--space-gap)); padding-inline-start: var(--space-tight); }
  .line { --done: 0; flex: 1; height: var(--space-tight); margin-inline: var(--space-tight); border-radius: var(--radius-round); overflow: clip; background: var(--fill-quiet); }
  .line i { display: block; height: 100%; width: calc(100% * var(--done)); border-radius: inherit; background: var(--ink); }
  .time { display: flex; gap: var(--space-nest); padding-inline: var(--space-nest) var(--space-gap); }
</style>
