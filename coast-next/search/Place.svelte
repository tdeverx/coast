<!-- Wherever you are, made of the kit. Plain on purpose: this page is only here so the bar has somewhere to go. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Card, Hero, Page, Section, type Featured } from '../../coastal';
  import { badgesOf } from '../card/badges';
  import { places } from '../card/places.svelte';
  import type { At } from './brain/bar.svelte';
  import { heroOf, title, titles, universes, wideOf, worlds, type Title } from './brain/library';
  let { at, later, covered = false, from, onlater, onplace }: {
    at: At; later: string[];
    covered?: boolean;
    /** Where the trailer of a title was seen up to, in seconds. */
    from: (id: string) => number | undefined;
    onlater: (id: string) => void; onplace: (id: string, seconds: number) => void;
  } = $props();
  const open = $derived(at.title ? title(at.title) : undefined);
  const inside = $derived(universes.find((item) => at.world === 'universes' && item.name === at.page)?.inside ?? titles.filter((item) => item.here && item.medium === at.world));
  const lead = $derived(open ?? (at.page === 'For You' || at.world === 'universes' ? inside.find((item) => item.large) : undefined));
  // Read once for each title: where its trailer is goes on changing, and must not start it again.
  const shown = $derived(lead && (at.world === 'universes' ? { id: at.page, name: at.page, art: wideOf(lead), tint: lead.tint ?? undefined, facts: [`${inside.length} in your library`] } : heroOf(lead, { from: untrack(() => from(lead.id)) })));
  const shape = (item: Title) => (item.medium === 'listen' ? 'square' as const : 'poster' as const);
  /** Only what the library itself knows. */
  const badges = (item: Title) => badgesOf({ left: item.done && item.minutes ? Math.round(item.minutes * (1 - item.done)) : undefined, saved: later.includes(item.id) });
  const kept = $derived(at.page === 'Later' ? titles.filter((item) => later.includes(item.id) && item.medium === at.world) : []);
  const rows = $derived([
    ...(at.page === 'Later' && kept.length ? [{ name: 'Just saved', items: kept }] : []),
    { name: open ? 'More like this' : at.page === 'For You' ? 'Carry on' : at.page, items: inside.slice(1, 13) },
    { name: 'New to you', items: inside.slice(13, 25) }, { name: 'From your library', items: inside.slice(25, 37) },
  ].filter((row) => row.items.length));
</script>

{#snippet actions(it: Featured)}
  {#if open}
    <Button material="clear" icon="play" label="Play" onclick={() => {}} />
    <Button bare material="none" icon="bookmark" label="Keep for later" pressed={later.includes(it.id)} whenOn={{ label: 'Kept for later' }} onclick={() => onlater(it.id)} />
  {/if}
{/snippet}

{#snippet hero()}
  <Hero titles={[shown!]} {covered} {onplace} {actions} />
{/snippet}

<Page hero={shown ? hero : undefined}>
  {#each rows as row, i (row.name)}
    <Section title={i || lead ? row.name : `${worlds.find((world) => world.id === at.world)!.name}, ${row.name}`}>
      {#each row.items as item (item.id)}<Card art={item.tall ?? item.wide ?? undefined} name={item.name} shape={shape(item)} badges={badges(item)} corners={places.now[item.medium === 'listen' ? 'album' : 'film']} />{/each}
    </Section>
  {/each}
</Page>
