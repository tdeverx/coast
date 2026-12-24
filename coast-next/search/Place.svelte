<!-- Wherever you are, made of the kit. Plain on purpose: this page is only here so the bar has somewhere to go. -->
<script lang="ts">
  import { Hero, Media, Page, Section, Stack, Text } from '../../coastal';
  import type { At } from './brain/bar.svelte';
  import { about, title, titles, universes, wideOf, worlds, type Title } from './brain/library';
  let { at, later }: { at: At; later: string[] } = $props();
  const open = $derived(at.title ? title(at.title) : undefined);
  const inside = $derived(universes.find((item) => at.world === 'universes' && item.name === at.page)?.inside ?? titles.filter((item) => item.here && item.medium === at.world));
  const lead = $derived(open ?? (at.page === 'For You' || at.world === 'universes' ? inside.find((item) => item.large) : undefined));
  const shape = (item: Title) => (item.medium === 'listen' ? 'square' as const : 'poster' as const);
  const kept = $derived(at.page === 'Later' ? titles.filter((item) => later.includes(item.id) && item.medium === at.world) : []);
  const rows = $derived([
    ...(at.page === 'Later' && kept.length ? [{ name: 'Just saved', items: kept }] : []),
    { name: open ? 'More like this' : at.page === 'For You' ? 'Carry on' : at.page, items: inside.slice(1, 13) },
    { name: 'New to you', items: inside.slice(13, 25) }, { name: 'From your library', items: inside.slice(25, 37) },
  ].filter((row) => row.items.length));
</script>

{#snippet hero()}
  <Hero art={wideOf(lead)}><Stack gap="nest"><Text as="h1" role="hero">{at.world === 'universes' ? at.page : lead!.name}</Text><Text quiet>{at.world === 'universes' ? `${inside.length} in your library` : about(lead!)}</Text></Stack></Hero>
{/snippet}

<Page hero={lead && wideOf(lead) ? hero : undefined}>
  {#each rows as row, i (row.name)}
    <Section title={i || lead ? row.name : `${worlds.find((world) => world.id === at.world)!.name}, ${row.name}`}>
      {#each row.items as item (item.id)}<Media art={item.tall ?? item.wide ?? undefined} name={item.name} shape={shape(item)} />{/each}
    </Section>
  {/each}
</Page>
