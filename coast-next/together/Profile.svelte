<!--
  Someone's page, yours or a friend's. It is the one page of rows, and everything of this person is on it: nothing has to be chosen, and only the progress keeps its parts.
  The top is theirs: they pick what stands behind their name and what it says, and it stays that way. What they think and what they said are rows of their own. What someone doesn't share is a row that isn't there.
-->
<script lang="ts">
  import { Button, Deck, Hero, Page, Rank, Section, type Featured } from '../../coastal';
  import { useCore } from '../core/core.svelte';
  import * as pool from '../row-styles/pool';
  import Best from './Best.svelte';
  import { behindOf, between, dateOf, near, names, nights, pictureOf, reviewsBy, saidBy, seen, someone, top, wallOf, yours, type Thing } from './data';
  import Going from './Going.svelte';
  import Line from './Line.svelte';
  import Night from './Night.svelte';
  import Now from './Now.svelte';
  import One from './One.svelte';
  import People from './People.svelte';
  import Review from './Review.svelte';
  import { useCompany, type Look } from './state.svelte';
  let { name }: { name?: string } = $props();
  const core = useCore(), company = useCompany(), one = $derived(someone(name)), both = $derived(one.you ? undefined : between(one.name));
  const joined = $derived(company.joined(one.name));
  /** by hand: who keeps everything to themselves, to see what that looks like */
  const closed = $derived(one.name === 'Elio');
  const said = $derived(one.you ? [...company.said, ...yours] : saidBy(one.name)), thought = $derived(one.you ? [...company.reviewed.filter(({ says, stars }) => says || stars), ...reviewsBy(one.name)] : reviewsBy(one.name));
  /** by hand: how each friend set theirs, so that no two look alike */
  const theirs = (i: number): Look => ({ as: (['picture', 'wall', 'picture', 'glow'] as const)[i % 4]!, art: i % 4, story: '', since: i % 3 !== 1, friends: true, now: true });
  const look = $derived(one.you ? company.look : theirs(names.indexOf(one.name)));
  const own = $derived.by((): Featured => {
    if (closed) return top(one, { story: `${one.name} keeps this page closed for now.`, facts: [`Friends since ${one.since}`] });
    const all = behindOf(one), behind = all[look.art % all.length]!, facts = one.you ? [...(look.since ? [`Here since ${one.since}`] : []), ...(look.friends ? [`${names.length} friends`] : [])] : [`${one.match}% alike`, ...(look.since ? [`Friends since ${one.since}`] : [])];
    return top(one, { facts, story: look.story.trim() || one.story, tint: behind.tint ?? undefined, art: look.as === 'picture' ? pictureOf(behind) : undefined, wall: look.as === 'wall' ? wallOf(one) : undefined, note: look.now && one.now && !one.you ? `Watching ${one.now.thing.title!.name}` : undefined });
  });
  const edit = () => { company.editing = true; core.hub = true; };
</script>

{#snippet actions()}
  {#if closed}<Button material="clear" icon="eye" label={joined ? 'Asked' : 'Ask to see it'} onclick={() => company.join(one.name)} />
  {:else if one.you}<Button material="clear" icon="settings" label="Make it yours" onclick={edit} />
  {:else if one.now}<Button material="clear" icon={joined ? 'check' : 'party'} label={joined ? (one.now.open ? 'You’re in' : 'You asked') : one.now.open ? 'Join' : 'Ask to join'} onclick={() => company.join(one.name)} /><Button bare material="none" icon="pin" label="Pin to the top" onclick={() => {}} />
  {:else}<Button material="clear" icon="party" label={joined ? 'Asked' : 'Watch together'} onclick={() => company.join(one.name)} /><Button bare material="none" icon="pin" label="Pin to the top" onclick={() => {}} />{/if}
{/snippet}
{#snippet hero()}<Hero titles={[own]} {actions} />{/snippet}
{#snippet row(title: string, things: Thing[])}<Section {title} steps>{#each things as thing (thing.id)}<One one={thing} />{/each}</Section>{/snippet}

{#key one.name}<Page {hero}>{#if !closed}
  {#if one.now && !one.you}<Section title="Watching now" steps><Now who={one} /></Section>{/if}
  <Section title="Reviews" list>{#each thought as it (it.key)}<Review one={it} on="person" />{/each}</Section>
  <Section title="Comments" foot steps>{#each said as it (it.key)}<Line one={it} />{/each}</Section>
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
