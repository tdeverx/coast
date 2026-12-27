<!-- A title from the library as a card, with what its own page knows about it. Every row of the library is made of these. -->
<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import { heroOf, madeOf, type Title } from '../search/brain/library';
  import Card from '../card/Title.svelte';
  import { factsAt } from './library';
  let { title, wide = false, large = false, card, saved, owner = false, featured, onopen, onplay, onsave, onfeature }: {
    title: Title; saved: boolean;
    /** Its wide picture, with its name under it. */
    wide?: boolean;
    /** For a row that shows its cards in another way, see `Title`. */
    card?: ComponentProps<typeof Card>['card'];
    /** One of a few worth stopping at: a large card, with its logo and what is always true of it. */
    large?: boolean;
    /** Looks after the server, so its menu has more in it. */
    owner?: boolean;
    /** Whether it stands on top of For You. */
    featured?: boolean;
    onopen: (id: string) => void; onplay: (title: Title, start?: boolean) => void; onsave: (id: string) => void;
    /** Leave it out for one that cannot stand there. */
    onfeature?: () => void;
  } = $props();
</script>

<Card title={{ id: title.id, name: title.name, tall: title.tall ?? title.wide ?? '', wide: title.wide ?? title.tall ?? '', facts: factsAt(title), ...(large && { logo: title.logo ?? undefined, line: heroOf(title).facts?.join(', ') }) }} {wide} caption={wide} {large} {card} kind={madeOf(title)} away={!title.here} {saved} {owner} {featured}
  onopen={() => onopen(title.id)} onplay={(start) => onplay(title, start)} onsave={() => onsave(title.id)} {onfeature} />
