<!-- The page behind each line of the menu. For You has a row for every place, so the split shows there too. -->
<script lang="ts">
  import { Button, Card, Hero, Page, Section, Segmented, Stack, screen } from '../../coastal';
  import type { At, Menus } from './state.svelte';
  import { inside, said, type Place } from './splits';
  import { about, here as all, kinds, title, type Title } from './titles';
  let { menus, at, here }: { menus: Menus; at: At; here: boolean } = $props();
  const place = $derived(menus.one(at)), part = $derived(place?.parts?.find(({ id }) => id === at.part));
  const open = $derived(at.title ? title(at.title) : undefined);
  /** What someone came for stands first. */
  const first = (items: Title[]) => (at.find ? [...items].sort((one, other) => Number(other.id === at.find) - Number(one.id === at.find)) : items);
  const items = $derived(place ? first(inside(part ?? place)) : []);
  const heard = ({ kind }: Title) => kind === 'music' || kind === 'audiobook';
  /** What you do with it. A book you have twice has both. */
  const verbs = (one: Title) => (one.away || one.soon ? [] : one.both ? (['Read', 'Listen'] as const) : [heard(one) ? 'Listen' : one.kind === 'book' || one.kind === 'comic' ? 'Read' : 'Play'] as const);
  const signs = { Read: 'book', Listen: 'headphones', Play: 'play' } as const;
  /** Under all of it, the same split by what you are in the middle of. */
  const going = $derived(items.filter(({ done }) => done && done < 1));
  const like = $derived.by(() => {
    if (!open) return [];
    const { id, universe, collection, by, kind } = open, others = all.filter((one) => one.id !== id);
    return [
      { name: `Also in ${universe}`, items: others.filter((one) => universe && one.universe === universe) }, { name: `Also in the ${collection} collection`, items: others.filter((one) => collection && one.collection === collection) },
      { name: `More from ${by}`, items: others.filter((one) => by && one.by === by) }, { name: 'More like this', items: others.filter((one) => one.kind === kind) },
    ].filter(({ items }) => items.length);
  });
</script>

{#snippet cards(items: Title[])}{#each items as one (one.id)}<Card name={one.name} art={one.tall} shape={heard(one) ? 'square' : 'poster'} caption line={about(one)} badges={one.id === at.find ? [{ id: 'found', icon: 'eye', bare: true, label: 'What you looked for' }] : []} corners={{ 'top-left': ['found'] }} onclick={() => menus.go({ title: one.id })} />{/each}{/snippet}
{#snippet row({ id, name, ...place }: Place)}<Section title={name}>{@render cards(inside({ id, name, ...place }))}</Section>{/snippet}

<!-- On a phone there is no room for them beside the search, so they stand on the page. -->
{#snippet places()}{#if menus.form === 'strip' && screen.phone}<Section title="Places" alone list="whole">{#snippet end()}<Stack><Segmented label="Places" options={menus.along} bind:value={() => at.place ?? '', (place) => menus.go({ place: place || undefined })} /></Stack>{/snippet}{#snippet children()}{/snippet}</Section>{/if}{/snippet}

{#if open}
  {#snippet hero()}
    <Hero titles={[{ id: open.id, name: open.name, art: open.wide, path: open.by, facts: [open.both ? 'Book and audiobook' : kinds[open.kind].one, ...menus.ways(open).map(said)] }]} covered={!here}>
      {#snippet actions()}{#each verbs(open) as verb (verb)}<Button material="clear" icon={signs[verb]} label={verb} onclick={() => {}} />{/each}{/snippet}
    </Hero>
  {/snippet}
  <Page {hero}>{#each like as { name, items } (name)}<Section title={name}>{@render cards(items)}</Section>{/each}</Page>
{:else if place}
  {@const parts = place.parts ?? []}
  <Page>
    {@render places()}
    <Section title={place.name} shown={at.part ?? 'all'}>
      {#snippet end()}{#if parts.length > 1}<Segmented label="In {place.name}" options={[...(menus.split.own ? [] : [{ value: '', label: 'All' }]), ...parts.map(({ id, name }) => ({ value: id, label: name }))]} bind:value={() => at.part ?? '', (part) => menus.turn(part || undefined)} />{/if}{/snippet}
      {#snippet children(which)}{@const now = parts.find(({ id }) => id === which)}{@render cards(first(inside(now ?? place)))}{/snippet}
    </Section>
    {#if going.length && going.length < items.length}<Section title="Halfway">{@render cards(going)}</Section>{/if}
    {#if !part}{#each parts.filter(({ page }) => !page) as one (one.id)}{@render row(one)}{/each}{/if}
  </Page>
{:else}
  <Page>{@render places()}{#each menus.places as place (place.id)}{#if inside(place).length}{@render row(place)}{/if}{/each}</Page>
{/if}
