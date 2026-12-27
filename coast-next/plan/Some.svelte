<!-- A row of movies to pick from. -->
<script lang="ts">
  import { Card, Section } from '../../coastal';
  import type { Title } from '../search/brain/library';
  import type { Plan } from './plan.svelte';
  let { title, all, plan, more = false, whole = false, alone = false }: { title: string; /** The title is said over it already. */ alone?: boolean; all: Title[]; plan: Plan; /** Several, one after another. */ more?: boolean; /** All in view, in place of a row. */ whole?: boolean } = $props();
</script>

<Section {title} {alone} list={whole ? 'cards' : false}>{#each all as one (one.id)}<Card name={one.name} art={one.tall ?? undefined} picked={plan.titles.length ? plan.titles.some(({ id }) => id === one.id) : undefined} onclick={() => plan.shows(one, more)} />{/each}</Section>
