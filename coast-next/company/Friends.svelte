<!-- What there is of all your friends, in one of the ways to have it. The fourth has no page of its own, so it isn't in here. -->
<script lang="ts">
  import { Button, Heads, Hero, Lazy, Link, Page, Rank, Section, Text, type Featured } from '../../coastal';
  import { useCore } from '../core/core.svelte';
  import Back from './Back.svelte';
  import { and, did, facesOf, faceOf, loved, names, planned, same, shown, someone, watching, words, type Did } from './data';
  import Nights from './Night.svelte';
  import Now from './Now.svelte';
  import One from './One.svelte';
  import People from './People.svelte';
  import { useCompany } from './state.svelte';
  const core = useCore(), company = useCompany(), take = $derived(core.take);
  const live = watching.slice(0, 3).map((one) => ({ one, top: shown(one.now!.thing.title!, { path: `${one.name} is watching`, facts: [one.now!.at, `${one.now!.left} min left`] }) }));
  const quoted = words.filter(({ title }) => title).slice(0, 4).map((one) => ({ one, top: shown(one.title!, { id: `said ${one.id}`, name: `“${one.says}”`, logo: undefined, face: faceOf(one.who[0]!), facts: [and(one.who), one.title!.name, ...(one.stars ? [`${one.stars} stars`] : [])] }) }));
  /** Whoever did something last comes first, and whoever is on something before them. */
  const everyone = names.map(someone).sort((one, other) => Number(!!other.now) - Number(!!one.now));
  const read = (one: Did) => { company.talk = one; core.hub = true; };
</script>

{#snippet actions({ id }: Featured)}
  {@const on = live.find(({ top }) => top.id === id)?.one}{@const said = quoted.find(({ top }) => top.id === id)?.one}
  {#if on}<Button material="clear" icon={company.joined(on.name) ? 'check' : 'party'} label={company.joined(on.name) ? (on.now!.open ? 'You’re in' : 'You asked') : on.now!.open ? 'Join' : 'Ask to join'} onclick={() => company.join(on.name)} /><Button bare material="none" icon="info" label="Learn more" onclick={() => core.open(on.now!.thing.id)} />
  {:else if said}<Button material="clear" icon="chat" label="Answer" onclick={() => read(said)} /><Button bare material="none" icon="info" label="Learn more" onclick={() => core.open(said.id)} />{/if}
{/snippet}
{#snippet hero()}<Hero titles={(take === 3 ? quoted : live).map(({ top }) => top)} {actions} />{/snippet}

{#if take === 2}<Page><Lazy label="Friends" gap="section" items={everyone} key={({ name }) => name} kind={() => 'friend'}>{#snippet children(one)}
  {#snippet says()}<Heads faces={[one.face]} /><Link role="title" label={one.name} href={core.hrefOf({ page: 'profile', id: one.name })} />{/snippet}
  <Section title={one.name} {says} steps>{#if one.now}<Now who={one} />{/if}{#each did[one.name]! as thing (thing.id)}<One one={thing} />{/each}</Section>
{/snippet}</Lazy></Page>
{:else if take === 3}<Page {hero}><Back /></Page>
{:else}<Page {hero}>
  <Section title="On right now" steps>{#each watching as one (one.name)}<Now who={one} named />{/each}</Section>
  <People />
  <Section title="Loved by more than one" steps>{#each loved as { thing, who } (thing.id)}<Rank as="votes" size={0.6 + who.length * 0.1} faces={facesOf(who)}><One one={thing} /></Rank>{/each}</Section>
  <Section title="What they said" steps>{#each words as one (one.id)}<One {one} who={one.who} />{/each}</Section>
  <Section title="Planned together" steps>{#each planned as night (night.thing.id)}<Nights {night} />{/each}</Section>
  <Section title="In the middle of the same" steps>{#each same as { thing, who } (thing.id)}<One one={thing} who={[who]} wide />{/each}</Section>
  {#each names.slice(0, 5) as name, i (name)}
    {#snippet says()}<Heads faces={facesOf([name])} /><Text role="title">{name} loved these</Text>{/snippet}
    {@const one = someone(name)}
    <Section title={`${name} loved these`} {says} steps>{#each i % 3 === 1 ? [...one.books, ...one.games] : i % 3 === 2 ? one.shows : one.movies as thing (thing.id)}<One one={thing} />{/each}</Section>
  {/each}
</Page>{/if}
