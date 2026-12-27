<!-- The controls themselves say it: what is on offer stands where the time does. -->
<script lang="ts">
  import { Button, Media, Surface, Swap, Text, clock } from '../../coastal';
  import type { Demo } from './demo.svelte';
  let { demo }: { demo: Demo } = $props();
  const next = $derived(demo.kind === 'next');
</script>

<div class="foot"><Surface material="glass" size="panel" shape="pill" nest fit interactive>
  <Swap fit stands="middle" id={demo.offers ? `${demo.kind}` : 'time'} what={{ offers: demo.offers, next }}>{#snippet children({ offers, next })}<div class="row">
    {#if offers && next}
      <Media size="control" shape="circle" art={demo.next.art} name="" />
      <span class="says"><Text lines={1}>{demo.name}</Text><Text role="small" quiet counts>Next in {demo.left}</Text></span>
      <Button bare icon="play" label="Play now" tinted tone="success" onclick={demo.take} /><Button bare icon="close" label="Stay with the credits" onclick={demo.leave} />
    {:else}
      <Button bare icon={demo.paused ? 'play' : 'pause'} label={demo.paused ? 'Play' : 'Pause'} onclick={demo.flip} />
      {#if offers}<span class="says"><Text>Skip intro</Text><Text role="small" quiet counts>{clock(demo.left)} left</Text></span><Button bare icon="skip" label="Skip intro" tinted onclick={demo.take} />
      {:else}<span class="time"><Text counts>{clock(demo.at)}</Text><Text quiet counts>−{clock(demo.item.length - demo.at)}</Text></span>{/if}
    {/if}
  </div>{/snippet}</Swap>
</Surface></div>

<style>
  .foot { position: absolute; inset: auto 0 var(--space-edge); display: grid; justify-items: center; }
  .row { display: flex; align-items: center; gap: var(--space-nest); width: max-content; }
  .says { display: grid; margin-inline: var(--space-tight) var(--space-nest); max-width: var(--width-half); }
  .time { display: flex; gap: var(--space-nest); padding-inline: var(--space-nest) var(--space-gap); }
</style>
