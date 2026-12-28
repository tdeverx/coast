<!--
  The way round Coast, to click through. What stands where is the same on every page: the top left goes anywhere, the foot belongs to the page and holds all it can be set to, and between them is only what the page is about.
  The sidebar has every page there is, and what of this can be set another way.
-->
<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { Cell, Cells, Chat, Dock, Edge, Frame, FullPlayer, Hands, Pill, Player, Segmented, Side, Stack, Swap, Switch, Text, grey, screen, type ChatLine, type Held, type SidePage } from '../../coastal';
  import type { MediaView } from '../../src/lib/ui/types';
  import Among from '../player/Among.svelte';
  import { movieLine, showLine } from '../../src/next/title/lines';
  import { allOf } from '../../src/next/title/seasons';
  import { opens } from '../card/opens';
  import Picking from '../card/Picking.svelte';
  import { friends } from '../friends/who';
  import { people } from '../hub/people';
  import * as pool from '../row-styles/pool';
  import Bar from './Bar.svelte';
  import Asking from '../settings/Asking.svelte';
  import Detail from './backstage/Detail.svelte';
  import { rooms } from './backstage/things.svelte';
  import { provideCore } from './core.svelte';
  import Foot from './Foot.svelte';
  import { EPISODE, episodes, lengthOf, momentOf, reached, scenesOf } from './items';
  import { albums, alongOf, collectionOf, gameOf, games, issuesOf, nextIn, read, runOf, runs, seenIn, seriesOf, bookOf, books, wholeOf } from './media';
  import { map, type PageId } from './pages';
  import Place from './Place.svelte';
  import { providePlays } from './plays.svelte';
  import { seen } from '../together/data';
  import { social } from '../together/hooks';
  import Send from '../together/Send.svelte';
  import { provideCompany } from '../together/state.svelte';
  import Story from '../together/Story.svelte';
  import Top from '../together/Top.svelte';

  const core = provideCore(), company = provideCompany(), plays = providePlays(), { playback } = plays, { backstage } = core, server = backstage.hub;
  $effect(() => () => server.stop());
  $effect(() => { grey.on = core.greys; });
  opens.title = core.open; opens.place = core.place;
  social.review = company.review; social.send = (thing) => { company.close(); company.sending = thing; core.hub = true; };
  // What stands open beside a page belongs to where it was opened, so nothing of it is left for the next time.
  $effect(() => { if (!core.hub) company.close(); });
  $effect(() => { void core.at; untrack(() => { company.rest(); company.open = false; if (company.sending) { company.close(); core.hub = false; } if (core.at.page !== 'profile' || core.at.id) company.editing = false; }); });
  // The chat keeps pointing at what it was opened for until it is pointed at something else, or the page changes. Its line is where the keyboard goes.
  $effect(() => { if (company.open) void tick().then(() => document.querySelector<HTMLTextAreaElement>('textarea[enterkeyhint=send]')?.focus()); });
  let wide = $state(0), over = $state(false);
  const alone = $derived(screen.phone && core.searching), covered = $derived(screen.narrow && core.hub);

  /** The one media bar, on the page of a title. */
  const hands = new Hands();
  hands.there = true;
  const view = (one: Partial<MediaView> & { id: string }): MediaView => ({ title: one.id, kind: 'episode', available: true, watched: false, watchlist: false, favourite: false, collected: false, dropped: false, rating: null, progress: 0, duration: 2500, playCount: 0, ...one });
  const all = allOf(episodes.map(view), []);
  const onplay = () => { if (core.title) plays.watch(core.title); };
  const line = $derived.by((): Held | undefined => {
    const { page, id } = core.at, { look } = core, onlook = (to?: number) => { core.look = to; }, own = { hands, onplay, onstop: () => {}, onlook: () => {} };
    if (page === 'collection') { const { name, titles } = collectionOf(id); return { ...own, ...alongOf({ id: name, name, one: 'title', list: titles.map((one) => ({ id: one.id, name: one.name, line: String(one.year ?? ''), art: pool.wideOf(one) })), at: seenIn(titles.length), look, onlook }), onplay: () => plays.watch(titles[Math.floor(seenIn(titles.length))]!), play: 'Play' }; }
    if (page === 'book') { const book = bookOf(id), all = seriesOf(book); if (all.length < 2) return { ...own, ...wholeOf({ id: book.id, name: book.name, one: 'page', at: Math.min(book.page, book.pages), length: book.pages, look, onlook }), play: book.page ? 'Read on' : 'Read' }; const on = all.findIndex((one) => !read(one)), one = all[on]; return { ...own, ...alongOf({ id: all[0]!.id, name: all[0]!.series!, one: 'book', list: all.map(({ id, name, year, art }) => ({ id, name, line: String(year), art })), at: one ? on + one.page / one.pages : all.length, look, onlook }), play: 'Read on' }; }
    if (page === 'comic') { const run = runOf(id); return { ...own, ...alongOf({ id: run.id, name: run.name, one: 'issue', list: issuesOf(run).map(({ id, number, arc, art }) => ({ id, name: `Issue ${number}`, line: arc || undefined, art: art ?? run.art })), at: nextIn(run) - 1 + 0.4, look, onlook }), play: 'Read on' }; }
    if (page === 'game' || page === 'prizes') { const game = gameOf(id); return { ...own, ...wholeOf({ id: game.id, name: game.name, one: 'hour', at: game.hours, length: game.hours + game.left, look, onlook }), play: 'Play on Steam' }; }
    const { title } = core;
    if (!title) return;
    const does = { id: title.id, name: title.name, onplay };
    if (title.kind === 'show') return { ...showLine({ ...does, all, at: EPISODE, look, label: 'Resume', onlook }), hands, onstop: () => {} };
    const moment = momentOf(core, title.id);
    return { ...movieLine({ ...does, scenes: scenesOf(title), here: reached(core, title), length: lengthOf(title), look, onlook }), play: moment === 'halfway' ? 'Resume' : moment === 'seen' ? 'Watch again' : 'Play', hands, onstop: () => {} };
  });
  /** The controls of what plays, while it has the whole screen. */
  const held = $derived.by((): Held | undefined => {
    if (!playback.whole) return;
    const { last: playing, flip, stop, seek, back, skip } = playback, { book } = plays;
    return { hands: plays.hands, playing, volume: screen.phone ? undefined : plays.volume, muted: playback.muted, onplay: flip, onstop: stop, onseek: seek, onback: back, onskip: skip, onvolume: (to) => { plays.volume = to; playback.muted = false; }, onmute: () => { playback.muted = !playback.muted; },
      pages: [...(book ? [{ id: 'read', icon: 'book' as const, label: 'Read from here', onclick: () => { playback.leave(); core.openWork('book', book.id); } }] : []), ...(plays.said && !book ? [{ id: 'lyrics', icon: 'subtitles' as const, label: 'Lyrics', pressed: plays.sings, onclick: () => { plays.sings = !plays.sings; } }] : []), ...(playback.among ? [{ id: 'list', icon: 'list' as const, label: book ? 'Chapters' : 'Up next', content: among }] : [])] };
  });
  let lines = $state.raw<ChatLine[]>([]), number = 0;
  /** In a party it is said to whoever is in it. Otherwise it is said about what the page is of, at the place you are in it, and kept. */
  const here = () => (core.title ? seen(core.title) : undefined);
  const say = (text: string) => { if (core.party && !company.target) lines = [...lines, { id: `mine ${++number}`, text }]; else company.send(text, here()); };
  const react = (sign: string, line?: ChatLine) => { if (core.party && !company.target) say(sign); else company.react(sign, line, here()); };
  $effect(() => { if (!core.party) return void (lines = []); const timer = setTimeout(() => { lines = [{ id: 'first', text: 'Shall we start at nine?', from: { name: friends[0]!.name, art: friends[0]!.art } }]; }, 900); return () => clearTimeout(timer); });
  /** One of each, for the list of every page. */
  const some: Partial<Record<PageId, string>> = { title: 'loki', album: albums[1]!.id, book: (books.find((one) => one.series && !read(one)) ?? books[0]!).id, comic: runs[0]!.id, game: games[0]!.id, prizes: games[0]!.id, collection: pool.set.name, automation: 'queue' };
  /** What a step on the canvas can be set to, and Backstage. */
  const step = $derived(core.hub && !server.place && !backstage.trail.length ? server.beside : undefined), last = $derived(core.hub ? backstage.trail.at(-1) : undefined);
  const deeper = $derived<SidePage | undefined>(core.hub && company.editing ? { id: 'top', title: 'The top of your page', content: top } : core.hub && company.sending ? { id: `send ${company.sending.id}`, title: 'Send to', content: send } : last ? { id: last, title: backstage.titleOf(last), named: last.startsWith('whole/'), art: backstage.thing(last)?.shape === 'wide' ? backstage.thing(last)!.art : undefined, content: detail } : undefined);
