<!-- A network or a studio. `wall`: what it made stands behind its name. `time`: this week, what is coming and every decade. `all`: everything at once. `one`: the three of them on one page, approved (Taylor, 27 December), with everything last, as it goes on for as long as there is more. -->
<script lang="ts">
  import { Button, Card, Cell, Cutout, Guide, Hero, Page, Rank, Section, Segmented, Text, World } from '../../coastal';
  import { decadesOf, houses, says as clock, wallOf, weekOf, wide, type House } from './data';
  import type { Does } from './ideas';
  import Posters from './Posters.svelte';
  import type { Title } from '../search/brain/library';
  let { as = 'wall', it, does, covered = false }: { as?: 'wall' | 'time' | 'all' | 'one'; it: House; does: Does; covered?: boolean } = $props();
  let follows = $state(false), which = $state('all');
  const none = () => {};
  const here = $derived(it.titles.filter((one) => one.here)), away = $derived(it.titles.filter((one) => !one.here)), newest = $derived(it.titles.filter((one) => one.large ?? one.wide).sort((a, b) => (b.year ?? 0) - (a.year ?? 0)).slice(0, 6)), decades = $derived(decadesOf(it.titles));
  const lead = $derived(as === 'time' && it.lead.large ? it.lead : undefined);
  const parts = [{ value: 'all', label: 'All' }, { value: 'here', label: 'In your library' }, { value: 'away', label: 'Not yet' }];
  const shown = (which: string) => it.titles.filter((one) => which === 'all' || one.here === (which === 'here'));
  const year = (one: Title) => String(one.year ?? '');
</script>

{#snippet more()}<Cell icon="link" label="On TMDB" onclick={none} />{/snippet}
{#snippet actions()}
  <Button material="clear" icon="bell" label="Follow" pressed={follows} whenOn={{ icon: 'check', label: 'Following' }} onclick={() => (follows = !follows)} />
  <Button bare material="none" icon="more" label="More" menu={more} />
{/snippet}
{#snippet hero()}<Hero {covered} {actions} titles={[{ id: `${it.id} ${as}`, name: it.name, ...(lead ? { art: wide(lead), tint: lead.tint ?? undefined } : { wall: wallOf(it) }), facts: [it.kind, `Since ${it.since}`, `${it.titles.length} titles`], story: it.story, note: lead || (as === 'one' && it.kind === 'Network') ? `Now on: ${it.lead.name}` : `${here.length} in your library` }]} />{/snippet}
{#snippet through()}<Section title="Through the years" steps>{#each decades as { decade, titles } (decade)}{#each titles as one, i (one.id)}{#snippet card()}<Posters all={[one]} {does} line={year} />{/snippet}{#if i}{@render card()}{:else}<Rank place={`${String(decade).slice(2)}s`} art={wide(one)}>{@render card()}</Rank>{/if}{/each}{/each}</Section>{/snippet}
{#snippet choices()}<Segmented label="Which" options={parts} bind:value={which} />{/snippet}
{#snippet everything()}<Text role="title">Everything from</Text><Cutout text={it.name} art={wide(it.lead)} onclick={as === 'all' ? () => does.go(4) : undefined} />{/snippet}
{#snippet others()}<Section title="More networks and studios" steps>{#each houses.filter(({ id }) => id !== it.id) as one (one.id)}<World as="wall" name={one.name} arts={wallOf(one).slice(0, 14)} onclick={() => does.house(one.id)} />{/each}</Section>{/snippet}
{#snippet week()}{#if it.kind === 'Network'}<Section title="This week"><Guide channels={weekOf(it)} start={20 * 60} says={clock}>{#snippet children(one, picture)}<Card name={one.name} line={one.line} {picture} shape="wide" onclick={() => does.open(one.id.split(' ')[0]!)} />{/snippet}</Guide></Section>{/if}{/snippet}
{#snippet latest()}{#if newest.length}<Section title="Newest" steps><Posters all={newest} {does} large /></Section>{/if}{/snippet}
{#snippet best()}<Section title={`Best of ${it.name}`} foot steps>{#each it.titles.slice(0, 10) as one, i (one.id)}<Rank place={i + 1} art={one.tall ?? undefined}><Posters all={[one]} {does} /></Rank>{/each}</Section>{/snippet}
{#snippet whole()}<Section title={`Everything from ${it.name}`} says={everything} end={choices} list="cards" shown={which}>{#snippet children(which)}<Posters all={shown(which)} {does} />{/snippet}</Section>{/snippet}

{#if as === 'all'}
  <Page>{@render whole()}</Page>
{:else if as === 'one'}
  <Page {hero}>
    {@render week()}
    {@render latest()}
    {@render best()}
    {@render through()}
    {@render whole()}
  </Page>
{:else if as === 'time'}
  <Page {hero}>
    {@render week()}
    {@render latest()}
    {@render through()}
    {@render others()}
  </Page>
{:else}
  <Page {hero}>
    <Section title="In your library" steps href="#6"><Posters all={here} {does} /></Section>
    {@render best()}
    <Section title="Not in your library yet" steps><Posters all={away} {does} /></Section>
    {@render through()}
    {@render others()}
  </Page>
{/if}
