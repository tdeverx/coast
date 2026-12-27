<!-- Titles as the cards they are everywhere, with a line under each when there is something to say. A large one says its name itself, so its picture is the one without lettering, where there is one. -->
<script lang="ts">
  import type { Corners } from '../../coastal';
  import type { Title } from '../search/brain/library';
  import Poster from '../title/Poster.svelte';
  import type { Does } from './ideas.svelte';
  let { all, does, line, corners, large = false, wide = false }: { all: Title[]; does: Does; line?: (one: Title) => string | undefined; corners?: Corners; large?: boolean; wide?: boolean } = $props();
</script>

{#each all as one (one.id)}<Poster title={large && one.large ? { ...one, wide: one.large } : one} {large} {wide} more={{ ...(line && { caption: true, line: line(one) }), ...(corners && { corners }) }} saved={does.saved(one.id)} owner onopen={does.open} onplay={does.play} onsave={does.keep} />{/each}
