<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, base: { value: 'morgan', label: 'Profiles', open: true } };
</script>
<script lang="ts">
  import { Edge, Faces, Frame, Side } from '../../index';
  import Behind from '../parts/Behind.svelte';
  import { people } from '../made-up';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
</script>

{#snippet content()}<Behind />{/snippet}
{#snippet blur()}<Edge at="right" shade />{/snippet}
{#snippet header()}<Faces {...options} {people} onopen={() => change('open', true)} onpick={(id) => { change('value', id); change('open', false); }} />{/snippet}
{#snippet hub()}<Side open label="Example" {header} covered>{' '}</Side>{/snippet}
<Frame {content} {blur} {hub} />
