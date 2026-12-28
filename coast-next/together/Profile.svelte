<!--
  Someone's page, yours or a friend's. It is the one page of rows, and everything of this person is on it: nothing has to be chosen, and only the progress keeps its parts.
  At the top they take turns with what they said lately, in their own words. What someone doesn't share is a row that isn't there.
-->
<script lang="ts">
  import { Button, Deck, Hero, Page, Rank, Section, type Featured } from '../../coastal';
  import { useCore } from '../core/core.svelte';
  import * as pool from '../row-styles/pool';
  import Best from './Best.svelte';
  import { artOf, between, dateOf, near, nameOf, nights, saidBy, seen, shown, someone, top, when, yours, type Said, type Thing } from './data';
  import Going from './Going.svelte';
  import Night from './Night.svelte';
  import Now from './Now.svelte';
  import One from './One.svelte';
  import People from './People.svelte';
  import { keyOf, useCompany } from './state.svelte';
  let { name }: { name?: string } = $props();
  const core = useCore(), company = useCompany(), one = $derived(someone(name)), both = $derived(one.you ? undefined : between(one.name));
  const joined = $derived(company.joined(one.name)), whose = $derived(one.you ? 'You' : one.name);
  /** by hand: who keeps everything to themselves, to see what that looks like */
  const closed = $derived(one.name === 'Elio');
  const said = $derived(one.you ? [...company.said, ...yours] : saidBy(one.name));
  const quote = (it: Said) => ({ it, top: { ...(it.title ? shown(it.title, { logo: undefined }) : { art: artOf(it) }), id: `said ${it.key}`, name: `“${it.says}”`, face: one.face, facts: [whose, nameOf(it), it.where, when(it)] } as Featured });
  const quoted = $derived(closed ? [] : said.slice(0, 3).map(quote));
  const own = $derived(top(one, closed ? { story: `${one.name} keeps this page closed for now.`, facts: [`Friends since ${one.since}`] } : { note: one.now && !one.you ? `Watching ${one.now.thing.title!.name}` : undefined }));
  const read = (it: Said) => { company.close(); company.talk = it; core.hub = true; };
  const open = (thing: Thing) => { if (thing.title) core.open(thing.title.id); else core.openWork(thing.work!.kind, thing.work!.id); };
</script>

{#snippet actions({ id }: Featured)}
  {@const it = quoted.find(({ top }) => top.id === id)?.it}
  {#if it}{@const many = company.answers(it).length}{@const loved = company.signs(it)?.some(({ sign, by }) => sign === '❤️' && by?.includes(undefined))}
    <Button material="clear" icon="chat" label={many ? `${many} ${many === 1 ? 'answer' : 'answers'}` : one.you ? 'Add to it' : 'Answer'} onclick={() => read(it)} />
    {#if !one.you}<Button bare material="none" icon="heart" label="Love" pressed={!!loved} whenOn={{ label: 'Loved' }} onclick={() => company.feel(keyOf(it), '❤️')} />{/if}
    <Button bare material="none" icon="info" label="Learn more" onclick={() => open(it)} />
  {:else if closed}<Button material="clear" icon="eye" label={joined ? 'Asked' : 'Ask to see it'} onclick={() => company.join(one.name)} />
  {:else if one.you}<Button material="clear" icon="settings" label="Edit" onclick={() => {}} /><Button bare material="none" icon="eye" label="See it as a friend does" onclick={() => {}} />
  {:else if one.now}<Button material="clear" icon={joined ? 'check' : 'party'} label={joined ? (one.now.open ? 'You’re in' : 'You asked') : one.now.open ? 'Join' : 'Ask to join'} onclick={() => company.join(one.name)} /><Button bare material="none" icon="pin" label="Pin to the top" onclick={() => {}} />
  {:else}<Button material="clear" icon="party" label="Watch together" onclick={() => {}} /><Button bare material="none" icon="pin" label="Pin to the top" onclick={() => {}} />{/if}
{/snippet}
{#snippet hero()}<Hero titles={[own, ...quoted.map(({ top }) => top)]} {actions} />{/snippet}
{#snippet row(title: string, things: Thing[])}<Section {title} steps>{#each things as thing (thing.id)}<One one={thing} />{/each}</Section>{/snippet}

{#key one.name}<Page {hero}>{#if !closed}
  <Section title={one.you ? 'You said' : `${one.name} said`} steps>{#if one.now && !one.you}<Now who={one} />{/if}{#each said as it (it.key)}<One one={it} line={`${it.where}: ${it.line}`} stars={it.stars} wide />{/each}</Section>
  <Going who={one} />
  <Best title="Movies" things={one.movies} />
  <Best title="Shows" things={one.shows} />
  <Section title="Music" foot steps>{#each one.albums as { id, work } (id)}<Deck as="record" name={work!.name} line={work!.line} arts={[work!.art]} onclick={() => core.openWork('album', work!.id)} />{/each}</Section>
  {@render row('Books and comics', [...one.books, ...one.comics])}
  <Best title="Games" things={one.games} />
  <Section title="Lists" foot steps>{#each one.lists as { name, line, of } (name)}<Deck {name} {line} arts={of.map(({ title }) => pool.tallOf(title!))} onclick={() => {}} />{/each}</Section>
  <Section title="Looking forward to" steps>{#each one.waits as { title, days } (title.id)}<Rank place={dateOf(days)} label={near(days)} art={pool.wideOf(title)}><One one={seen(title)} /></Rank>{/each}</Section>
  {#if both}
    {@render row(`You and ${one.name} both love`, both.both)}
    {@render row('Where you disagree', both.apart)}
    {@render row(`${one.name} loves, new to you`, both.fresh)}
  {/if}
  <Section title={one.you ? 'Nights with friends' : 'Nights together'} steps>{#each nights(one.name) as night (night.thing.id)}<Night {night} />{/each}</Section>
  <People title={one.you ? 'Friends' : 'Friends you share'} but={one.name} alike />
{/if}</Page>{/key}
