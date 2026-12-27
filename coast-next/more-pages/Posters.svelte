<!-- Titles as the cards they are everywhere, with a line under each when there is something to say. -->
<script lang="ts">
  import type { Corners } from '../../coastal';
  import type { Title } from '../search/brain/library';
  import Poster from '../title/Poster.svelte';
  import type { Does } from './ideas';
  let { all, does, line, corners, large = false, wide = false }: { all: Title[]; does: Does; line?: (one: Title) => string | undefined; corners?: Corners; large?: boolean; wide?: boolean } = $props();
</script>

{#each all as one (one.id)}<Poster title={one} {large} {wide} more={{ ...(line && { caption: true, line: line(one) }), ...(corners && { corners }) }} saved={does.saved(one.id)} owner onopen={does.open} onplay={does.play} onsave={does.keep} />{/each}
