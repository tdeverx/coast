<!-- For You, bones only. Every piece is from the kit. This file only says what goes in which layer. -->
<script module lang="ts">
  /** What a row can do with a title, for rows from somewhere else. */
  export type Does = { owner: boolean; saved: (id: string) => boolean; open: (id: string) => void; play: (id: string, start?: boolean) => void; keep: (id: string) => void };
</script>
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { Button, Caption, Dialog, Dock, Edge, Frame, Hands, Hero, Page, Player, Section, Stack, Surface, Swap, Text, Weather, device, screen, watchDevice, type Featured, type NoteContent } from '../../coastal';
  import PartyChat from '../chat/PartyChat.svelte';
  import { Talk } from '../chat/talk.svelte';
  import { FrameRate } from '../../coastal/tools';
  import Progress from '../progress/Progress.svelte';
  import { goingOf, savedAtFirst, unseen } from '../progress/titles';
  import { Hub } from '../hub/sidebar.svelte';
  import HubPill from '../hub/HubPill.svelte';
  import HubRail from '../hub/HubRail.svelte';
  import HubSide from '../hub/HubSide.svelte';
  import { start } from '../hub/people';
  import { levelOf } from '../people/access';
  import { brief, urgent, type Kind } from '../notes/kinds';
  import { Playback } from '../player/playback.svelte';
  import Whole from '../player/Whole.svelte';
  import { Bar as Search, provideBar } from '../search/brain/bar.svelte';
  import { featured, heroOf, made, title as known, titles as all, universes, type Title } from '../search/brain/library';
  import SearchBar from '../search/SearchBar.svelte';
  import Place from '../search/Place.svelte';
  import Automatic from '../automations/One.svelte';
  import Backstage from '../settings/server/Backstage.svelte';
  import { tabsOf } from '../settings/server/tabs';
  import { titleOf as called } from '../settings/titles';
  import { alike, pageOf, placeOf } from '../title/library';
  import Collection from '../title/Collection.svelte';
  import Feature from '../title/Feature.svelte';
  import Marks from '../title/Marks.svelte';
  import Poster from '../title/Poster.svelte';
  import type { Kind as Carded } from '../card/badges';
  import Making from '../card/Making.svelte';
  import { wordingOf } from '../materials/said';
  import Titled from '../card/Title.svelte';
  import { begin } from '../title/play';
  import { from } from './media';
  import Materials from './review/Materials.svelte';
  import Review from './review/Review.svelte';
  import { review } from './review/state.svelte';

  let { panel, rows, at, playing = false }: {
    /** Opens with a song that plays. */
    playing?: boolean;
    /** Opens the settings there, `you` or `server` first. */
    at?: string[];
    /** Takes the place of the review panel. */
    panel?: Snippet<[hub: Hub]>;
    /** Takes the place of the rows between Progress and Universes, to try others on the same page. `across` is what stands between two rows. */
    rows?: Snippet<[does: Does, across: Snippet]>;
  } = $props();
  const on = review.on, talk = review.talk;
  const search = new Search();
  search.later = savedAtFirst;
  provideBar(search);
  const home = $derived(search.at.world === 'watch' && search.at.page === 'For You' && !search.at.title);
  // On a phone the open search takes the whole width.
  const alone = $derived(screen.phone && search.open);
  // One watch for a device that cannot keep up, see the kit.
  $effect(() => watchDevice());
  $effect(() => { if (search.open) hub.open = false; });
  // The hub sets the same settings as the search, and the panel can open it too.
  const hub = new Hub(search.shared, { get open() { return on.hub; }, set open(open) { on.hub = open; } });
  // The strength nobody picked is Coast's to lower on a device that struggles. One that someone set stays as set.
  const usual = untrack(() => hub.settings.now.strength as number);
  const falls = $derived((hub.settings.now.strength as number) * (hub.settings.now.strength === usual && device.struggles > 1 ? 0.5 : 1));
  // Your own settings stand in the hub, those of the server are pages here.
  const deep = $derived(search.at.world === 'backstage' ? search.at.path ?? [] : undefined);
  const behind = (path: string[]) => { const { people } = hub.running, tab = tabsOf(people.me).find(({ value }) => value === path[0]); search.go({ world: 'backstage', page: path.length > 1 ? called(path, people, true) : tab?.label ?? 'Overview', path }); if (screen.phone) hub.open = false; };
  search.reaches = ([side, tab]) => side === 'you' || levelOf(hub.running.people.me, tab) !== 'hidden';
  search.leads = ([side, ...path]) => (side === 'you' ? hub.into(path) : behind(path));
  search.meets = hub.meet;
  /** The kind of card that is being set up, in place of the page. Its options stand in the hub. */
  let making = $state<Carded>();
  hub.makes = (kind) => { making = kind; };
  // One of your own automations is a page too, opened from the hub.
  const own = $derived(search.at.world === 'yours' ? search.at.path?.[0] : undefined);
  const canvas = $derived(!!own || (deep?.[0] === 'automations' && deep.length > 1));
  hub.opens = (id) => search.go({ world: 'yours', page: hub.running.automations.one(id)!.name, path: [id] });
  $effect(() => { hub.along = own; });
  $effect(() => { if (own && hub.running.automations.one(own)?.by !== hub.me) untrack(() => search.go({ world: 'watch', page: 'For You' })); });
  untrack(() => { if (at) search.leads?.(at); });
  // Whoever does not look after the server has nothing to look for there.
  $effect(() => { if (deep && !hub.admin) untrack(() => search.go({ world: 'watch', page: 'For You' })); });
  /** A link to Backstage, wherever it stands. */
  const link = (event: MouseEvent) => { const to = event.target instanceof Element && event.target.closest('a[href^="#backstage"]')?.getAttribute('href'); if (to && !event.metaKey && !event.ctrlKey) { event.preventDefault(); behind(to.split('/').slice(1)); } };
  // Something to look at or listen to plays in the player, whether the search or the panel started it.
  const playback = new Playback({ get on() { return on.player; }, set on(playing) { on.player = playing; }, get whole() { return on.stage; }, set whole(whole) { on.stage = whole; } });
  $effect(() => { const item = search.playing; if (item) untrack(() => begin(playback, item)); });
  $effect(() => { if (playing) untrack(() => { const song = all.find(({ medium }) => medium === 'listen'); if (song) begin(playback, song); }); });
  // On top, what is worth finding out about. What you are in the middle of is further down.
  const seen = new Map<string, number>();
  const place = (id: string, seconds: number) => void seen.set(id, seconds);
  /** A film or a series is what its own page says it is. */
  const titleOf = (id: string) => pageOf(id)?.title ?? known(id);
  let heroes = $state.raw(featured);
  const feature = (id: string) => { const item = known(id); if (item) heroes = heroes.some((one) => one.id === id) ? heroes.filter((one) => one.id !== id) : [...heroes, item]; };
  // With nothing featured, a few from the library, picked once, until something is (Taylor, 25 December).
  const any = all.filter((item) => item.here && item.medium === 'watch' && item.large).map((item) => [Math.random(), item] as const).sort(([one], [other]) => one - other).slice(0, 5).map(([, item]) => item);
  const leads = $derived(home ? (heroes.length ? heroes : any).map((item) => heroOf(titleOf(item.id) ?? item, { note: heroes.length ? item.why : undefined, from: seen.get(item.id) })) : []);
  let lead = $state(0);
  const keep = (id: string) => { search.later = search.later.includes(id) ? search.later.filter((one) => one !== id) : [...search.later, id]; };
  /** Something lies over the page. */
  const covered = $derived(playback.there || on.dialog || on.menu || review.materials || search.open);
  let wide = $state(0), over = $state(false), controls = $state(false), rises = $state(0);
  $effect(() => () => { hub.stop(); talk.stop(); chat.stop(); });
  $effect(() => hub.friends.live());
  type Titles = ReturnType<typeof from>;
  const open = (id: string) => { const to = placeOf(id); if (to) search.go(to); };
  const play = (id: string, start = false) => { const title = titleOf(id); if (title) begin(playback, title, undefined, start); };
  const titles = $derived(from(start[hub.me]));
  /** What you have not started, in another order for everyone. */
  const others = $derived.by(() => { const all = made.filter(({ id }) => unseen[id]), at = start[hub.me]!; return [...all.slice(at), ...all.slice(0, at)]; });
  /** In minutes. A clip is not worth a whole row. */
  const LONG = 60;
  /** Between the rows: what is worth finding out about and does not already stand on top. */
  const worth = $derived(all.filter((item) => item.medium === 'watch' && item.large && !item.done && (item.minutes ?? LONG) >= LONG && !heroes.some(({ id }) => id === item.id)).slice(0, 5));
  // Caption for what cannot wait and for what brings an award nearer, the pill for the rest. What is only true right now is said, but not kept.
  const say = (kind: Kind) => (brief.has(kind) ? talk.say(kind) : hub.history.say(kind.note.id));
  // The next episode is offered along with the rest, and staying with this one sends that away.
  const notes = $derived([...playback.offer, ...talk.notes, ...hub.history.notes]);
  const leave = (note: NoteContent) => { if (playback.offer.some(({ id }) => id === note.id)) playback.stay(); talk.leave(note); hub.history.leave(note); };
  const loud = (note: NoteContent) => on.toast && (on.stage || (urgent.has(note.id) && hub.history.answered !== note.id));
  /** The hub's slim strip. A phone has no room for it, and a film has the screen to itself. */
  const rail = $derived(!!hub.settings.now.rail && !screen.phone && !on.stage);
  let stands = $state(0), said = $state<NoteContent>();
  /** The chat is there for as long as you are in a party. */
  const chat = new Talk(() => hub.going.friends), party = $derived(hub.settings.now.parties ? hub.going.inside?.id : undefined);
  hub.shows = open; hub.feels = (sign) => chat.react(sign);
  let writes = $state(false);
  /** Between a film on the whole screen and the pill, which holds its controls. */
  const hands = new Hands();
  // On the page the pill makes way for what Caption says, where the two would meet. Over a film Caption stands on the pill.
  const lifted = $derived(!on.stage && said && (screen.phone || hub.settings.now['pill-side'] === 'middle') ? stands : 0);
