<!-- A club as one line, as a world is. It opens at now, with the club itself and all it is on. Up is what was: the weeks before, and each month with what everyone gave it. Down is what comes: when they meet, and what they vote on. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { goto, replaceState } from '$app/navigation';
  import { page } from '$app/state';
  import { Bubble, Button, Card, Empty, Group, Page, Quote, Section, Stack, Stop, Stops } from 'coastal';
  import type { Done, Track } from '#lib/clubs/model.js';
  import { ApiError } from '#lib/ui/client.js';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import { asker } from '../ask.svelte';
  import { canOf } from '../card/menu/can';
  import { whileEmpty } from '../empty.svelte';
  import { useAlong } from '../foot.svelte';
  import { useHub } from '../hub/hub.svelte';
  import Lost from '../Lost.svelte';
  import { iconOf } from '../pictures';
  import { useBar } from '../search/bar.svelte';
  import { shownOf } from '../titles';
  import { about } from '../together/model';
  import Round from '../together/Round.svelte';
  import Together from '../together/Together.svelte';
  import { face, lineOf, partOf } from '../together/words';
  import { many, month } from '../when';
  import { Trip } from '../world/trip.svelte';
  import { written } from 'coastal/plain';
  import { waitsOf } from './far';
  import Feature from './Feature.svelte';
  import { clubLine, type Spot } from './line';
  import Next from './Next.svelte';
  import { meetsOf, onOf } from './words';
  let { id, onname }: { id: string; /** Hears what it is called, for the name of the tab. */ onname?: (name: string) => void } = $props();
  const hub = useHub(), bar = useBar(), trip = new Trip();
  let stage = $state<'loading' | 'ready' | 'gone' | 'failed'>('loading'), earlier = $state(false);
  const club = $derived(hub.clubs.page(id)), revision = $derived(contentRevisionKey(page.data, ['clubs', 'tracking', 'planning']));
  let asking: AbortController | undefined;
  /** `quiet`: something changed, so what is shown stays until the new answer is there. */
  async function load(quiet = false) {
    asking?.abort();
    const { signal } = asking = new AbortController();
    if (!quiet) stage = club ? 'ready' : 'loading';
    try { await hub.clubs.look(id, signal); if (!signal.aborted) stage = 'ready'; }
    catch (cause) { if (signal.aborted) return; const gone = cause instanceof ApiError && [403, 404].includes(cause.status); if (gone || !quiet && !club) stage = gone ? 'gone' : 'failed'; }
  }
  $effect(() => { void id; untrack(() => { void load(); void hub.planning.read(); }); return () => asking?.abort(); });
  let known: string | undefined;
  $effect(() => { const now = revision; untrack(() => { if (known !== undefined && known !== now && stage === 'ready') void load(true); known = now; }); });
  // You left it, or it ended.
  let was = false;
  $effect(() => { const there = !!club; untrack(() => { if (was && !there && stage === 'ready') void goto('/for-you?view=friends'); was = there; }); });
  whileEmpty(() => stage === 'loading');
  $effect(() => { if (club && stage === 'ready') { bar.world = { name: club.name }; onname?.(club.name); } });

  const talk = (track: Pick<Track, 'id' | 'title'>) => { if (club) hub.talk({ view: 'club', club: { id: club.id, name: club.name }, track: track.id, title: about(shownOf(track.title)) }); };
  let sought = -1;
  // A note about an answer leads right to it, also to something finished long ago, which is further back than what is read at first.
  $effect(() => {
    const at = stage === 'ready' && club ? page.url.searchParams.get('talk') : null, track = at && club && [...club.rounds, ...club.done].find((one) => one.id === at);
    if (track) untrack(() => { talk(track); replaceState(`/clubs/${id}`, page.state); });
    // Once for each step back, so one that fails isn't asked for again and again.
    else if (at && club?.earlier && !earlier && sought !== club.done.length) { sought = club.done.length; untrack(() => void back()); }
  });

  const nights = $derived(hub.clubs.nights(id)), behind = $derived(club?.rounds.flatMap((round) => round.behind.map((one) => ({ round, ...one }))) ?? []);
  /** What it finished, by month, the first one first. */
  const months = $derived([...Map.groupBy(club?.done.toReversed() ?? [], ({ finishedAt }) => finishedAt.slice(0, 7))].map(([id, all]) => ({ id, all, name: month(all[0]!.finishedAt), says: written(new Date(all[0]!.finishedAt), { month: 'short' }) })));
  const artOf = (title: Track['title']) => shownOf(title).wide || undefined, name = (title: Track['title']) => shownOf(title).name;
  const spots = $derived<Spot[]>(!club ? [] : [
    ...months.map(({ id, all, name: called }) => ({ id, name: called, line: onOf(all.map(({ title }) => name(title))), art: artOf(all[0]!.title) })),
    ...(behind.length ? [{ id: 'weeks', name: 'Lately', line: many(behind.length, 'place'), art: artOf(behind[0]!.item ?? behind[0]!.round.title) }] : []),
    { id: 'top', name: 'Now', line: onOf(club.rounds.map(({ title }) => name(title))), art: club.rounds[0] && artOf(club.rounds[0].title) },
    ...(nights.length ? [{ id: 'nights', name: 'Soon', line: meetsOf(nights[0]!), art: nights[0]!.titles[0] && artOf(nights[0]!.titles[0]) }] : []),
    { id: 'next', name: 'Next', line: club.ideas.length ? onOf(club.ideas.slice(0, 2).map(({ title }) => name(title))) : 'Nothing suggested yet', art: club.ideas[0] && artOf(club.ideas[0].title) },
  ]);
  const spot = (id: string) => spots.findIndex((one) => one.id === id);
  const can = $derived(canOf(page.data));
  useAlong(() => (stage === 'ready' && club ? clubLine({ club, spots, now: spot('top'), trip, may: can.play }) : undefined));

  const finish = ({ id: track, title }: Track) => { asker.now = { title: `Are you all done with ${name(title)}?`, message: 'It moves up the line, with everything you said about it and what everyone gave it.', yes: 'We finished it', run: () => void hub.clubs.tell(id, { action: 'finish', track }, 'Finishing it') }; };
  const stars = ({ gave }: Done) => gave.flatMap(({ stars }) => stars ?? []);
  const mean = (all: number[]) => String(Math.round((all.reduce((sum, one) => sum + one, 0) / all.length) * 10) / 10);
  const back = async () => { earlier = true; await hub.clubs.earlier(id); earlier = false; };
