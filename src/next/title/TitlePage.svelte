<!--
  The page of a movie, a show or a collection, and the way to that of a book or a comic. The top is the only place that tells you something: choose an episode or a trailer
  further down and it comes up there, with what you can do. What comes later than the rest, or not at all, leaves no gap.
  A movie's page is another one before you see it, in the middle of it and after. A show is one row and one line, however many seasons it has.
-->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { Button, Card, Cell, Cells, Deck, Hero, Page, Rank, Rating, Section, Swap, Text, Waiting, clock, screen, type Featured, type Part } from 'coastal';
  import { ApiError } from '#lib/ui/client.js';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import type { ReadingDetailData } from '#lib/reading/presentation.js';
  import type { MediaInsights } from '#lib/media/details.js';
  import type { MediaView } from '#lib/ui/types.js';
  import { long } from '../card/badges';
  import { Known } from '../card/known.svelte';
  import { canOf } from '../card/menu/can';
  import { asking as asks } from '../requests/asking';
  import { changed } from '../card/menu/changed.svelte';
  import TitleMenu from '../card/menu/TitleMenu.svelte';
  import Title from '../card/Title.svelte';
  import type { Clip } from '../card/trailers';
  import { useAlong } from '../foot.svelte';
  import { meets } from '../makers/leads.svelte';
  import { castHref, personHref } from '../makers/makers';
  import NotYet from '../NotYet.svelte';
  import Reading from '../reading/ReadingPage.svelte';
  import { cardOf, picturedAs, picturesOf } from '../pictures';
  import { plays } from '../plays.svelte';
  import { useBar } from '../search/bar.svelte';
  import { factsOf, heroOf, nameOf, shownOf } from '../titles';
  import { detailsOf, peopleOf, reviewsOf, scoresOf } from './about';
  import Episodes from './Episodes.svelte';
  import Friends from './Friends.svelte';
  import { movieLine, reachedIn, setLine, showLine, wholeLine } from './lines';
  import { day, episodeNote, noteOf, placeOf, screened, standsOn, type Detail } from './pages';
  import { afterOf, lookNote, momentOf, placeAt, rowsOf, setsOf, type Row, type Scene } from './scenes';
  import { allOf, counted, reached } from './seasons';
  import { coast, type Source } from './source';
  let { id, onname, from = coast, does }: {
    id: string;
    /** Hears what the page is about, for the name of the tab. */
    onname?: (name: string) => void;
    /** Where it gets what it says, for a page that is not for someone who is signed in. */
    from?: Source;
    /** The buttons at the top for someone who came by a link, in place of the page's own. `back`: from a trailer to the title. */
    does?: Snippet<[item: MediaView, back: (() => void) | undefined]>;
  } = $props();
  const can = $derived(canOf(from.visits ? {} : page.data)), revision = $derived(contentRevisionKey(page.data, ['tracking']));

  // The menu's button says where this lives.
  const bar: ReturnType<typeof useBar> | undefined = useBar(), lives = (kind?: string) => { if (bar) bar.kind = kind; };
  $effect(() => () => lives());

  /** `other`: Coast knows it, and it is not something to watch. `gone`: there is no such title. */
  let detail = $state.raw<Detail>(), stage = $state<'loading' | 'ready' | 'other' | 'gone' | 'failed'>('loading');
  /** A book or a comic, which has a page of its own kind. */
  let reading = $state.raw<ReadingDetailData>();
  let chosen: string | undefined = $state(), whole = $state<Page>();
  /** Which season someone came here for. */
  let asked: number | undefined;
  /** All of a show's episodes. After a change they stay on the screen until they were read again. */
  let episodes = $state.raw<MediaView[] | 'failed'>();
  let round = $state(0);
  /** The episode that is wide, and the one the line is at when that is not where you are. In a collection that is a title. */
  let opened = $state<string>(), watched = $state<string>(), row = $state<Episodes>(), titles = $state<Section>();
  /** The second of the movie someone looks at, when that is not where they stopped. */
  let look = $state<number>();
  let asking: AbortController | undefined;
  /** `quiet`: something changed, so what is shown stays until the new answer is there. */
  async function load(quiet = false) {
    asking?.abort();
    const mine = asking = new AbortController(), { signal } = mine;
    if (!quiet) { stage = 'loading'; detail = undefined; reading = undefined; episodes = undefined; opened = watched = chosen = look = undefined; }
    try {
      let answer = await from.read(id, signal);
      lives('item' in answer ? answer.item.kind : answer.reading.kind);
      if ('reading' in answer) { stage = 'other'; if (!from.visits) { reading = answer.reading as ReadingDetailData; onname?.(reading.item.title); } return; }
      // What has a page elsewhere is shown there, also for who came by an old address.
      if (!screened(answer.item.kind)) { const to = shownOf(answer.item).href; if (!from.visits && !to.startsWith('/media/')) await goto(to, { replaceState: true }); else stage = 'other'; return; }
      const at = from.visits ? { id: answer.item.id } : standsOn(answer);
      if (at.id !== answer.item.id) answer = await from.read(at.id, signal);
      if ('reading' in answer) { stage = 'other'; return; }
      detail = answer; stage = 'ready';
      onname?.(nameOf(answer.item));
      if (quiet) round += 1; else { asked = at.season; chosen = at.episode; }
    } catch (cause) {
      if (signal.aborted) return;
      if (!quiet) stage = cause instanceof ApiError && (cause.status === 404 || cause.status === 400) ? 'gone' : 'failed';
    }
  }
  $effect(() => { void id; untrack(() => void load()); return () => asking?.abort(); });
  let seen: string | undefined;
  $effect(() => { const now = revision; untrack(() => { if (seen !== undefined && seen !== now && (stage === 'ready' || reading)) void load(true); seen = now; }); });
  // The episodes come right after the page itself, and all at once: they are one row.
  const show = $derived(detail?.item.kind === 'show' && detail.seasons.length ? detail.item.id : undefined);
  $effect(() => {
    const which = show;
    void round;
    if (!which) return;
    const going = new AbortController();
    from.episodes(which, going.signal).then((list) => {
      if (going.signal.aborted) return;
      // It begins with the one you came for, or are in the middle of.
      if (!Array.isArray(untrack(() => episodes))) {
        const came = chosen ?? (asked === undefined ? undefined : list.find(({ seasonNumber }) => seasonNumber === asked)?.id);
        opened = chosen ?? list.find((one) => one.id === detail?.next?.id && !!factsOf(one).left)?.id; watched = came;
      }
      episodes = list;
    }, () => { if (!going.signal.aborted && !Array.isArray(untrack(() => episodes))) episodes = 'failed'; });
    return () => going.abort();
  });
  // A movie's scenes, and what friends made of it. Neither has to be there.
  let scenes = $state.raw<Scene[]>([]);
  $effect(() => {
    const which = halfwayIn;
    scenes = [];
    if (!which) return;
    const going = new AbortController();
    from.scenes(which, going.signal).then((answer) => { if (!going.signal.aborted) scenes = answer; }, () => {});
    return () => going.abort();
  });
  const others = new Known(() => ({ friends: !from.visits && !!page.data.capabilities.social, taste: !from.visits && !!page.data.experimentalCardTasteScores && !!page.data.tastePublication, scope: contentRevisionKey(page.data, ['social']) }));
  $effect(() => others.stop);
  $effect(() => (known && !from.visits ? others.show([known]) : undefined));

  // What others know about it, and its trailers, come after the page itself.
  let tmdb = $state.raw<MediaInsights | null>(), trakt = $state.raw<MediaInsights | null>(), clips = $state.raw<Clip[]>([]);
  const known = $derived(detail && (detail.item.kind === 'movie' || detail.item.kind === 'show' || from.visits) ? detail.item.id : undefined), playable = $derived(!!detail?.item.available && (can.play || !!from.visits));
  $effect(() => {
    const which = known;
    tmdb = trakt = undefined;
    if (!which) return;
    const going = new AbortController(), { signal } = going;
    from.insights(which, 'tmdb', signal).then((answer) => { if (!signal.aborted) tmdb = answer; }, () => {});
    from.insights(which, 'trakt', signal).then((answer) => { if (!signal.aborted) trakt = answer; }, () => {});
    return () => going.abort();
  });
  $effect(() => {
    const which = known;
    let here = true;
    clips = [];
    if (which && playable) from.clips(which).then((all) => { if (here) clips = all; }, () => {});
    return () => { here = false; };
  });

  const item = $derived(detail?.item), seasons = $derived(detail?.seasons ?? []), many = $derived(seasons.filter(({ seasonNumber }) => seasonNumber > 0).length > 1);
  const list = $derived(Array.isArray(episodes) ? allOf(episodes, seasons, (one) => changed.of(one)) : []), line = $derived(counted(list)), at = $derived(reached(line, detail?.next));
  const episode = $derived(from.visits && item?.kind === 'episode' ? item : chosen ? list.find(({ item: one }) => one.id === chosen)?.item : undefined);
  const clip = $derived(clips.find((one) => one.id === chosen));
  /** Which part of each trailer is film, once that is known. */
  let parts = $state.raw<Record<string, { part?: Part }>>({});
  const measure = (one: Clip) => { if (!parts[one.id]) void from.crop(one).then((part) => { parts = { ...parts, [one.id]: { part } }; }); };
  const screenClip = (one: Clip) => { measure(one); choose(one.id); };
  const choose = (which: string) => { chosen = chosen === which ? undefined : which; look = undefined; whole?.top(); };
  const own = $derived(item ? { ...factsOf(item), ...changed.of(item.id) } : {});
  // A movie: before you see it, in the middle of it, or after.
  const moment = $derived(item?.kind === 'movie' && item.available ? (from.visits ? 'new' : momentOf(own)) : undefined), here = $derived(item?.progress ?? 0), length = $derived(item?.duration || (item?.runtimeMinutes ?? 0) * 60);
  const halfwayIn = $derived(moment === 'halfway' ? item?.id : undefined), match = $derived(item && others.matches[item.id]);
  /** After a movie your stars stand at the top, so they are not further down as well. */
  const rates = $derived(can.use && !own.comes && moment !== 'seen');
  const stars = $derived(moment === 'seen' && !clip);
  const sets = $derived(item?.kind === 'movie' && !from.visits ? setsOf(item.id, detail?.collections) : []), set = $derived(sets[0]), after = $derived(moment === 'seen' && set && item ? afterOf(item.id, set.items) : []);
  const rows = $derived<Row[]>(item?.kind === 'movie' ? rowsOf[moment ?? 'new'] : ['friends', 'cast', 'trailers', 'about']);
  const plain = $derived.by((): Featured | undefined => {
    if (!item) return undefined;
    const one = heroOf(item), [kind, year, ...rest] = one.facts ?? [], count = seasons.filter(({ seasonNumber }) => seasonNumber > 0).length;
    return count ? { ...one, facts: [kind, year, `${count} season${count > 1 ? 's' : ''}`, ...rest].filter((fact): fact is string => !!fact) } : one;
  });
  const lead = $derived.by((): Featured | undefined => {
    if (!plain || !detail || !item) return undefined;
    if (clip) return { ...plain, id: `${item.id}-${clip.id}`, art: [clip.picture, ...picturedAs(plain.art, {})], note: clip.name, trailer: { src: clip.url, part: parts[clip.id]?.part, wait: !parts[clip.id] } };
    if (moment === 'halfway' && here) {
      const place = placeAt(nameOf(item), scenes, look ?? here, here, length), art = [place.whole, ...(typeof plain.art === 'string' ? [plain.art] : plain.art ?? [])].filter((src) => src !== undefined);
      return { ...plain, art, story: look === undefined ? plain.story : undefined, note: look === undefined ? noteOf(detail) : lookNote(place, look, scenes) };
    }
    if (!episode) return { ...plain, note: from.visits ? from.note : moment === 'seen' ? (own.rating ? `You gave it ${own.rating}` : 'What did you think?') : noteOf(detail) ?? (moment === 'new' && match ? `${match}% your taste` : undefined) };
    const out = episode.releaseDate ?? episode.firstAiredAt;
    return {
      id: episode.id, name: episode.title, art: picturedAs(episode.backdrop ?? plain.art, episode), path: [episode.showTitle ?? item.title, placeOf(episode, many || !!from.visits).toLowerCase()].filter(Boolean).join(', '), story: episode.overview ?? undefined,
      facts: [out ? day(new Date(out)) : '', episode.runtimeMinutes ? long(episode.runtimeMinutes) : ''].filter(Boolean), note: from.visits ? undefined : episodeNote(episode),
    };
  });
  /** All of it stands at the foot, as the top only has room for its first lines. It is about whatever stands up there. */
  const story = $derived(episode ? episode.overview : plain?.story);
  /** What the buttons are about, and what plays: the episode that was chosen, else where you go on, else the title itself. */
  const about = $derived(episode ?? item), goes = $derived(episode ?? detail?.next ?? undefined);
  const people = $derived(detail ? peopleOf(detail, tmdb?.crew) : []), scores = $derived(scoresOf(tmdb, trakt)), reviews = $derived(reviewsOf(tmdb, trakt)), details = $derived(detail && known ? detailsOf(from.visits ? { ...detail, availability: [] } : detail, tmdb) : []);
  const facts = $derived(about ? { ...factsOf(about), ...changed.of(about.id) } : {});
  const halfway = $derived(!!goes && !!factsOf(goes).left);
  const play = () => { if (goes && item) void plays.media(goes.id, { continuationId: goes.id === item.id ? undefined : item.id, startSeconds: look }); };
  const again = $derived(goes?.id === item?.id && !!own.watched && !halfway), label = $derived(look !== undefined ? `Play from ${clock(look)}` : halfway ? 'Resume' : again ? 'Watch again' : 'Play');
  /** What the line plays: where you are, whatever stands at the top. */
  const next = $derived(can.play ? detail?.next : undefined), playNext = $derived(next && item ? () => void plays.media(next.id, { continuationId: next.id === item.id ? undefined : item.id }) : undefined);
  /** The line goes along with the row, and says nothing of its own while that is where you are. */
  const looked = $derived.by(() => { const one = watched === undefined ? -1 : line.findIndex(({ item: it }) => it.id === watched); return one < 0 || one === Math.floor(at) ? undefined : one; });
  const begins = $derived(Math.max(0, list.findIndex(({ item: one }) => one.id === (watched ?? line[Math.min(line.length - 1, Math.floor(at))]?.item.id)) - (watched ? 0 : 2))); // by hand: with the two before it, to see where you came from
  // A collection: how far you are in it, and which title is in view.
  const members = $derived(from.visits ? [] : detail?.members ?? []), reach = $derived(reachedIn(members, (one) => changed.of(one))), inView = $derived.by(() => { const one = members.findIndex(({ id }) => id === watched); return one < 0 || one === Math.floor(reach) ? undefined : one; });
  const coming = $derived(members[Math.floor(reach)] ?? members[0]), begun = $derived(!!coming && !!factsOf(coming).left), playSet = $derived(coming && can.play && item ? () => void plays.media(coming.id, { continuationId: item.id }) : undefined);
  useAlong(() => {
    if (stage !== 'ready' || !item) return undefined;
    const what = { id: item.id, name: nameOf(item), onplay: playNext };
    if (moment === 'halfway' && here && length > here) return movieLine({ ...what, scenes, here, length, look, onlook: (to) => { look = to; chosen = undefined; } });
    if (line.length > 1) return showLine({ ...what, all: line, at, look: looked, label: next && factsOf(next).left ? 'Resume' : 'Play', onlook: (to) => { watched = line[to]?.item.id; if (watched) row?.show(watched); } });
    // A movie that is not begun, or seen: the same bar, which only says how far someone is.
    if (item.kind === 'movie' && length) return wholeLine({ ...what, one: 'minute', at: item.watched ? length / 60 : here / 60, length: length / 60, play: item.watched ? 'Play again' : 'Play' });
    if (members.length > 1) return setLine({ ...what, onplay: playSet, off: !coming?.available, all: members, at: reach, look: inView, label: begun ? 'Resume' : 'Play', onlook: (to) => { watched = members[to]?.id; titles?.show(to); } });
    return undefined;
  });
