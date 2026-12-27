<!-- 2. A page like For You. The universe on top, and every phase a picture across the page with its titles in it. -->
<script lang="ts">
  import { Card, Hero, Page, Section, type Featured } from '../../coastal';
  import Does from './Does.svelte';
  import Titled from './Titled.svelte';
  import { plural, spell, longOf, wide, type Part, type Verse } from './universe.svelte';
  let { verse }: { verse: Verse } = $props();
  const u = $derived(verse.u), star = $derived(u.titles.find(({ name, out }) => name === u.star.split('@')[0] && out.startsWith(u.star.split('@')[1] ?? ''))!);
  const all = $derived<Featured>({ id: u.id, name: u.name, art: wide(star), tint: u.tint, facts: [plural(u.titles.length, 'title'), `${verse.done(u.titles)} seen`, spell(longOf(u.titles))], story: u.story, note: `Next, ${verse.next.name}` });
  /** The one that says most about it: the last that matters. */
  const face = (list: Part['list']) => list.findLast(({ weight }) => weight === 'essential') ?? list.at(-1)!;
  /** Where it goes on in there. */
  const start = (list: Part['list']) => { const at = list.findIndex((title) => !verse.seen.has(title.id)); return at < 0 ? 0 : at; };
  const others = $derived(u.strands.filter((strand) => !verse.main.includes(strand)).map((strand) => ({ strand, list: u.titles.filter((title) => title.strand === strand.id) })));
</script>

{#snippet hero()}<Hero titles={[all]}>{#snippet actions()}<Does {verse} title={verse.next} />{/snippet}</Hero>{/snippet}

<Page {hero}>
  {#each verse.parts as part (`${verse.order} ${part.id}`)}
    {@const best = face(part.list)}
    {#snippet row()}<Section title={verse.done(part.list) === part.list.length ? 'All seen' : `${verse.done(part.list)} of ${part.list.length} seen`} at={start(part.list)}>{#each part.list as title (title.id)}<Titled {verse} {title} />{/each}</Section>{/snippet}
    <Hero place="across" titles={[{ id: part.id, name: part.name, art: wide(best), tint: best.colours[0], facts: [verse.span(part.list), plural(part.list.length, 'title'), spell(longOf(part.list))] }]} {row} />
  {/each}
  {#each others as { strand, list } (strand.id)}<Section title={strand.name}>{#each list as title (title.id)}<Titled {verse} {title} />{/each}</Section>{/each}
  <Section title="Routes">{#each verse.routes as { value, label, list } (value)}<Card size="large" shape="wide" name={label} art={wide(list.at(-1)!)} line={`${plural(list.length, 'title')}, ${verse.done(list)} seen`} leads={{ icon: 'orbit', label: 'Follow' }} onclick={() => { verse.order = value; scrollTo({ top: 0 }); }} />{/each}</Section>
</Page>
