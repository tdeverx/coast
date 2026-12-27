<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true };
</script>
<script lang="ts">
  import { Button, Cell, Cells, Dock, Frame, Stack } from '../../index';
  import Behind from '../parts/Behind.svelte';
  import Spaces from '../../tools/Spaces.svelte';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

{#snippet content()}<Behind />{/snippet}
{#snippet player()}<Dock at="center"><Stack><Cells label="Example"><Cell icon="film" label="Saltglass" value="Drama" /><Cell icon="star" label="Rated" opens /></Cells><Button icon="play" label="Play" onclick={() => {}} /></Stack></Dock>{/snippet}
<Frame {content} {player} />
<Spaces {...options} />
