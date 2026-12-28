<script module lang="ts">
  import type { About } from '../examples';
  import mark from '../art/night-ferry-logo.svg';
  export const about: About = { screen: true, base: { icon: 'menu', label: 'Pages', open: false }, more: [{ title: 'logo', all: { 'None': { logo: undefined }, 'Of a world': { logo: mark, label: 'Night Ferry' } } }, { title: 'says', all: { 'Only the icon': { says: undefined }, 'Where you are': { says: 'Audiobooks', icon: 'audiobook' } } }, { title: 'pressed', all: { 'As it was': { pressed: undefined }, 'Something left out': { pressed: true, icon: 'sliders', label: 'Sort and filter', says: undefined } } }, { title: 'before', all: { 'Where you started': { before: undefined }, 'Further in': { before: 'For You' } } }] };
</script>
<script lang="ts">
  import { Cell, Dock, Fold, Frame, Stack } from '../../index';
  import Behind from '../parts/Behind.svelte';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
</script>

{#snippet content()}<Behind />{/snippet}
{#snippet bar()}<Dock at="top">{#snippet start()}
  <Fold icon={options.icon} label={options.label} says={options.says} logo={options.logo} pressed={options.pressed} before={options.before} onreturn={() => change('before', undefined)} bind:open={() => options.open, (open) => change('open', open)}>
    {#snippet children(leave)}<Stack gap="tight"><Cell icon="film" label="Watch" pressed onclick={leave} /><Cell icon="book" label="Read" pressed={false} onclick={leave} /></Stack>{/snippet}
  </Fold>
{/snippet}</Dock>{/snippet}
<Frame {content} {bar} />
