<!-- The ways past an intro, by number. Goes in the player layer. -->
<script lang="ts">
  import { Button, Card, Group, Icon, Ring, Shade, Surface, Swap, Text, clock, lasts } from '../../coastal';
  import { useLink, useMotion } from '../../coastal/materials/linked.svelte';
  import type { Demo } from './demo.svelte';
  import InPill from './InPill.svelte';
  let { demo, rise }: { demo: Demo; /** How high what stands under it is, in px. */ rise: number } = $props();
  const { focus, follow } = useMotion(), link = useLink();
  const label = 'Skip intro', idea = $derived(demo.idea);
  /** Hands `--left` how much of it is left, with every picture. The glass is told to pass over what it draws. */
  const drains = (node: HTMLElement) => link.glide(() => { node.style.setProperty('--left', demo.share().toFixed(4)); return node.isConnected; });

  // The circle says what it is first.
  let says = $state(true), near = $state(false);
  $effect(() => { void demo.turn; says = true; const timer = setTimeout(() => { says = false; }, lasts.glance * 1000); return () => clearTimeout(timer); });

  // Skipped once, a second one splits off: from now on.
  let always = $state(false), asks = $state(false), asked = $state(false);
  $effect(() => { void demo.turn; always = asks = asked = false; });
  function once() { demo.take(); asks = asked = true; }
  $effect(() => { if (!asks) return; void always; const timer = setTimeout(() => { asks = false; }, (always ? lasts.brief : lasts.read) * 1000); return () => clearTimeout(timer); });
  const there = $derived(demo.offers || (idea === 7 && asks));
</script>

{#if idea === 8}<InPill {demo} />
{:else if idea > 0}
  <div class="spot" class:left={idea === 3} class:side={idea === 6} inert={!there} {@attach follow('--rise', () => (idea === 6 ? 0 : rise), 'push')} {@attach focus(() => there)}>
    {#if idea === 1}
      <Surface material="glass" shape="round" fit onclick={demo.take}>
        <span class="drain" aria-hidden="true" data-lg-ignore {@attach drains}></span>
        <Icon name="skip" /><Text>{label}</Text><Text quiet counts>{clock(demo.left)}</Text>
      </Surface>
    {:else if idea === 2}
      <div class="small"><Card shape="wide" art={demo.lands} name={label} line={`Low Water, ${clock(demo.end)}`} caption="inside" action={{ icon: 'skip', label, onclick: demo.take }} onclick={demo.take} /></div>
    {:else if idea === 3}
      <Surface material="none" size="panel" fit onclick={demo.take}><span class="words"><Icon name="skip" size="large" /><span><Text role="long">{label}</Text><Text quiet counts>{demo.left} seconds left</Text></span></span></Surface>
    {:else if idea === 4}
      <div class="strip"><Surface material="glass" size="row" shape="round" nest holds {label} onclick={demo.take}><span class="run" data-ends>
        <Text>Intro</Text><span class="line" data-lg-ignore {@attach drains}><i></i></span><Text quiet counts>{clock(demo.left)}</Text><Button bare icon="skip" {label} onclick={demo.take} />
      </span></Surface></div>
    {:else if idea === 5}
      <!-- svelte-ignore a11y_no_static_element_interactions (only the button in it is pressed) -->
      <div onpointerenter={() => { near = true; }} onpointerleave={() => { near = false; }}><Surface material="glass" shape="round" fit {label} onclick={demo.take}>
        {#if !(says || near)}<Ring done={1 - demo.left / demo.over} />{/if}
        <Swap fit id={says || near ? 'says' : 'small'} what={{ wide: says || near }}>{#snippet children({ wide })}<span class="pair"><Icon name="skip" />{#if wide}<Text>{label}</Text>{/if}</span>{/snippet}</Swap>
      </Surface></div>
    {:else if idea === 6}
      <div class="dark"><Shade edge="right" /></div>
      <Surface material="none" size="panel" {label} onclick={demo.take}><span class="edge"><Icon name="skip" size="large" /><Text>Skip<br />intro</Text><Text role="small" quiet counts>{clock(demo.left)}</Text></span></Surface>
    {:else if idea === 7}
      <Group gap="gap">
        {#if asked}<Button icon={always ? 'check' : undefined} label={always ? 'From now on' : 'Always skip'} pressed={always} tinted={always} tone={always ? 'success' : undefined} connected={!asks} onclick={() => { always = true; }} />{/if}
        <Button icon={demo.offers ? 'skip' : 'check'} label={demo.offers ? label : 'Skipped'} onclick={demo.offers ? once : undefined} />
      </Group>
    {/if}
  </div>
{/if}

<style>
  .spot { --rise: 0px; position: absolute; right: var(--space-edge); bottom: calc(var(--space-edge) + var(--rise)); opacity: 0; visibility: hidden; }
  .spot.left { right: auto; left: calc(var(--space-edge) - var(--space-gap)); bottom: calc(var(--space-edge) - var(--space-gap) + var(--rise)); }
  /* As wide as a sliver of the side's blur, and as high as the screen. */
  .spot.side { inset-block: 0; right: 0; width: var(--reach-blur); }
  .drain { --left: 1; position: absolute; inset: 0; border-radius: inherit; overflow: clip; pointer-events: none; }
  /* As much as a surface holds that is held down. */
  .drain::after { content: ''; position: absolute; inset: 0; background: color-mix(in srgb, var(--ink) calc(4 * var(--opacity-hover)), transparent); transform-origin: left; scale: var(--left) 1; }
  .small { --outer-card: var(--size-dial); }
  .words { display: flex; align-items: center; gap: var(--space-gap); text-align: start; }
  .strip { width: min(var(--size-panel), 100vw - 2 * var(--space-edge)); }
  .run { flex: 1; display: flex; align-items: center; gap: var(--space-nest); }
  .line { --left: 1; flex: 1; height: var(--space-tight); margin-inline: var(--space-nest); border-radius: var(--radius-round); overflow: clip; background: var(--fill-quiet); }
  .line i { display: block; height: 100%; width: calc(100% * (1 - var(--left))); border-radius: inherit; background: var(--ink); }
  .pair { display: flex; align-items: center; gap: var(--space-nest); }
  .dark { position: absolute; inset: 0; pointer-events: none; }
  .edge { display: grid; align-content: center; justify-items: center; min-height: calc(100svh - 2 * var(--space-gap)); gap: var(--space-nest); text-align: center; }
</style>