</script>

<svelte:window onkeydown={search.shortcut} onclick={link} />

{#snippet actions(it: Featured)}
  <Button material="clear" icon="info" label="Learn more" onclick={() => open(it.id)} />
  {@const item = titleOf(it.id)}
  {#if item}
    <Marks title={item} saved={search.later.includes(it.id)} owner={hub.me === 'morgan'} featured={heroes.some(({ id }) => id === it.id)} onopen={() => open(it.id)} onplay={(start) => play(it.id, start)} onsave={() => keep(it.id)} onfeature={() => feature(it.id)} />
  {/if}
{/snippet}

<!-- Somewhere else, or someone else: everything on it changes, so it comes into focus where it is. -->
{#snippet content()}<Swap id={making ? 'card' : home ? hub.me : deep ? 'backstage' : own ? `own ${own}` : [search.at.world, search.at.page, search.at.title].join(' ')} what={{ making, home, titles, others, leads, at: search.at, own: own ? hub.running.automations.one(own) : undefined }}>{#snippet children(now, here)}{#if now.making}<Making bind:kind={() => now.making!, (kind) => (making = kind)} open={hub.open} onbeside={(beside) => { if (here || (!beside && !making)) hub.beside = beside; }} onclose={() => (making = undefined)} />{:else if now.home}{@render page(now.titles, now.others, now.leads, here)}{:else if now.own}<Automatic {hub} one={now.own} automations={hub.running.automations} who={hub.me} onback={search.return} onopen={hub.opens!} />{:else if now.at.path}<Backstage {hub} path={now.at.path} onpath={behind} />{:else}<Place at={now.at} later={search.later} covered={covered || !here} owner={hub.me === 'morgan'} featured={(id) => heroes.some((one) => one.id === id)} onfeature={feature} from={(id) => seen.get(id)} onlater={keep} onplace={place} onplay={(...what) => begin(playback, ...what)} onopen={open} />{/if}{/snippet}</Swap>{/snippet}

{#snippet cards(titles: Title[], large = false)}
  {#each titles as title (title.id)}<Poster {title} {large} owner={hub.me === 'morgan'} saved={search.later.includes(title.id)} featured={heroes.some(({ id }) => id === title.id)} onopen={open} onplay={({ id }, start) => play(id, start)} onsave={keep} onfeature={known(title.id) ? () => feature(title.id) : undefined} />{/each}
{/snippet}

<!-- What is in it, where it has episodes, and else more like it. -->
{#snippet within(item: Title)}
  {@const season = pageOf(item.id)?.page.seasons?.[0]}
  {#if season}<Section title={season.name}>{#each season.episodes as one, at (one.id)}<Titled guide kind="episode" caption owner={hub.me === 'morgan'} title={{ id: one.id, name: one.name, wide: one.art ?? '', tall: '', line: `Episode ${at + 1}`, out: one.out, facts: one.facts }} onopen={() => open(item.id)} onplay={(start) => begin(playback, item, { season, at }, start)} />{/each}</Section>
  {:else}<Section title="More like this">{@render cards(alike(item))}</Section>{/if}
{/snippet}
{#snippet between(item: Title)}
  {#snippet row()}{@render within(item)}{/snippet}
  <Feature title={item} owner={hub.me === 'morgan'} saved={search.later.includes(item.id)} featured={heroes.some(({ id }) => id === item.id)} onopen={() => open(item.id)} onplay={(start) => play(item.id, start)} onsave={() => keep(item.id)} onfeature={() => feature(item.id)} {row} />
{/snippet}

{#snippet page(titles: Titles, others: Title[], leads: Featured[], here: boolean)}
  {#snippet hero()}<Hero titles={leads} bind:shown={lead} covered={covered || !here} onplace={place} {actions} />{/snippet}
  <Page {hero}>
    <Progress {titles} saved={(id) => search.later.includes(id)} owner={hub.me === 'morgan'} featured={(id) => heroes.some((one) => one.id === id)} onopen={open} onplay={play} onsave={keep} onfeature={(id) => (known(id) ? () => feature(id) : undefined)} />
    {#if rows}{#snippet across()}{#if worth[0]}{@render between(worth[0])}{/if}{/snippet}{@render rows({ owner: hub.me === 'morgan', saved: (id) => search.later.includes(id), open, play, keep }, across)}{:else}
    <Section title="New to you">{@render cards(others.filter((title) => goingOf(title).type === 'film'))}</Section>
    {#if worth[0]}{@render between(worth[0])}{/if}
    <Section title="With friends">{@render cards(others.filter((title) => goingOf(title).type === 'series'))}</Section>
    {#if worth.length > 1}<Section title="Worth a look">{@render cards(worth.slice(1), true)}</Section>{/if}
    {/if}
    <Section title="Universes">{#each universes as { name, inside, art } (name)}<Collection {name} {inside} {art} onopen={() => search.go({ world: 'universes', page: name })} />{/each}</Section>
  </Page>
{/snippet}

{#snippet stage()}<Whole {playback} look={wordingOf(hub.settings.now)} covered={on.hub} quiet={writes} under={said ? stands : 0} {hands} bind:volume={search.set.volume} bind:controls bind:stands={rises} />{/snippet}

{#snippet bar()}
  <Dock at="top" shown={on.bar && !hub.over && !over && !on.stage} whole={alone} start={screen.phone ? hub.corner : undefined} leave={hub.open ? hub.rest : wide} under={hub.below}>
    <!-- An open page's own choices take the place of the pages on a phone. Where there is room they stand after the search, until that opens. -->
    {#snippet beside(room)}<Stack across><SearchBar {room} back={!hub.corner} small={!!hub.corner && screen.phone} />{@const corner = search.open || screen.phone ? undefined : hub.corner}<Swap fit id={corner && 'corner'} what={corner}>{#snippet children(corner)}{@render corner()}{/snippet}</Swap></Stack>{/snippet}
  </Dock>
{/snippet}

{#snippet blur()}
  <Edge at="bottom" by="focus" shade shown={!!said && on.blur && !controls} {stands} art={said?.art} />
  <Edge at="right" shade shown={on.hub && on.blur && !hub.canvas} rail={rail && on.blur && !hub.canvas} />
{/snippet}

{#snippet side()}
  <HubRail {hub} there={rail} />
  <!-- The small player stands beside it, where there is room for that. -->
  <HubSide {hub} first={screen.narrow ? playback.row : []} />
  <Dialog bind:open={on.dialog} alert title="Hide from Progress?" message="Night Ferry goes from this row. Your place in it is kept.">
    {#snippet actions()}<Button label="Cancel" onclick={() => (on.dialog = false)} /><Button tinted danger label="Hide" onclick={() => (on.dialog = false)} />{/snippet}
  </Dialog>
{/snippet}

{#snippet pill()}
  <Player playing={playback.playing} shown={on.pill && !alone} aside={hub.open} bind:width={wide} bind:over onplay={playback.flip} onskip={playback.skip} onstop={playback.stop} onseek={playback.seek} onfull={playback.full}>
    <HubPill {hub} upright={rail} notes={notes.filter((note) => !loud(note))} onleave={leave} shown={on.pill && !alone && (!on.stage || controls || on.hub)} />
  </Player>
{/snippet}

<!-- Beside the open hub only the chat is left of it, for which it takes a party. -->
{#snippet player()}<PartyChat {hub} talk={chat} {party} {playback} {hands} bind:volume={search.set.volume} shown={on.stage ? controls || (on.hub && !!party) : !alone} above={lifted} keys={on.stage && !on.hub} bind:open={writes} />{/snippet}

<!-- Not over a film: that has the screen to itself. Nor over a canvas, where snow would be lost among the dots. -->
{#snippet sfx()}<Weather kind={review.falls} strength={falls} shown={!!hub.settings.now.weather && !on.stage && !canvas} />{/snippet}

{#snippet materials()}<Materials />{/snippet}

{#snippet menu()}<Dock at="center"><Surface material="glass" size="panel" nest><Surface><Text>Menu</Text></Surface></Surface></Dock>{/snippet}

{#snippet toast()}
  <Caption notes={notes.filter(loud)} above={rises} aside={on.hub || (rail && !!hub.place)} onleave={leave} bind:saying={said} bind:stands />
  <!-- Only for trying things, so on a phone it leaves the hub alone. -->
  {#if !playback.there && (!screen.phone || !hub.open)}{#if panel}{@render panel(hub)}{:else}<Review {say} above={screen.phone} />{/if}{/if}
{/snippet}

<Frame
  content={on.content ? content : undefined}
  stage={playback.there ? stage : undefined}
  {bar} {blur} hub={side} {pill} {player}
  sfx={on.sfx ? sfx : undefined}
  dialog={review.materials ? materials : undefined}
  menu={on.menu ? menu : undefined}
  {toast}
/>
{#if review.rate}<FrameRate pauses={!!import.meta.env.VITE_BLUR_TEST} />{/if}
