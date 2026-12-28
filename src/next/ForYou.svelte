<!-- For You: what stands on top, and then only what is yours: what you are in the middle of, your library's places, what you follow and wait for, what you kept for later and the lists you made. Finding something new is what Discover is for. Every piece is from the kit, and every title from Coast. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { Button, Hero, type Featured } from 'coastal';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import type { PageData } from '../routes/(next)/next/for-you/$types';
  import { Known } from './card/known.svelte';
  import { growing } from './card/growing.svelte';
  import type { Film } from './card/film';
  import { trailerOf } from './card/trailers';
  import Feed from './Feed.svelte';
  import Places from './for-you/Places.svelte';
  import { yours } from './for-you/spread';
  import { visitOf } from './for-you/visit.svelte';
  import ListOf from './library/ListOf.svelte';
  import { keptFor } from './library/lists';
  import Mine from './lists/Mine.svelte';
  import Progress from './progress/Progress.svelte';
  import { useBar } from './search/bar.svelte';
  import Marks from './title/Marks.svelte';
  import { heroOf } from './titles';

  let { data }: { data: PageData } = $props();
  const may = $derived(page.data.capabilities), me = $derived(page.data.user?.id ?? '');
  const revision = $derived(contentRevisionKey(page.data, ['tracking', 'social']));
  const known = new Known(() => ({ friends: !!may.social, taste: !!page.data.experimentalCardTasteScores && !!page.data.tastePublication, scope: contentRevisionKey(page.data, ['social']) }));
  $effect(() => known.stop);

  // A few from the library are picked once for a visit: looking at the page again does not shuffle them. Featured ones are always as they are now.
  let picked = $state.raw(untrack(() => data.heroes)), chosen = untrack(() => data.featured);
  $effect(() => { const { heroes, featured } = data; untrack(() => { if (featured || chosen || !picked.length) picked = heroes; chosen = featured; }); });
  let lead = $state(0);
  /** Where each trailer is, once it was asked for. `null`: it has none. */
  let trailers = $state.raw<Record<string, Film | null>>({});
  $effect(() => {
    const id = picked[lead]?.id;
    if (!id || !may.playback || untrack(() => id in trailers)) return;
    void trailerOf(id).then((film) => { trailers = { ...trailers, [id]: film ?? null }; }, () => { trailers = { ...trailers, [id]: null }; });
  });
  const filmOf = (id: string): Featured['trailer'] => (!may.playback || trailers[id] === null ? undefined : trailers[id] ?? { wait: true });
  const leads = $derived(picked.map((item) => heroOf(item, { trailer: filmOf(item.id) })));

  // The rows and what is in them outlive the page, so whoever opens a title and comes back finds them where they were.
  const bar = useBar(), visit = untrack(() => visitOf(me, !!may.personalisation, 'yours', { rows: (plan) => yours(plan) }));
  const later = $derived(keptFor(bar.places));
  const open = (id: string) => void goto(`/media/${id}`);

  /** Whether the progress row has anything in it. Not known at first. */
  let going: boolean | undefined = $state();
  /** Nothing at all to show: an account that has not started, on a server with nothing on it yet. */
  const bare = $derived(!picked.length && (going === false || !data.screen) && visit.planned && !visit.items.length && !Object.values(bar.counts).some((one) => one?.total));
</script>

{#snippet actions(it: Featured)}
  {@const item = picked.find(({ id }) => id === it.id)}
  <Button material="clear" icon="info" label="Learn more" onclick={() => open(it.id)} />
  {#if item}<Marks {item} />{/if}
{/snippet}
{#snippet hero()}
  {#if bare}
    <Hero full titles={[{ id: 'empty', name: 'Nothing here yet', story: 'Play, save or rate something and this page starts to fill.', sky: 'clear' }]}>
      {#snippet actions()}<Button material="clear" icon="search" label="Find something" onclick={() => void bar.show()} />{/snippet}
    </Hero>
  {:else if leads.length}<Hero titles={leads} bind:shown={lead} covered={growing.busy} {actions} />{/if}
{/snippet}
{#snippet above()}
  {#if !bare}
    {#if data.screen}<Progress who={me} {known} {revision} filter={{ type: 'all', here: false }} onfilled={(filled) => (going = filled)} />{/if}
    <Places />
  {/if}
{/snippet}
<!-- What was kept and the lists come once the rows above them are through, so nothing is asked for before someone is near it. -->
{#snippet below()}{#if !bare && visit.over}{#each later as list (list.id)}<ListOf {list} quiet {known} />{/each}<Mine {known} />{/if}{/snippet}

{#key me}<Feed hero={bare || leads.length ? hero : undefined} {above} visits={bare ? [] : [visit]} {known} {below} />{/key}
