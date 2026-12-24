<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, base: { value: 'morgan', status: 'online', open: false } };
</script>
<script lang="ts">
  import { Edge, Frame, Side, Switcher } from '../../index';
  import Behind from '../parts/Behind.svelte';
  import Lines from '../parts/Lines.svelte';
  import { people, statuses, unlock } from '../made-up';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
</script>

{#snippet content()}<Behind />{/snippet}
{#snippet blur()}<Edge at="right" shade />{/snippet}
{#snippet header()}<Switcher {...options} {people} {statuses} {unlock} bind:value={() => options.value, (value) => change('value', value)} bind:status={() => options.status, (status) => change('status', status)} bind:open={() => options.open, (open) => change('open', open)}><Lines /></Switcher>{/snippet}
{#snippet hub()}<Side open label="Example" {header} covered={options.open}><Lines /></Side>{/snippet}
<Frame {content} {blur} {hub} />
