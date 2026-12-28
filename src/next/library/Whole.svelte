<!-- All there is of one type, in groups that each begin with their letter, their year or their length. What people go to first stands above it: of music what plays often, of the rest where you left off. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Page } from 'coastal';
  import type { LibraryType } from '#lib/library-types.js';
  import type { ShelfItem } from '#lib/ui/shelves/types.js';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import type { Known } from '../card/known.svelte';
  import Rows from '../for-you/Rows.svelte';
  import { listened } from '../for-you/spread';
  import { visitOf } from '../for-you/visit.svelte';
  import type { Place } from '../places';
  import Progress from '../progress/Progress.svelte';
  import Grid from './Grid.svelte';
  import Lead from './Lead.svelte';
  import Nothing from './Nothing.svelte';
  import { settingsOf } from './sentence';
  import { shelfOf, worksOf, type Shelf } from './shelf.svelte';
  let { place, known }: { place: Place & { type: LibraryType }; known?: Known } = $props();
  const kind = untrack(() => place.type), few = $derived(place.name.toLowerCase()), going = kind === 'book' || kind === 'comic' || kind === 'game' ? kind : undefined;
  const shelf = untrack(() => { const who = page.data.user?.id ?? ''; return (kind === 'movie' || kind === 'show' ? shelfOf(kind, who) : worksOf(kind, who)) as Shelf<ShelfItem>; });
  const revision = $derived(contentRevisionKey(page.data, ['tracking']));
  let read = '';
  $effect(() => { if (read !== revision) { read = revision; untrack(() => void shelf.load()); } });
  const rows = untrack(() => (kind === 'music' ? visitOf(page.data.user?.id ?? '', false, 'music', { own: listened }) : undefined));
  $effect(() => { const now = revision; untrack(() => void rows?.refresh(now)); });
  const none = $derived(!!shelf.all && !shelf.all.titles.length);
  /** The newest of it, for the top of a page where nothing is begun yet. */
  const newest = $derived([...(shelf.all?.titles ?? [])].sort((one, other) => other.added.localeCompare(one.added)).slice(0, 5).map(({ id }) => id)); // by hand: as many as take turns on For You
</script>

{#snippet nothing()}<Nothing id={place.id} name={`No ${few} yet`} story="They show here once your library has some." />{/snippet}
{#snippet lead()}{#if going}<Lead kind={going} {revision} {newest} cards={shelf.cards} />{/if}{/snippet}

<Page hero={none ? nothing : going ? lead : undefined}>
  {#if !none}
    {#if going}<Progress who={page.data.user?.id ?? ''} {known} {revision} filter={{ type: going, here: false }} />{:else if rows?.items.length}<Rows visit={rows} {known} name="Music" />{/if}
    <Grid {shelf} name={kind === 'music' ? 'Albums' : place.name} settings={settingsOf(shelf, { genres: shelf.all?.genres })} {known} />
  {/if}
</Page>
