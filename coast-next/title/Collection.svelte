<!-- Many titles as one, like a universe: the hero as a card, with the way in to all of them. It has nothing of its own to keep or like, so there is no more to do with it. -->
<script lang="ts">
  import { Button, Hero } from '../../coastal';
  import { wideOf, type Title } from '../search/brain/library';
  let { name, inside, art, place = 'card', onopen }: { name: string; inside: Title[]; art?: Title; place?: 'across' | 'card'; onopen: () => void } = $props();
</script>

<Hero {place} titles={[{ id: name, name, art: wideOf(art) || undefined, tint: art?.tint ?? undefined, facts: ['Universe', `${inside.length} in your library`] }]} {onopen}>
  {#snippet actions()}<Button material="clear" icon="orbit" label="See all" onclick={onopen} />{/snippet}
</Hero>
