<!--
  A page that is one canvas: an automation, or the award studio. Its way out and its own options stand beside the search, and it goes on under the hub.
  What is on it, and what its options are, is up to whoever draws it.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Button, Page, Stack, screen, type IconName } from 'coastal';
  import { useHub } from './hub/hub.svelte';
  let { flat, options, tools, held = false, onback, hero, children }: {
    /** Nothing but the page or its dots is under it, so it goes on under the hub. */
    flat: boolean;
    /** What opens its options in the sidebar. `on`: they are there. */
    options?: { icon: IconName; label: string; on: boolean; onclick: () => void };
    /** What else can be done with it. On a phone these stand under the rest, or it would move down with them. */
    tools?: Snippet;
    /** Something has the whole screen, and Escape is for that. */
    held?: boolean;
    /** Out of it. */
    onback: () => void;
    hero?: Snippet;
    children?: Snippet;
  } = $props();
  const hub = useHub();
  // All of it is for as long as this is the page, and the next one may be there before this has gone.
  $effect(() => { const mine = corner; hub.corner = mine; return () => { if (hub.corner === mine) { hub.corner = hub.below = undefined; hub.canvas = false; } }; });
  $effect(() => { if (hub.corner !== corner) return; hub.canvas = flat && !screen.narrow; hub.below = screen.phone ? tools : undefined; });
  /** The way out, along with the menu: first what is open over it, then this. */
  const onkeydown = (event: KeyboardEvent) => { if (event.key === 'Escape' && !event.defaultPrevented && !hub.open && !held && !(event.target instanceof Element && event.target.closest('input, textarea, [role=menu], [role=dialog]'))) onback(); };
</script>

<svelte:window {onkeydown} />

{#snippet corner()}<Stack across="wrap">
  <Button icon="left" label="Back" onclick={onback} />
  {#if options}<Button icon={options.icon} label={options.label} pressed={options.on} onclick={options.onclick} />{/if}
  {#if !screen.phone}{@render tools?.()}{/if}
</Stack>{/snippet}
<Page {hero} {children} />
