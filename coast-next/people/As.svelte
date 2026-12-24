<!-- Coast as someone else has it: what is there for them and what they can ask for. Nothing they did, saved or wrote. -->
<script lang="ts">
  import { Card, Cell, Cells, Empty, Page, Section } from '../../coastal';
  import { from } from '../for-you/media';
  import { none, rights, rightOf, says } from './access';
  import type { People, Someone } from './people.svelte';
  let { who, people }: { who: Someone; people: People } = $props();
  const has = (id: string) => !none(people.can(who, id).value), now = (id: string) => says(rightOf(id), people.can(who, id).value);
  /** A made-up shelf for everything they can open. */
  const shelves = $derived([...(has('screen') ? (people.can(who, 'libraries').value as string[]) : []), ...['music', 'games', 'reading'].filter(has).map((id) => rightOf(id).label)]);
  const rest = $derived(rights.filter(({ id }) => !['screen', 'music', 'games', 'reading', 'libraries'].includes(id)));
  const there = $derived(rest.filter(({ id }) => has(id))), gone = $derived(rights.filter(({ id }) => !has(id)));
</script>

{#snippet nothing()}<Empty sky="night" title={who.suspended ? 'Suspended' : 'Nothing to open'} line={who.suspended ? `${who.name} can’t sign in now.` : 'No library is open to them.'} />{/snippet}

<Page>
  <Section title={`As ${who.name}`} list instead={who.suspended || !shelves.length ? nothing : undefined}>
    <Cells title="Can">
      {#each there as { id, label, icon } (id)}<Cell {icon} {label} value={now(id) === 'On' ? undefined : now(id)} />{/each}
    </Cells>
    <Cells title="Not there for them">
      {#if !gone.length}<Cell icon="check" label="Everything is" />{/if}
      {#each gone as { id, label, icon } (id)}<Cell {icon} {label} />{/each}
    </Cells>
  </Section>
  {#if !who.suspended}
    {#each shelves as shelf, i (shelf)}<Section title={shelf}>{#each from(i * 3).slice(0, 8) as title (title.id)}<Card name={title.name} art={title.tall} />{/each}</Section>{/each}
  {/if}
</Page>
