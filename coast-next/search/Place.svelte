<!-- Wherever you are: the page of a film or a series, or else a plain one, which is only here so the bar has somewhere to go. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Hero, Page, Section } from '../../coastal';
  import { alike, pageOf } from '../title/library';
  import Marks from '../title/Marks.svelte';
  import type { Pick } from '../title/play';
  import Poster from '../title/Poster.svelte';
  import TitlePage from '../title/TitlePage.svelte';
  import type { At } from './brain/bar.svelte';
  import { heroOf, title, titles, universes, wideOf, worlds, type Title } from './brain/library';
  let { at, later, covered = false, owner = false, featured, from, onlater, onplace, onplay = () => {}, onopen = () => {}, onfeature }: {
    at: At; later: string[];
    covered?: boolean;
    /** Looks after the server, so menus have more in them. */
    owner?: boolean;
    /** Where the trailer of a title was seen up to, in seconds. */
    from: (id: string) => number | undefined;
    onlater: (id: string) => void; onplace: (id: string, seconds: number) => void;
    onplay?: (title: Title, pick?: Pick, start?: boolean) => void;
    onopen?: (id: string) => void;
    /** Whether a title stands on top of For You, and what puts it there or takes it away. For whoever looks after the server. */
    featured?: (id: string) => boolean; onfeature?: (id: string) => void;
  } = $props();
  const whole = $derived(at.title && at.world === 'watch' ? pageOf(at.title) : undefined);
  const open = $derived(at.title ? title(at.title) : undefined);
  const inside = $derived(universes.find((item) => at.world === 'universes' && item.name === at.page)?.inside ?? titles.filter((item) => item.here && item.medium === at.world));
  const lead = $derived(open ?? (at.page === 'For You' || at.world === 'universes' ? inside.find((item) => item.large) : undefined));
  // Read once for each title: where its trailer is goes on changing, and must not start it again.
  const shown = $derived(lead && (at.world === 'universes' ? { id: at.page, name: at.page, art: wideOf(lead), tint: lead.tint ?? undefined, facts: [`${inside.length} in your library`] } : heroOf(lead, { from: untrack(() => from(lead.id)) })));
  const kept = $derived(at.page === 'Later' ? titles.filter((item) => later.includes(item.id) && item.medium === at.world) : []);
  /** All but the one on top. */
  const rest = $derived(inside.filter((item) => item.id !== lead?.id));
  const rows = $derived([
    ...(at.page === 'Later' && kept.length ? [{ name: 'Just added', items: kept }] : []),
    { name: open ? 'More like this' : at.page === 'For You' ? 'New to you' : at.page, items: rest.slice(0, 12) }, { name: 'From your library', items: rest.slice(12, 36) },
  ].filter((row) => row.items.length));
</script>

{#snippet actions()}
  {#if open}
    <Button material="clear" icon={open.medium === 'read' ? 'book' : 'play'} label={open.medium === 'read' ? 'Read' : 'Play'} onclick={() => onplay(open)} />
    <Marks title={open} saved={later.includes(open.id)} {owner} onplay={(start) => onplay(open, undefined, start)} onsave={() => onlater(open.id)} />
  {:else if lead && at.world !== 'universes'}
    <Button material="clear" icon="info" label="Learn more" onclick={() => onopen(lead.id)} />
    <Marks title={lead} saved={later.includes(lead.id)} {owner} onopen={() => onopen(lead.id)} onplay={(start) => onplay(lead, undefined, start)} onsave={() => onlater(lead.id)} />
  {/if}
{/snippet}

{#snippet hero()}
  <Hero titles={[shown!]} {covered} {onplace} {actions} />
{/snippet}

{#if whole}
<TitlePage title={whole.title} page={whole.page} alike={alike(whole.title)} saved={(id) => later.includes(id)} {owner} {featured} {covered} from={from(whole.title.id)} {onplace} onsave={onlater} {onplay} {onopen} {onfeature} />
{:else}
<Page hero={shown ? hero : undefined}>
  {#each rows as row, i (row.name)}
    <Section title={i || lead ? row.name : `${worlds.find((world) => world.id === at.world)!.name}, ${row.name}`}>
      {#each row.items as item (item.id)}<Poster title={item} saved={later.includes(item.id)} {owner} featured={featured?.(item.id)} {onopen} onplay={(item, start) => onplay(item, undefined, start)} onsave={onlater} onfeature={onfeature && (() => onfeature(item.id))} />{/each}
    </Section>
  {/each}
</Page>
{/if}
