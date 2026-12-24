<!-- One value of the kit, drawn: how long it is, how round, which colour, or how much ink. It reads the token itself, so it is always the value of now. For building only. -->
<script lang="ts">
  let { name, as }: {
    /** Without the dashes, like `space-gap`. */
    name: string;
    /** What kind of value it is. */
    as: 'length' | 'corner' | 'colour' | 'share';
  } = $props();
  let element = $state<HTMLElement>();
  $effect(() => element?.style.setProperty('--shown', `var(--${name})`));
</script>

<div class="token" data-as={as} data-corner={as === 'length' ? undefined : ''} bind:this={element} aria-hidden="true"></div>

<style>
  .token { --shown: 0px; --side: var(--size-control); --corner: calc(var(--radius) / 2); flex: none; height: var(--size-control); width: var(--size-control); border-radius: var(--corner); background: var(--fill-quiet); }
  [data-as='length'] { height: var(--space-nest); width: var(--shown); max-width: 100%; border-radius: 0; background: var(--ink); }
  [data-as='corner'] { --side: calc(2 * var(--size-control)); --corner: var(--shown); height: var(--side); width: calc(2 * var(--side)); }
  [data-as='colour'] { background: var(--shown); }
  [data-as='share'] { background: color-mix(in srgb, var(--ink) var(--shown), transparent); }
</style>
