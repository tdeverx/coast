<!-- All there is of one type: the library's one grid, in groups that each begin with their letter, their year or their length. What to go on with and what else there is to find stands on its Discover. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { Page } from 'coastal';
  import type { LibraryType } from '#lib/library-types.js';
  import type { ShelfItem } from '#lib/ui/shelves/types.js';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import type { Known } from '../card/known.svelte';
  import { keptOn } from '../narrows.svelte';
  import type { Place } from '../places';
  import Grid from './Grid.svelte';
  import Nothing from './Nothing.svelte';
  import { musicParts, settingsOf } from './sentence';
  import { shelfOf, worksOf, type MusicPart, type Shelf } from './shelf.svelte';
  let { place, known }: { place: Place & { type: LibraryType }; known?: Known } = $props();
  const type = untrack(() => place.type), who = untrack(() => page.data.user?.id ?? ''), few = $derived(place.name.toLowerCase());
  // Albums, artists and songs are one place, and each has a shelf of its own. A link may name one of them, and after that it is what someone set.
  const music = type === 'music', set = keptOn<{ part: MusicPart }>('library music', who, { part: 'album' }), part = $derived(musicParts.find(({ value }) => value === set.said.part)!);
  const asked = $derived(music && page.url.pathname === '/library' ? musicParts.find(({ value }) => value === page.url.searchParams.get('kind')) : undefined);
  $effect(() => { if (!asked) return; set.set('part')(asked.value); void goto(place.href, { replace: true, reset: false }); });
  const shelf = $derived.by(() => { const { value } = part; return untrack(() => (type === 'movie' || type === 'show' ? shelfOf(type, who) : worksOf(type, who, music ? value as MusicPart : undefined)) as Shelf<ShelfItem>); });
  const revision = $derived(contentRevisionKey(page.data, ['tracking']));
  $effect(() => { void revision; const now = shelf; untrack(() => void now.load()); });
  const settings = $derived([
    ...(music ? [{ key: 'kind', label: 'Kind', icon: 'music' as const, value: part.value, choices: musicParts, set: set.set('part') }] : []),
    ...settingsOf(shelf, { genres: shelf.now?.genres, servers: shelf.now?.servers, more: true, ageless: part.value === 'artist' && music }),
  ]);
</script>

{#snippet nothing()}<Nothing id={place.id} name={`No ${few} yet`} story="They show here once your library has some." />{/snippet}

<Page hero={shelf.none && part.value === 'album' ? nothing : undefined}>{#key shelf}<Grid {shelf} name={music ? part.label : place.name} {settings} onclear={set.clear} {known} />{/key}</Page>
