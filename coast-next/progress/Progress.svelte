<!--
  Everything you are in the middle of, in one row. Segments go between its parts, and each part keeps what someone wanted to see of it.
  On a profile it also has what was finished and dropped.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Cell, Empty, Section, Segmented, Stack, screen } from '../../coastal';
  import { hereOf } from '../card/badges';
  import Title from '../card/Title.svelte';
  import { mine } from '../card/yours.svelte';
  import type { Title as Known } from '../for-you/media';
  import { goingOf, lineOf } from './titles';
  import { atEpisode, everything, firstOf, isIn, lies, partsOf, viewsOf, type Filter, type Type, type View } from './views';
  let { titles, profile = false, href, saved, owner = false, featured, onopen, onplay, onsave, onfeature }: {
    titles: Known[];
    /** Someone's profile. There it stays when there is nothing in it. */
    profile?: boolean;
    /** The whole of it, on a page of its own. */
    href?: string;
    /** Whether it is on your list, for a page that keeps that itself. */
    saved?: (id: string) => boolean;
    /** Looks after the server, so the menus have more in them. */
    owner?: boolean;
    /** Whether it stands on top of For You. */
    featured?: (id: string) => boolean;
    onopen?: (id: string) => void; onplay?: (id: string, start?: boolean) => void; onsave?: (id: string) => void;
    /** Leave it out for one that cannot stand there. */
    onfeature?: (id: string) => (() => void) | undefined;
  } = $props();
  const TYPES: { id: Type; label: string }[] = [{ id: 'all', label: 'All' }, { id: 'film', label: 'Films' }, { id: 'series', label: 'Series' }];
  const now = (title: Known) => { const facts = { ...goingOf(title).facts, ...mine.of(title.id) }; return saved ? { ...facts, saved: saved(title.id) } : facts; };
  const all = $derived(titles.map(now)), views = $derived(viewsOf(profile));
  let view = $state<View>(untrack(() => firstOf(views, all) ?? 'continue'));
  let filters = $state.raw<Partial<Record<View, Filter>>>({});
  const filter = $derived(filters[view] ?? everything), filtered = $derived(filter.here || filter.type !== 'all');
  const set = (change: Partial<Filter>) => { filters = { ...filters, [view]: { ...filter, ...change } }; };

  const shown = $derived(`${view} ${filter.type} ${filter.here ? 'here' : 'any'}`);
  const viewOf = (which: string) => which.split(' ')[0] as View;
  /** Read once for each time it is shown: what you hide or finish is gone the next time, and does not go from under your hand. */
  const inside = (which: string) => untrack(() => {
    const [part, type, here] = which.split(' ');
    return titles.filter((title) => isIn(part as View, now(title)) && (type === 'all' || goingOf(title).type === type) && (here === 'any' || hereOf(goingOf(title).facts)));
  });
  const none = $derived(!inside(shown).length);
</script>

{#snippet types()}{#each TYPES as { id, label } (id)}<Cell {label} pressed={filter.type === id} onclick={() => set({ type: id })} />{/each}{/snippet}
{#snippet choices()}
  <Cell icon="film" label="Show" value={TYPES.find(({ id }) => id === filter.type)!.label} menu={types} />
  <Cell icon="play" label="Available only" pressed={filter.here} keeps onclick={() => set({ here: !filter.here })} />
  <Cell icon="refresh" label="Show everything" disabled={!filtered} onclick={() => set(everything)} />
{/snippet}
{#snippet end()}
  <Stack across>
    <Segmented label="Progress" options={partsOf(views, all, view)} bind:value={() => view, (value) => (view = value as View)} />
    {#if !screen.phone}<Button bare icon="play" label="Available only" pressed={filter.here} onclick={() => set({ here: !filter.here })} />{/if}
    <Button bare icon="filter" label="Filters" menu={choices} />
  </Stack>
{/snippet}
{#snippet nothing()}<Empty caption sky="clear" title="Nothing like that here" line="There is more in this part than you are showing.">{#if filtered}<Button material="clear" label="Show everything" onclick={() => set(everything)} />{/if}</Empty>{/snippet}

{#if profile || firstOf(views, all)}
  <Section title={profile ? 'Watching' : 'Progress'} {href} {shown} {end} instead={none ? nothing : undefined}>
    {#snippet children(which)}
      {@const part = viewOf(which)}
      {#each inside(which) as title (title.id)}
        {@const going = goingOf(title)}
        <Title title={{ ...title, line: lineOf(going, atEpisode(part)), facts: going.facts }} kind={lies(part) && atEpisode(part) ? 'episode' : going.type} wide={lies(part)} caption saved={saved?.(title.id)} {owner} featured={featured?.(title.id)}
          onopen={() => onopen?.(title.id)} onplay={(start) => onplay?.(title.id, start)} onsave={onsave && (() => onsave(title.id))} onfeature={onfeature?.(title.id)} />
      {/each}
    {/snippet}
  </Section>
{/if}
