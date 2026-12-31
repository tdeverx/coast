<!-- Everyone in a title and everyone who made it. Its name is cut out of its own picture and leads back. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Card, Cutout, Page, Section, Segmented, Text, Waiting } from 'coastal';
  import type { CreditedPeople } from '#lib/media/details.js';
  import { creditRoles } from '#lib/media/credits.js';
  import type { MediaView } from '#lib/ui/types.js';
  import { goto } from '$app/navigation';
  import { whileEmpty } from '../empty.svelte';
  import { picturesOf, smallOf } from '../pictures';
  import { useBar } from '../search/bar.svelte';
  import { nameOf } from '../titles';
  import { Asked } from './asked.svelte';
  import { meets } from './leads.svelte';
  import Lost from '../Lost.svelte';
  import { personHref } from './makers';
  let { id, onname }: { id: string; onname?: (name: string) => void } = $props();
  /** by hand: as many as fill a large screen, and each time its end comes near as many again */
  const MANY = 60;
  let part = $state('cast'), shown = $state(MANY);
  const asked = $derived.by(() => { const path = `media/${id}/cast`; return untrack(() => new Asked<CreditedPeople & { item: MediaView }>(path)); });
  $effect(() => { const mine = asked; untrack(() => void mine.load()); return mine.stop; });
  const bar = useBar();
  const all = $derived(asked.answer), item = $derived(all?.item);
  $effect(() => { if (item) { const { kind } = item, name = nameOf(item); untrack(() => { bar.kind = kind; onname?.(`Everyone in ${name}`); }); } });
  $effect(() => { void part; untrack(() => { shown = MANY; }); });
  whileEmpty(() => asked.stage === 'loading');
  const people = (which: string) => (which === 'crew' ? all?.crew : all?.cast) ?? [];
  const options = $derived([{ value: 'cast', label: `Cast, ${all?.cast.length ?? 0}` }, { value: 'crew', label: `Crew, ${all?.crew.length ?? 0}` }]);
  const says = (character: string) => { const { preview, remaining } = creditRoles(character); return [preview, remaining && `and ${remaining} more`].filter(Boolean).join(' ') || undefined; };
  const lost = $derived(asked.stage === 'gone' || asked.stage === 'failed' ? asked.stage : undefined);
</script>

{#snippet hero()}<Lost stage={lost!} what="title" onretry={() => asked.load()} />{/snippet}
{#snippet named()}<Text role="title">Everyone in</Text>{#if item}<Cutout text={nameOf(item)} art={picturesOf(item, true)[0]} onclick={() => void goto(`/media/${item.id}`)} />{/if}{/snippet}
{#snippet end()}<Segmented label="Who" {options} bind:value={part} />{/snippet}
{#snippet waiting()}{#if all}<Text>Nobody is known yet.</Text>{:else}<Waiting shape="circle" caption />{/if}{/snippet}

<Page hero={lost ? hero : undefined}>
  {#if !lost}
    <Section title={item ? `Everyone in ${nameOf(item)}` : 'Everyone'} says={named} end={all?.crew.length ? end : undefined} list="cards" shown={part} instead={people(part).length ? undefined : waiting} onend={people(part).length > shown ? () => (shown += MANY) : undefined}>
      {#snippet children(which)}{#each people(which).slice(0, shown) as person (person.id)}{@const line = says(person.character)}<Card shape="circle" caption name={person.name} {line} art={smallOf(person.portrait)} icon="user" href={personHref(person.id)} onclick={meets({ id: person.id, name: person.name, art: person.portrait, line })} />{/each}{/snippet}
    </Section>
  {/if}
</Page>
