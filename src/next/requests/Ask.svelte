<!-- How much of a title someone wants: one press, and it is asked for. Which seasons exactly is one step further. -->
<script lang="ts">
  import { Button, Empty, Rows, Stack, Waiting, type NoteContent } from 'coastal';
  import { unmarked } from 'coastal/plain';
  import type { RequestAbout } from '#lib/media/request-pages.js';
  import { shownOf } from '../titles';
  import type { Requests } from './requests.svelte';
  import { answersOf, followed, isOut, openSeasons, startOf, stageOf, whatOf, stages, type Much } from './words';
  import { requestCost, type RequestDestination } from '#lib/media/requests.js';
  import Where from './Where.svelte';
  let { id, requests, go, onsent }: { id: string; requests: Requests; /** A page further in. */ go: (to: string) => void; onsent: () => void } = $props();
  let about = $state.raw<RequestAbout>(), servers = $state.raw<RequestDestination[]>([]), failed = $state(false), busy = $state<string>();
  let server = $state(''), sharp = $state(false);
  const read = async (again = false) => {
    failed = false;
    try {
      const all = await requests.choices(id, again);
      ({ about, servers } = all);
      ({ server, sharp } = startOf(servers, [], !!requests.meant?.sharp));
      // Nothing to pick in the usual quality, on any server: then the sharper one is what there is to ask for.
      if (about.item.kind === 'show' && !sharp && !servers.some((one) => openSeasons(one, false).length)) { const other = servers.find((one) => openSeasons(one, true).length); if (other) { server = other.id; sharp = true; } }
    } catch { failed = true; }
  };
  $effect(() => { void id; void read(true); });
  const on = $derived(servers.find((one) => one.id === server)), variant = $derived(on?.variants[sharp ? 'fourK' : 'standard']);
  const answers = $derived(about && on ? answersOf(about, on, sharp) : []), series = $derived(about?.item.kind === 'show');
  const left = $derived(variant?.quotaRemaining), out = (much: Much) => !variant?.queues && left !== undefined && (series ? requestCost(variant, much.seasons, true) : much.items?.length ?? requestCost(variant, [])) > left;
  const send = async (much: Much) => {
    if (busy) return;
    busy = much.id;
    try { if (await requests.send(about!, { server, sharp, seasons: much.seasons }, { items: much.items, follow: much.follow })) onsent(); } finally { busy = undefined; }
  };
  /** In colour, though none of it is here yet: these are choices, not titles in a list. */
  const art = (much: Much) => {
    const season = much.art === undefined ? undefined : about!.seasons.find(({ number }) => number === much.art)?.item, other = much.items && about!.collection?.items.find(({ id }) => much.items!.includes(id) && id !== about!.item.id);
    const src = (season && (season.backdrop || season.artwork?.backdrop) ? shownOf(season).wide : other ? shownOf(other).wide : '') || shownOf(about!.item).wide;
    return src ? unmarked(src) : undefined;
  };
  const notes = $derived<NoteContent[]>([
    ...answers.map((much): NoteContent => ({ id: much.id, title: much.title, line: busy === much.id ? 'Asking' : out(much) ? 'More than you have left' : much.line, art: art(much), big: true, open: out(much) || busy ? undefined : () => void send(much) })),
    ...(series && on && openSeasons(on, sharp).length > 1 ? [{ id: 'pick', title: 'Pick seasons', icon: 'layers' as const, open: () => { requests.meant = { id, sharp }; go(`pick:${id}`); } }] : []),
  ]);
  /** What you asked for of it already. */
  const mine = $derived((requests.own ?? []).filter((one) => one.item.id === about?.item.id && !isOut(one)));
</script>

<Stack gap="section">
  {#if failed}<Empty icon="warning" title="Requests can’t be reached" line="Coast or Seerr did not answer."><Button icon="retry" label="Try again" onclick={() => read(true)} /></Empty>
  {:else if !about}<Waiting as="tiles" many={3} />
  {:else}
    {#if mine.length}<Rows named label="You asked for" notes={mine.map((one) => ({ id: one.id, title: whatOf(one), line: stages[stageOf(one, requests.moves[one.id])], art: shownOf(one.item).wide || undefined, open: () => go(`one:${one.id}`) }))} />{/if}
    {#if about.follows}<Rows label="Asks by itself" notes={[{ id: 'follows', icon: 'refresh', ...followed[about.follows], actions: [{ text: 'Stop', run: () => { about = { ...about!, follows: undefined }; void requests.unfollow(about.item.id); } }] }]} />{/if}
    {#if notes.length}<Rows label="How much?" {notes} />
    {:else if !mine.length && !about.follows}<Empty icon="info" title="Nothing to ask for" line={servers.length ? 'It is here or on its way already.' : 'There is no server you can ask for this.'} />{/if}
    {#if on && (answers.length || sharp)}<Where {servers} bind:server bind:sharp later={requests.laterOf(about)} {left} message={variant && !variant.queues && left === 0 ? 'No requests left for now.' : undefined} />{/if}
  {/if}
</Stack>
