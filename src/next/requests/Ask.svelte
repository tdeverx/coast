<!-- How much of a title someone wants: each choice opens the page that asks for it, filled in to fit. -->
<script lang="ts">
  import { Empty, Rows, Stack, Waiting, type NoteContent } from 'coastal';
  import Trouble from '../Trouble.svelte';
  import { unmarked } from 'coastal/plain';
  import type { RequestAbout } from '#lib/media/request-pages.js';
  import { cardOf } from '../pictures';
  import { shownOf } from '../titles';
  import type { Requests } from './requests.svelte';
  import { answersOf, followed, isOut, openSeasons, startOf, stageOf, whatOf, stages, type Much } from './words';
  import type { RequestDestination } from '#lib/media/requests.js';
  import Pick from './Pick.svelte';
  let { id, requests, go, onsent }: { id: string; requests: Requests; /** A page further in. */ go: (to: string) => void; onsent: () => void } = $props();
  let about = $state.raw<RequestAbout>(), servers = $state.raw<RequestDestination[]>([]), failed = $state(false);
  /** One movie on its own: there is nothing to choose between, so the page that sends it comes right away. It stays while that goes out. */
  let single = $state(false);
  let server = $state(''), sharp = $state(false);
  const read = async (again = false) => {
    failed = false;
    try {
      const all = await requests.choices(id, again);
      ({ about, servers } = all);
      ({ server, sharp } = startOf(servers, [], !!requests.meant?.sharp));
      // Nothing to pick in the usual quality, on any server: then the sharper one is what there is to ask for.
      if (about.item.kind === 'show' && !sharp && !servers.some((one) => openSeasons(one, false).length)) { const other = servers.find((one) => openSeasons(one, true).length); if (other) { server = other.id; sharp = true; } }
      single = !series && answers.length === 1 && !answers[0]!.items && !mine.length; requests.only = single ? id : undefined;
    } catch { failed = true; }
  };
  $effect(() => { void id; void read(true); });
  const on = $derived(servers.find((one) => one.id === server));
  const answers = $derived(about && on ? answersOf(about, on, sharp) : []), series = $derived(about?.item.kind === 'show');
  const pick = ({ seasons, items, follow }: Partial<Much>) => { requests.meant = { id, seasons, items, follow, sharp }; go(`pick:${id}`); };
  /** Of what it asks for: a season, or all of the show or the collection. In colour, though none of it is here yet: these are choices, not titles in a list. */
  const art = (much: Much) => {
    const season = much.art === undefined ? undefined : about!.seasons.find(({ number }) => number === much.art), other = much.items && about!.collection?.items.find(({ id }) => much.items!.includes(id) && id !== about!.item.id);
    const own = season ? season.wide ?? season.item?.artworkSources?.season?.primary : much.items && about!.collection?.wide;
    const src = own ? cardOf(own) : other ? shownOf(other).wide : shownOf(about!.item).wide;
    return src ? unmarked(src) : undefined;
  };
  const notes = $derived<NoteContent[]>([
    ...answers.map((much): NoteContent => ({ id: much.id, title: much.title, line: much.line, art: art(much), big: true, open: () => pick(much) })),
    ...(series && on && openSeasons(on, sharp).length ? [{ id: 'pick', title: 'Pick seasons', icon: 'layers' as const, open: () => pick({ seasons: [] }) }] : []),
  ]);
  /** What you asked for of it already. */
  const mine = $derived((requests.own ?? []).filter((one) => one.item.id === about?.item.id && !isOut(one)));
</script>

{#if single}<Pick {id} {requests} {onsent} />
{:else}<Stack gap="section">
  {#if failed}<Trouble what="Requests" line="Coast or Seerr did not answer." onretry={() => read(true)} />
  {:else if !about}<Waiting as="tiles" many={3} />
  {:else}
    {#if mine.length}<Rows named label="You asked for" notes={mine.map((one) => ({ id: one.id, title: whatOf(one), line: stages[stageOf(one, requests.moves[one.id])], art: shownOf(one.item).wide || undefined, open: () => go(`one:${one.id}`) }))} />{/if}
    {#if about.follows}<Rows label="Asks by itself" notes={[{ id: 'follows', icon: 'refresh', ...followed[about.follows], actions: [{ text: 'Stop', run: () => { about = { ...about!, follows: undefined }; void requests.unfollow(about.item.id); } }] }]} />{/if}
    {#if notes.length}<Rows label="How much?" {notes} />
    {:else if !mine.length && !about.follows}<Empty icon="info" title={about.item.available && servers.length ? 'Nothing more to ask for' : 'Nothing to ask for'} line={servers.length ? about.item.available ? 'It is in your library already.' : 'It is here or on its way already.' : 'There is no server you can ask for this.'} />{/if}
  {/if}
</Stack>{/if}