</script>

{#snippet hero()}{#if stage !== 'ready' || !club}<Lost stage={stage === 'ready' ? 'loading' : stage} what="club" why="It may have ended, or you are not in it." onretry={() => load()} />{/if}{/snippet}
{#snippet nothing()}<Empty sky="clear" title="Nothing picked yet" line={club?.runs ? 'Begin something, or see what everyone votes for.' : 'Suggest something, and see what everyone votes for.'}>{#if club?.runs}<Button material="clear" icon="plus" label="Begin something" onclick={() => hub.clubs.open('begin', id)} />{/if}</Empty>{/snippet}
{#if club && stage === 'ready'}
  <Page>
    <Stops bind:this={trip.line} label={`${club.name}, from the first month on`} at="top" bind:away={trip.away} bind:look={trip.look}>
      {#each months as { id: when, all, says }, i (when)}
        <Stop id={when} {says} passed by="top" from={spot(when)} to={spot(when) + 1}><Stack gap="section">
          {#if !i && club.earlier}<Stack across><Button icon="history" label="Earlier" busy={earlier} onclick={back} /></Stack>{/if}
          {#each all as one (one.id)}
            {@const title = shownOf(one.title)}{@const given = stars(one)}
            <Round round={{ title, words: one.words, waiting: one.waiting }} club={{ read: () => talk(one) }} />
            {#if one.gave.length}<Section title={`What everyone gave ${title.name}`}>
              {#if given.length > 1}<Quote from={{ name: club.name }} score={mean(given)} art={title.wide || title.tall} line={one.by ? `${one.by} picked it` : undefined} />{/if}
              {#each one.gave as said (said.id)}<Quote from={face(said)} stars={said.stars ?? undefined} words={said.words ?? (said.sealed ? 'The words wait until you finish it' : 'No words')} waits={!said.words} />{/each}
            </Section>{/if}
          {/each}
        </Stack></Stop>
      {/each}
      {#if behind.length}<Stop id="weeks" says="Lately" passed by="top" from={spot('weeks')} to={spot('weeks') + 1}><Section title="The weeks before">
        {#each behind as { round, place, item, last } (`${round.id} ${partOf(place)}`)}
          {@const title = shownOf(round.title)}{@const part = item ? shownOf(item) : undefined}
          {#snippet nest()}<Group down><Bubble line={lineOf(last)} lines={2} you={face(last)} /></Group>{/snippet}
          <Card shape="wide" caption name={partOf(place)} line={part ? `${title.name}, ${part.name}` : title.name} icon={iconOf(title.kind)} art={(part ?? title).thumbs} {nest} onclick={() => talk(round)} />
        {/each}
      </Section></Stop>{/if}
      <Stop id="top" full passed from={spot('top')} to={spot('top') + 0.5}><Section title={club.name} alone list="whole"><Feature {club} whole /></Section></Stop>
      <Stop id="now" says="Now" passed by="top" from={spot('top') + 0.5} to={spot('top') + 1}><Stack gap="section">
        {#each club.rounds as round (round.id)}
          {#snippet does()}{#if club.runs && round.through}<Button bare material="none" icon="check" label="We finished it" onclick={() => finish(round)} />{/if}{/snippet}
          <Round round={{ title: shownOf(round.title), words: round.words, waiting: round.waiting }} club={{ read: () => talk(round), waits: waitsOf(round.waiting, round.opens) }} {does} />
        {:else}<Section title="Now" alone instead={nothing}>{#snippet children()}{/snippet}</Section>{/each}
      </Stack></Stop>
      {#if nights.length}<Stop id="nights" says="Soon" by="top" from={spot('nights')} to={spot('nights') + 1}><Together piece={{ as: 'nights', name: 'When you meet', nights, plan: true, club }} /></Stop>{/if}
      <Stop id="next" says="Next" by="top" from={spot('next')} to={spot('next') + 1}><Next {club} /></Stop>
    </Stops>
  </Page>
{:else}<Page {hero} />{/if}