</script>

<svelte:window onhashchange={core.hear} onkeydown={(event) => { if (event.key !== 'Escape' || event.defaultPrevented || !core.hub) return; event.preventDefault(); if (company.beside) company.close(); else if (backstage.trail.length) backstage.back(); else core.hub = false; }} />

{#snippet content()}<Swap id={`${core.at.page} ${core.at.id ?? ''}`} what={core.at}>{#snippet children(at)}<Place {at} />{/snippet}</Swap>{/snippet}
{#snippet bar()}<Dock at="top" shown={!covered && !over && !playback.whole} whole={alone} leave={wide}>{#snippet beside(room)}<Bar {room} />{/snippet}</Dock><Foot />{/snippet}
{#snippet among()}<Among {playback} />{/snippet}
{#snippet stage()}<FullPlayer playing={playback.last} open={playback.whole} covered={core.hub} hands={plays.hands} lines={plays.lines} record={plays.record} bind:volume={plays.volume} bind:muted={playback.muted} bind:controls={plays.controls} bind:stands={plays.stands} onclose={playback.leave} ongone={() => { playback.there = false; }} onplay={playback.flip} onstop={playback.stop} onseek={playback.seek} onback={playback.back} onskip={playback.skip} />{/snippet}
{#snippet pill()}<Player playing={playback.playing} shown={!core.hub && !alone} aside={core.hub} bind:width={wide} bind:over onplay={playback.flip} onskip={playback.skip} onstop={playback.stop} onseek={playback.seek} onfull={playback.full}>
  <Pill you={{ name: people[0]!.name, art: people[0]!.face }} label="Every page, and what can be set" pressed={core.hub} onclick={() => (core.hub = !core.hub)} shown={!alone && (!playback.whole || plays.controls || core.hub)} />
</Player>{/snippet}
{#snippet blur()}<Edge at="right" shade shown={core.hub && !server.canvas} />{/snippet}
{#snippet detail(_: boolean, page: SidePage)}<Detail id={page.id} stage={backstage} />{/snippet}
{#snippet top()}<Top />{/snippet}
{#snippet send()}{#if company.sending}<Send thing={company.sending} />{/if}{/snippet}
{#snippet hub()}<Side label="Every page, and what can be set" open={core.hub} onclose={step && !screen.narrow ? undefined : () => (core.hub = false)} page={step} preview={screen.narrow ? step?.preview : undefined} {deeper} back={company.beside ? company.close : deeper ? backstage.back : undefined}><Stack>
  <Story />
  <Cells label="The server"><Cell icon="server" label="Backstage" line={rooms.map(({ name }) => name).join(', ')} value={backstage.needs.length ? String(backstage.needs.length) : undefined} opens onclick={() => backstage.enter()} /></Cells>
  <Stack gap="nest"><Text role="title">Try it another way</Text>
    <Cells>
      <Cell icon="search" label="Search says where you are"><Switch label="Search says where you are" bind:on={core.says} /></Cell>
      <Cell icon="discover" label="Words instead of icons"><Switch label="Words instead of icons" bind:on={core.written} /></Cell>
      <Cell icon="image" label="Black and white if missing"><Switch label="Black and white if missing" bind:on={core.greys} /></Cell>
      <Cell icon="list" label="Rows go on under one thing"><Switch label="Rows go on under one thing" bind:on={core.endless} /></Cell>
      <Cell icon="party" label="In a party"><Switch label="In a party" bind:on={core.party} /></Cell>
    </Cells>
    {#if core.title?.kind === 'movie'}<Segmented label="This movie is" options={[{ value: 'new', label: 'Not seen' }, { value: 'halfway', label: 'Halfway' }, { value: 'seen', label: 'Seen' }]} bind:value={() => momentOf(core, core.title!.id), (to) => { core.moment = to as typeof core.moment; core.look = undefined; }} />{/if}
  </Stack>
  {#each map as { name, all } (name)}<Stack gap="nest"><Text role="title">{name}</Text><Cells>{#each all as { name, icon, foot, to, id, side } (name)}
    <Cell {icon} label={name} line={foot} pressed={to && core.at.page === to && (id ?? '') === (to === 'discover' || to === 'library' || to === 'title' ? core.at.id ?? '' : '')} disabled={!to && !side} opens={side} onclick={side ? () => backstage.enter() : to ? () => core.go({ page: to, id: id ?? some[to] }) : undefined} />
  {/each}</Cells></Stack>{/each}
</Stack></Side><Asking />{/snippet}
{#snippet player()}<Chat at="left" lines={core.party && !company.target ? lines : company.lines} you={{ name: people[0]!.name, art: people[0]!.face }} player={held ?? line} bind:open={company.open} hint={company.hint ?? (core.party ? 'Say something' : core.title ? `About ${core.title.name}` : undefined)} alone={!core.party && !core.title && !company.target} aside={core.hub} shown={playback.whole ? plays.controls : (core.party || !!line || !!company.target) && !alone && !covered && !core.picks.on} onsend={say} onreact={react} ongone={() => {}} />{/snippet}
{#snippet toast()}<Picking picks={core.picks} />{/snippet}

<Frame {content} stage={playback.there ? stage : undefined} {bar} {blur} {hub} {pill} {player} {toast} />
