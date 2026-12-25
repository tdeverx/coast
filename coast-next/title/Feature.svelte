<!-- A title worth finding out about, between the rows: the hero with the menu a card has. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Button, Hero } from '../../coastal';
  import TitleMenu from '../card/TitleMenu.svelte';
  import { mine } from '../card/yours.svelte';
  import { heroOf, madeOf, type Title } from '../search/brain/library';
  import { factsAt } from './library';
  import Marks from './Marks.svelte';
  let { title, place, saved, owner = false, featured, onopen, onplay, onsave, onfeature, row }: {
    title: Title;
    /** Across the page, or a card among others in a `Section`. */
    place: 'across' | 'card';
    saved: boolean;
    /** Looks after the server, so its menu has more in it. */
    owner?: boolean;
    /** Whether it stands on top of For You. */
    featured?: boolean;
    onopen: () => void; onplay: (start?: boolean) => void; onsave: () => void; onfeature?: () => void;
    /** At its foot, for one across the page. */
    row?: Snippet;
  } = $props();
  const now = $derived({ ...factsAt(title), ...mine.of(title.id), saved });
</script>

<TitleMenu {title} kind={madeOf(title)} {now} here={title.here} {owner} {featured} {onopen} {onplay} {onsave} {onfeature}>
  {#snippet children(menu)}
    <Hero {place} titles={[heroOf(title, { note: title.why })]} {menu} {onopen} {row}>
      {#snippet actions()}
        <Button material="clear" icon="info" label="Learn more" onclick={onopen} />
        <Marks {title} {saved} {menu} {onplay} {onsave} />
      {/snippet}
    </Hero>
  {/snippet}
</TitleMenu>