</script>

{#snippet actions(it: Featured)}
  {#if does && from.visits && item}{@render does(item, clip && (() => (chosen = undefined)))}
  {:else if about && item}
    {#key about.id}
      <TitleMenu title={shownOf(about)} now={facts} {can} ahead={!about.available && can.request}>
        {#snippet children(menu, behind, request, screenOf)}
          {#if goes && can.play && !facts.comes}<Button material="clear" icon="play" {label} onclick={play} />
          {:else if facts.comes && screenOf}<Button material="clear" icon="bell" label="Tell me" pressed={screenOf.active.watchlist} whenOn={{ icon: 'check', label: 'You will hear' }} disabled={screenOf.working} onclick={() => screenOf.keep('watchlist')} />
          {:else if behind.request && !about.available}<Button material="clear" icon="download" label={facts.request === 'asked' ? 'Requested' : facts.request === 'coming' ? 'On its way' : 'Request'} onclick={request ?? (() => asks.open(about.id))} />{/if}
          {#if screenOf}
            {#if stars}<Rating label="Your stars" value={own.rating ?? 0} disabled={screenOf.working} onchange={(rating) => screenOf.rate(rating || null)} />{/if}
            <!-- Beside the stars, or a moment to play from, a narrow screen has no room for these. They are behind the More button too. -->
            {#if !(screen.narrow && (stars || look !== undefined))}
              {#if episode}<Button bare material="none" icon="check" label="Mark as watched" pressed={screenOf.active.watched} whenOn={{ icon: 'checkCircle', label: 'Watched' }} disabled={screenOf.working || !!facts.comes} onclick={() => (screenOf.active.watched ? screenOf.unwatched() : screenOf.watched('now'))} />
              {:else}<Button bare material="none" icon="bookmark" label="Keep for later" pressed={screenOf.active.watchlist} whenOn={{ label: 'Kept for later' }} disabled={screenOf.working} onclick={() => screenOf.keep('watchlist')} />{/if}
              <Button bare material="none" icon="heart" label="Like" pressed={screenOf.active.favourite} whenOn={{ label: 'Liked' }} disabled={screenOf.working} onclick={() => screenOf.keep('favourite')} />
            {/if}
          {/if}
          {#if menu}<Button bare material="none" icon="more" label="More" {menu} />{/if}
          {#if it.id !== item.id}<Button bare material="none" icon="close" label={`Back to ${nameOf(item)}`} onclick={() => (chosen = undefined)} />
          {:else if look !== undefined}<Button bare material="none" icon="history" label="Back to where you are" onclick={() => (look = undefined)} />{/if}
        {/snippet}
      </TitleMenu>
    {/key}
  {/if}
{/snippet}
{#snippet hero()}
  {#if lead}<Hero full={!seasons.length && !detail?.members.length && !people.length} titles={[lead]} hold={clip ? 0 : undefined} {actions} />
  {:else if stage === 'loading'}<Hero full titles={[{ id: 'loading', name: '', sky: 'dusk' }]}>{#snippet actions()}<Waiting as="buttons" />{/snippet}</Hero>
  {:else}
    <Hero full titles={[{ id: stage, name: stage === 'gone' ? 'This title isn’t here' : 'This page can’t be reached', story: stage === 'gone' ? 'It may have been removed, or the link is not right.' : 'Coast did not answer. Try again in a moment.', sky: 'dusk' }]}>
      {#snippet actions()}
        {#if stage === 'failed'}<Button material="clear" icon="retry" label="Try again" onclick={() => load()} />{/if}
        <Button material="clear" icon="home" label="For You" href="/for-you" />
      {/snippet}
    </Hero>
  {/if}
{/snippet}
{#snippet said()}{#each reviews as { id: one, by, says, value, href } (one)}<Cell label={by} line={says} long {value} {href} away={!!href} />{/each}{/snippet}

{#snippet part(which: Row)}
  {#if which === 'friends'}{#if item && !from.visits}<Friends of={others.social[item.id]} art={picturesOf(item, true)[0]} quiet={item.kind === 'movie' && moment !== 'seen'} />{/if}
  {:else if which === 'cast'}{#if people.length}<Section title="Cast and crew" href={from.visits || !item ? undefined : castHref(item.id)}>{#each people as { id: one, name, as, art } (one)}<Card shape="circle" caption {name} line={as || undefined} art={art && cardOf(art)} href={from.visits ? undefined : personHref(one)} onclick={from.visits ? undefined : meets({ id: one, name, art, line: as || undefined })} />{/each}</Section>{/if}
  {:else if which === 'trailers'}
    {#if clips.length && item}
      <Section title="Trailers">
        {#each clips as one (one.id)}
          <Card shape="wide" caption name={one.name} art={[`${one.picture}&size=card`, ...picturedAs(picturesOf(item, true), {})]} badges={chosen === one.id ? [{ id: 'here', icon: 'eye', bare: true, label: 'Shown at the top' }] : []} corners={{ 'top-right': ['here'] }} action={{ icon: 'play', label: `Play ${one.name}`, onclick: () => screenClip(one) }} onpoint={(is) => { if (is) measure(one); }} onclick={() => screenClip(one)} />
        {/each}
      </Section>
    {/if}
  {:else if which === 'set'}{#if sets.length}<Section title="Collections" foot steps>{#each sets as one (one.id)}<Deck name={nameOf({ kind: 'collection', title: one.title })} line={`${one.items.length} titles`} arts={one.items.flatMap((title) => picturesOf(title, false).slice(0, 1)).slice(0, 3)} onclick={() => void goto(`/media/${one.id}`)} />{/each}</Section>{/if}
  {:else}
    {#if item && (story || (known && (rates || scores.length || details.length)))}
      <Section title="About" list>
        {#if story}<Swap id={episode?.id ?? item.id} what={story}>{#snippet children(story)}<Text as="p" role="read">{story}</Text>{/snippet}</Swap>{/if}
        {#if known && (rates || scores.length || reviews.length)}
          <Cells label="Ratings">
            {#if rates}<TitleMenu title={shownOf(item)} now={own} {can}>{#snippet children(_menu, _behind, _request, it)}{#if it}<Cell icon="star" label="You"><Rating value={own.rating ?? 0} disabled={it.working} onchange={(rating) => it.rate(rating || null)} /></Cell>{/if}{/snippet}</TitleMenu>{/if}
            {#each scores as { from, value, href } (from)}<Cell icon="globe" label={from} {value} {href} away={!!href} />{/each}
            {#if reviews.length}<Cell icon="chat" label="Reviews" value={String(reviews.length)} details={said} />{/if}
          </Cells>
        {/if}
        {#if details.length}<Cells label="Details">{#each details as { icon, label, value } (label)}<Cell {icon} {label} {value} />{/each}</Cells>{/if}
      </Section>
    {/if}
  {/if}
{/snippet}

{#if reading}<Reading detail={reading} known={others} />
{:else if stage === 'other'}<NotYet />
{:else}
  <Page {hero} bind:this={whole}>
    {#if stage === 'ready' && item}
      {#if show}<Episodes bind:this={row} all={episodes === 'failed' ? 'failed' : episodes && list} from={begins} {chosen} bind:opened onlook={(one) => (watched = one)} onchoose={choose} />
      {:else if detail?.members.length && !from.visits}
        <!-- In the order it is seen, each with its number, and what you have seen has its tick whichever badges you picked. -->
        <Section title="In order" bind:this={titles} at={Math.min(members.length - 1, Math.floor(reach))} steps>{#each members as one, i (one.id)}<Rank place={i + 1} art={picturesOf(one, true)[0]}><Title title={shownOf(one)} still guide onpoint={(is) => { if (is) watched = one.id; }} /></Rank>{/each}</Section>
      {/if}
      {#if after.length}<Section title="What comes next" size="large" steps>{#each after as one (one.id)}<Title large title={shownOf(one)} />{/each}</Section>{/if}
      {#each rows as which (which)}{@render part(which)}{/each}
    {/if}
  </Page>
{/if}
