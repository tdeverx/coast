<!-- For You while it loads, while there is nothing in it and when something is wrong, one part at a time. What picks them is in the middle of the foot, and not part of the page. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Bar, Button, Card, Dock, Edge, Empty, Frame, Hero, Page, Player, Rows, Section, Segmented, Stack, Waiting, provideBehind, screen, type Behind, type Featured, type NoteContent } from '../../coastal';
  import FrameRate from '../../coastal/tools/FrameRate.svelte';
  import { from } from '../for-you/media';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';
  import { Hub } from '../hub/sidebar.svelte';
  import { film, Playback } from '../player/playback.svelte';
  import { Bar as Search, provideBar } from '../search/brain/bar.svelte';
  import SearchBar from '../search/SearchBar.svelte';
  import { looks, pages, places, States, type PlaceName } from './states.svelte';

  const states = new States(), hub = new Hub(), playback = new Playback(), search = new Search();
  provideBar(search);
  /** What stands behind the words, to pick one of the three. An address can say it too, like `#page-empty-words`. */
  let behind = $state<Behind>('glow');
  provideBehind(() => behind);
  $effect(() => () => { states.stop(); hub.stop(); });
  // The address can say where to start, like `#rows-empty`.
  const read = () => { const [place, look, back] = location.hash.slice(1).split('-'); if (back === 'glow' || back === 'words' || back === 'sky') behind = back; if (place in places) states.go(place as PlaceName, look); };
  read();
  let wide = $state(0), over = $state(false);
  const alone = $derived(screen.phone && search.open);

  /** On a phone what picks them would stand on the words of a page that is nothing else, so there it steps aside. */
  /** `?plain` leaves them out, for a picture of the page alone. */
  const plain = location.search.includes('plain');
  let picks = $state(!plain);
  $effect(() => { if (screen.phone && states.place === 'page' && pages[states.look]) picks = false; });

  // What someone picks is opened, so they see it.
  $effect(() => {
    const { place, look } = states;
    untrack(() => {
      hub.open = place === 'side' || place === 'activity';
      if (place === 'activity') hub.place = 'activity';
      if (place === 'search') void search.show().then(() => search.type(look === 'empty' ? 'marmalade' : 'night')); else search.hide();
      if (place === 'player') playback.start(film); else playback.stop();
    });
  });
  $effect(() => { if (search.open) hub.open = false; });

  const page = $derived(states.of('page')), row = $derived(states.of('rows')), side = $derived(states.of('side')), found = $derived(states.of('search'));
  const titles = from(0), hero = titles[0];
  const says = $derived(pages[page]);
  /** What was tried and is still so says that, and the lamp looks round faster while it tries. */
  const tried = (first: string, still = first) => (states.tries ? still : first);
  const lead = $derived<Featured>(page === 'loading' ? { id: 'loading', name: 'Loading', sky: 'dawn', loading: true }
    : says ? { id: `${page} ${states.tries ? 'again' : ''}`, name: tried(says.name, says.again), story: says.story, sky: page === 'away' && states.busy ? 'search' : says.sky }
    : { id: hero.id, name: hero.name, art: hero.wide, facts: ['Film', '2026', '1 h 54'], story: 'A lamp keeper finds the sea has kept a copy of every light she ever lit.' });
  const helps = () => { if (page === 'empty') states.go('search', 'fine'); else if (page === 'lost' || page === 'soon') states.go('page', 'fine'); else states.again(); };

  const playing = $derived.by(() => {
    const now = playback.playing, look = states.of('player');
    if (!now) return undefined;
    if (look === 'loading') return { ...now, at: 0, loading: true };
    if (look === 'failed') return { ...now, paused: true, wrong: states.busy ? 'Trying again' : tried('Jellyfin is away', 'Still away'), loading: states.busy, sky: states.busy ? 'search' as const : 'night' as const };
    return now;
  });
  const rows = $derived<NoteContent[] | undefined>(side === 'loading' ? [...hub.pinned, ...hub.rows].slice(0, 4).map(({ id }) => ({ id, title: 'Loading', loading: true })) : undefined);
  const instead = $derived({ rows: { empty: quiet, failed: rowsFailed }[side], activity: { loading: coming, empty: caught, failed: activityFailed }[states.of('activity')] });
</script>

