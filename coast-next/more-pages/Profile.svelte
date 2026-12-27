<!-- A profile, yours or a friend's. `cover`: who they are and what they are in. `shelf`: what they love, large. `two`: what is between the two of you. -->
<script lang="ts">
  import { Button, Card, Cell, Crowd, Deck, Hero, Kept, Page, Rating, Section, Stub, Text, type Featured } from '../../coastal';
  import Progress from '../progress/Progress.svelte';
  import { title } from '../search/brain/library';
  import { behind, between, favourites, going, hers, kept, lists, mira, morgan, near, rated, wide } from './data';
  import type { Does } from './ideas';
  import Posters from './Posters.svelte';
  let { as = 'cover', yours, does, covered = false, onfriend }: { as?: 'cover' | 'shelf' | 'two'; yours: boolean; does: Does; covered?: boolean; onfriend: (id: string) => void } = $props();
  const none = () => {};
  let stars = $state(5), invited = $state(false);
  const you = $derived(yours ? { name: morgan.name, face: morgan } : { name: mira.name, face: { name: mira.name, art: mira.art } });
  const back = $derived(yours ? behind : hers.behind), loves = $derived(yours ? favourites : hers.favourites);
  const lead = $derived<Featured>({
    id: `${you.name} ${as}`, name: you.name, face: you.face, art: wide(back), tint: back.tint ?? undefined,
    facts: yours ? ['Online', 'Here since 2023', '214 movies', '61 shows'] : ['Open to join', `${mira.match}% your taste`, '388 movies', '92 shows'],
    note: yours ? `${near.length} friends` : 'Watching Lanterns, 24 min left',
  });
  const given = $derived(rated.find(({ value }) => value === stars) ?? rated[0]!);
</script>

{#snippet cell()}<Cell icon="link" label="Copy link" onclick={none} />{#if !yours}<Cell icon="minus" label="Remove friend" danger onclick={none} />{:else}<Cell icon="image" label="Picture behind it" onclick={none} />{/if}{/snippet}
{#snippet actions()}
  {#if yours}<Button material="clear" icon="settings" label="Edit" onclick={none} />{:else}<Button material="clear" icon="party" label="Watch together" pressed={invited} whenOn={{ icon: 'check', label: 'Invited' }} onclick={() => (invited = !invited)} /><Button bare material="none" icon="chat" label="Message" onclick={none} />{/if}
  <Button bare material="none" icon="more" label="More" menu={cell} />
{/snippet}
{#snippet hero()}<Hero titles={[lead]} {covered} {actions} />{/snippet}
{#snippet keeps()}<Section title={yours ? 'What you keep up' : `What ${you.name} keeps up`} foot steps>{#each yours ? kept : hers.kept as one (one.name)}<Kept {...one} />{/each}</Section>{/snippet}
{#snippet listed()}<Section title="Lists" foot steps>{#each lists as { name, line, titles } (name)}<Deck {name} {line} arts={titles.map(({ tall }) => tall!)} onclick={none} />{/each}</Section>{/snippet}
{#snippet watching()}<Progress profile titles={going} saved={does.saved} owner onopen={does.open} onplay={(id, start) => { const one = title(id); if (one) does.play(one, start); }} onsave={does.keep} />{/snippet}

{#if as === 'cover'}
  {#snippet gave()}<Text role="title">{yours ? 'You gave these' : `${you.name} gave these`}</Text><Rating value={stars} label="How many stars" onchange={(value) => (stars = Math.max(1, Math.round(value)))} />{/snippet}
  <Page {hero}>
    {@render watching()}
    <Section title="Favourites" steps><Posters all={loves} {does} /></Section>
    {@render keeps()}
    <Section title={yours ? 'You gave these' : `${you.name} gave these`} says={gave} steps shown={String(given.value)}>{#snippet children()}<Posters all={given.list} {does} />{/snippet}</Section>
    {@render listed()}
    <Section title="Friends" steps>{#each near as { id, name, art, match } (id)}<Card shape="circle" caption {name} {art} line={`${match}% alike`} onclick={() => onfriend(id)} />{/each}</Section>
  </Page>
{:else if as === 'shelf'}
  <Page {hero}>
    <Section title={yours ? 'What you love' : `What ${you.name} loves`} size="large" steps><Posters all={loves} {does} corners={{ 'top-left': [], 'top-right': [], 'bottom-left': [], 'bottom-right': [] }} /></Section>
    <Section title={yours ? 'How you rate' : `How ${you.name} rates`} foot steps>{#each rated as { value, list, many } (value)}<Deck as="stack" name={value === 1 ? '1 star' : `${value} stars`} line={`${many} titles`} many={Math.ceil(many / 8)} arts={list.map(({ tall }) => tall!)} onclick={none} />{/each}</Section>
    {@render keeps()}
    {@render watching()}
    {@render listed()}
  </Page>
{:else if yours}
  <Page {hero}>
    <Section title="Closest to your taste" list="whole"><Crowd label="Closest to your taste" people={near.map(({ id, name, art, match }) => ({ name, art, line: `${match}%`, near: Math.max(0, (match - 50) / 50), open: () => onfriend(id) }))} /></Section>
    {@render keeps()}
    <Section title="Friends love these, new to you" steps><Posters all={between.theirs} {does} /></Section>
    {@render watching()}
  </Page>
{:else}
  <Page {hero}>
    <Section title={`${you.name} loves these, new to you`} steps><Posters all={between.theirs} {does} /></Section>
    <Section title="You both love" steps><Posters all={between.both} {does} /></Section>
    <Section title="Your nights together" steps>{#each between.nights as { one, day, line } (one.id)}<Stub {day} {line} art={wide(one)} faces={[mira.face]}><Card name={one.name} art={one.tall ?? undefined} onclick={() => does.open(one.id)} /></Stub>{/each}</Section>
    <Section title="What you keep up together" foot steps>{#each between.kept as one (one.name)}<Kept {...one} />{/each}</Section>
    <Section title={`You love these, new to ${you.name}`} steps><Posters all={between.yours} {does} /></Section>
  </Page>
{/if}
