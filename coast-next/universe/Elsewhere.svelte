<!-- 8. The same tracker under a collection, a show, a book, a series of books and comics, to see that one piece does for all. Not a design for those pages. -->
<script lang="ts">
  import { Button, Card, Frames, Hero, Page, type Featured } from '../../coastal';
  import { other } from './other.svelte';
  import type { Verse } from './universe.svelte';
  let { verse: _ }: { /** Every idea gets one. These have nothing to do with it. */ verse: Verse } = $props();
  const kind = $derived(other.kind), one = $derived(other.one), shape = $derived(kind.row === 'wide' ? 'wide' : 'poster');
  /** A book has one cover, and no picture for each chapter. */
  const items = $derived(kind.row ? kind.ones : [{ ...kind.ones[0]!, id: kind.id, name: kind.name, tall: kind.wide }]);
  const title = $derived<Featured>({ id: `${kind.id} ${kind.row ? one.id : ''}`, name: kind.row ? one.name : kind.name, path: kind.row ? kind.name : one.name, art: one.wide ?? kind.wide, facts: kind.facts, story: kind.story });
</script>

{#snippet actions(_: Featured)}<Button material="clear" icon={kind.verb === 'Continue' ? 'play' : 'book'} label={one === other.now ? kind.verb : kind.verb === 'Continue' ? 'Play' : 'Read'} />{/snippet}
{#snippet row()}{#key kind.id}<Frames label={kind.name} {items} key={({ id }) => id} above bind:at={() => (kind.row ? kind.ones.indexOf(one) : 0), (i) => { if (kind.row) other.show(i); }}>{#snippet children(item, middle, bring)}<Card size="small" {shape} name={item.name} art={(kind.row === 'wide' ? item.wide : item.tall)!} caption={false} aside={!middle} onclick={bring} />{/snippet}</Frames>{/key}{/snippet}
{#snippet hero()}<Hero place="across" full titles={[title]} {actions} {row} />{/snippet}

<Page {hero} />
