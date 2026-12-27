<!-- Someone: who they are and what they were in. `known` starts with what they are known for, `roles` is everyone they have been. -->
<script lang="ts">
  import { Button, Card, Cell, Cutout, Deck, Hero, Page, Rank, Section, Segmented, Stack, Text } from '../../coastal';
  import Poster from '../title/Poster.svelte';
  import { decadesOf, inLibrary, person, wide, years, type Role } from './data';
  import type { Does } from './ideas';
  import Posters from './Posters.svelte';
  let { as = 'known', does, covered = false }: { as?: 'known' | 'roles'; does: Does; covered?: boolean } = $props();
  let follows = $state(false), which = $state('all');
  const none = () => {};
  const parts = [{ value: 'all', label: 'All' }, { value: 'here', label: 'In your library' }, { value: 'away', label: 'Not yet' }];
  const shown = (which: string) => years.filter(({ title }) => which === 'all' || title.here === (which === 'here'));
  const roleOf = (id: string) => person.roles.find(({ title }) => title.id === id)?.as;
</script>

{#snippet more()}<Cell icon="link" label="On TMDB" onclick={none} /><Cell icon="list" label="Every role" onclick={() => does.go(3)} />{/snippet}
{#snippet actions()}
  <Button material="clear" icon="bell" label="Follow" pressed={follows} whenOn={{ icon: 'check', label: 'Following' }} onclick={() => (follows = !follows)} />
  <Button bare material="none" icon="more" label="More" menu={more} />
{/snippet}
{#snippet hero()}<Hero {covered} {actions} titles={[{ id: person.name, name: person.name, face: { name: person.name, art: person.art }, wall: person.roles.map(({ title }) => title.tall!), facts: [person.does, person.born, person.from], story: person.story, note: `${inLibrary.length} in your library` }]} />{/snippet}
{#snippet choices()}<Segmented label="Which" options={parts} bind:value={which} />{/snippet}
{#snippet role(one: Role)}<Poster title={one.title} more={{ caption: true, name: one.as, line: `${one.title.name}, ${one.title.year}` }} saved={does.saved(one.title.id)} owner onopen={does.open} onplay={does.play} onsave={does.keep} />{/snippet}

{#if as === 'known'}
  <Page {hero}>
    <Section title="Known for" steps>{#each person.roles.slice(0, 8) as one (one.title.id)}{@render role(one)}{/each}</Section>
    <Section title="Through the years" steps href="#3">{#each decadesOf(years.map(({ title }) => title)) as { decade, titles } (decade)}{#each titles as one, i (one.id)}{#snippet card()}<Posters all={[one]} {does} line={({ id, year }) => `${roleOf(id)}, ${year}`} />{/snippet}{#if i}{@render card()}{:else}<Rank place={`${String(decade).slice(2)}s`} art={wide(one)}>{@render card()}</Rank>{/if}{/each}{/each}</Section>
    <Section title="Often together" foot steps>{#each person.with.filter(({ titles }) => titles.length > 1) as { name, art, line, titles } (name)}{#if art}<Deck as="person" {name} {line} arts={[art, ...titles.map(({ tall }) => tall!)]} onclick={() => does.person(name)} />{:else}<Card shape="circle" caption {name} {line} onclick={() => does.person(name)} />{/if}{/each}</Section>
    <Section title="Behind the camera" steps><Posters all={person.made} {does} line={() => 'Producer'} /></Section>
  </Page>
{:else}
  <!-- Everyone they have been, as large as a name can be, each through the picture of its title. -->
  {#snippet says()}<Text as="h1" role="hero">{person.name}</Text>{/snippet}
  <Page>
    <Section title={person.name} {says} end={choices} list="whole" shown={which}>{#snippet children(which)}<Stack across="wrap" gap="section">{#each shown(which) as one (one.title.id)}<Stack gap="nest"><Cutout large text={one.as} art={one.title.tall ?? undefined} onclick={() => does.open(one.title.id)} /><Text quiet>{one.title.name}, {one.title.year}{one.note ? `, ${one.note}` : ''}</Text></Stack>{/each}</Stack>{/snippet}</Section>
  </Page>
{/if}