{#snippet again()}<Button material="clear" icon="retry" label="Try again" busy={states.busy} onclick={states.again} />{/snippet}

{#snippet actions()}
  {#if says}<Button material="clear" icon={page === 'empty' ? 'search' : page === 'lost' || page === 'soon' ? 'home' : 'retry'} label={says.does} busy={states.busy} onclick={helps} />
  {:else}<Button material="clear" icon="info" label="Learn more" /><Button bare material="none" icon="bookmark" label="Keep for later" /><Button bare material="none" icon="heart" label="Like" />{/if}
{/snippet}

{#snippet wideCards()}<Waiting shape="wide" caption />{/snippet}
{#snippet tallCards()}<Waiting />{/snippet}
{#snippet none()}<Empty caption sky="clear" title="Nothing on the go" line="What you start and don’t finish waits here."><Button material="clear" icon="shuffle" label="Pick for me" onclick={() => states.go('rows', 'fine')} /></Empty>{/snippet}
{#snippet broken()}<Empty caption sky="overcast" title={tried('This row didn’t load', 'Still not loading')} line="The rest of the page is fine.">{@render again()}</Empty>{/snippet}

{#snippet lookout()}<Hero titles={[lead]} covered={search.open} full={!!says} {actions} />{/snippet}
{#snippet sections()}
      <Section title="Progress" instead={page === 'loading' || row === 'loading' ? wideCards : row === 'empty' ? none : row === 'failed' ? broken : undefined}>{#each titles.slice(4) as title (title.id)}<Card shape="wide" caption line="42 min left" art={title.wide} name={title.name} onclick={() => {}} />{/each}</Section>
      <Section title="New to you" instead={page === 'loading' || row === 'loading' ? tallCards : undefined}>{#each titles.slice(1) as title (title.id)}<Card art={title.tall} name={title.name} onclick={() => {}} />{/each}</Section>
{/snippet}
{#snippet content()}<Page hero={lookout} children={says ? undefined : sections} />{/snippet}

{#snippet missing()}<Empty sky="clear" title="Not in your library" line="Coast can ask for “{search.query}”."><Button material="clear" icon="plus" label="Request it" onclick={search.hide} /></Empty>{/snippet}
{#snippet unreached()}<Empty sky="night" title={tried('Search is away', 'Still away')} line="Your places and settings still open.">{@render again()}</Empty>{/snippet}
{#snippet bar()}
  <Bar shown={!hub.over && !over} leave={alone ? 0 : hub.open ? hub.rest : wide}>{#snippet start()}<Stack across><SearchBar loading={found === 'loading' ? 3 : 0} nothing={{ empty: missing, failed: unreached }[found]} />{#if screen.phone && !search.open && !plain}<Button bare icon="layers" label="Try the states" pressed={picks} onclick={() => (picks = !picks)} />{/if}</Stack>{/snippet}</Bar>
{/snippet}

{#snippet blur()}<Edge at="right" shade shown={hub.open} />{/snippet}

{#snippet quiet()}<Empty sky="clear" title="All quiet" line="Parties and requests show up here."><Button material="clear" icon="party" label="Start a party" onclick={() => states.go('side', 'fine')} /></Empty>{/snippet}
{#snippet rowsFailed()}<Empty sky="overcast" title={tried('This didn’t load', 'Still not loading')} line="Parties go on without it.">{@render again()}</Empty>{/snippet}
{#snippet coming()}<Rows label="Activity" notes={[1, 2, 3, 4, 5].map((id) => ({ id: `${id}`, title: 'Loading', loading: true }))} />{/snippet}
{#snippet caught()}<Empty sky="clear" title="All caught up" line="What friends do and what’s ready lands here." />{/snippet}
{#snippet activityFailed()}<Empty sky="overcast" title={tried('Activity didn’t load', 'Still not loading')} line="Nothing in it is lost.">{@render again()}</Empty>{/snippet}
{#snippet hubSide()}<HubSide {hub} {rows} {instead} />{/snippet}

{#snippet pill()}
  <Player {playing} shown={!hub.open && !alone} bind:width={wide} bind:over onplay={() => { if (playing?.wrong) states.again(); else playback.flip(); }} onskip={playback.skip} onstop={playback.stop} onseek={playback.seek}>
    <HubPill {hub} shown={!alone} />
  </Player>
{/snippet}

{#snippet toast()}
  {#if !plain && (picks || !screen.phone)}<Dock at="bottom" above={screen.phone && hub.open}><Stack gap="nest">
    <Segmented label="Behind the words" options={[{ value: 'glow', label: 'Glow' }, { value: 'words', label: 'Just words' }, { value: 'sky', label: 'Lighthouse' }]} bind:value={behind} />
    <Segmented label="State" options={looks[states.place]} bind:value={() => states.look, (look) => states.go(states.place, look)} />
    <Segmented label="Where" options={Object.entries(places).map(([value, label]) => ({ value, label }))} bind:value={() => states.place, (place) => states.go(place as PlaceName)} />
  </Stack></Dock>{/if}
{/snippet}

<svelte:window onkeydown={search.shortcut} onhashchange={read} />
<Frame {content} {bar} {blur} hub={hubSide} {pill} {toast} />
{#if location.search.includes('fps')}<FrameRate />{/if}
