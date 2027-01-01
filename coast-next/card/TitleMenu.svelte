<!--
  Everything you can do with a title, as the menu of its card or of any button for it: every action Coast has today,
  for every kind of title, and only what this person may do. One menu, so a card, the hero and a page can never differ.
  It stands round that and not in the menu, because a menu goes away and what it asks has to stay.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { opens } from './opens';
  import { Button, Cell, Divider, Rating } from '../../coastal';
  import { EDITIONS, LANGUAGES, PARTS, PLATFORMS, SEASONS, TRACKS, VERSIONS, asksOf, found, grouped, heard, linked, paged, roundOf, roundSays, said, scopeOf, screened as onScreen, seasonOf, stateOf, tasted } from './acts';
  import type { BadgeId, Made } from './badges';
  import { roles, type Can } from './can';
  import { words, type Shown } from './titles';
  import TitleAsk, { type Ask } from './TitleAsk.svelte';
  import { mine, type Round, type Yours } from './yours.svelte';
  let { title, kind, now, here, owner = false, can = owner ? roles.admin : roles.member, featured = false, entry, onopen, onplay, onsave, onfeature, onpick, children }: {
    title: Pick<Shown, 'id' | 'name' | 'out'>; kind: Made;
    /** What is known about it at this moment. */
    now: Yours;
    /** It can be played, or read. */
    here: boolean;
    /** Looks after the server. Short for `can` as an admin. */
    owner?: boolean;
    /** What this person may do. The menu leaves out the rest, or says why not. */
    can?: Can;
    featured?: boolean;
    /** It stands in a list someone ordered themselves, so it can be moved and taken out there. */
    entry?: { first?: boolean; last?: boolean; onmove: (by: -1 | 1) => void; onremove: () => void };
    onopen?: () => void; onplay: (start?: boolean) => void; onsave: () => void; onfeature?: () => void;
    /** Starts picking several, with this one. Only where the cards round it can be picked too. */
    onpick?: () => void;
    /** Gets the whole menu, and for each badge the part of it that the badge is about. Without `can.use` there is no menu. */
    /** And how to ask for it right away, where that is one question: a film or a series this person may request. */
    children: Snippet<[menu: Snippet | undefined, behind: Partial<Record<BadgeId, Snippet>>, request: (() => void) | undefined]>;
  } = $props();
  const REACTIONS = [['❤️', 'Love'], ['😂', 'Laugh'], ['😮', 'Surprised'], ['😢', 'Sad'], ['🔥', 'Fire']];
  let ask = $state<Ask>(), about: string | undefined = $state(), sharp = $state(false), tongue = $state(LANGUAGES[0]!.code);
  let picked = $state<{ plain: number[]; sharp: number[] }>({ plain: [], sharp: [] }), refreshing = $state(false), refreshed = $state(false), looking = $state(false), part = $state(0);
  const id = $derived(title.id), set = (change: Yours) => mine.set(id, change);
  // A button can go on to another title, and what was picked for the last one stays behind.
  $effect(() => { void id; picked = { plain: [], sharp: [] }; refreshed = false; part = 0; });
  const say = $derived(words[kind]), screened = $derived(onScreen(kind)), group = $derived(grouped(kind)), music = $derived(heard(kind)), reads = $derived(paged(kind)), game = $derived(kind === 'game');
  /** Stands for all its parts, so it plays and is asked for as a whole. */
  const whole = $derived(kind === 'film' || kind === 'series');
  const resumes = $derived(reads ? !!now.page && now.reading !== 'done' : !!now.left || !!now.behind), goes = $derived(!now.hidden && (resumes || !!now.queued));
  const checked = $derived(mine.checkedIn?.id === id ? mine.checkedIn : undefined);
  /** What you check in to is one of its parts. */
  const parted = $derived(kind === 'series' || kind === 'season' || kind === 'artist'), parts = $derived(PARTS[kind === 'artist' ? 'listen' : 'watch']);
  const asks = $derived(asksOf(now, kind, can.answer)), asked = $derived(asks.some(({ state }) => state === 'asked' || state === 'coming'));
  const round = $derived(roundOf(now)), rounds = $derived(now.rounds ?? []), replaying = $derived(!!round?.again && round.state !== 'done' && round.state !== 'dropped');
  const day = (date?: Date) => date?.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const open = (what: Ask, which?: string) => { about = which; ask = what; };
  const checkIn = (what: string) => { mine.checkedIn = { id, what }; };
  const leave = () => { mine.checkedIn = undefined; };
  /** Without a date it is now. All of a series or a collection is asked about first. */
  const mark = () => { if (group) open('all'); else if (kind === 'artist') open('watched'); else if (game) mine.played(id, now); else if (reads) set({ reading: 'done', watched: true, last: new Date(), page: now.pages }); else if (music) set({ last: new Date() }); else mine.watched(id); };
  const finish = () => { if (group || music) { set({ last: new Date() }); leave(); } else mine.watched(id); };
  const flip = (season: number, which: 'plain' | 'sharp') => { const all = picked[which]; picked = { ...picked, [which]: all.includes(season) ? all.filter((one) => one !== season) : [...all, season] }; };
  const turn = (state: Round['state']) => { if (round) set({ rounds: rounds.map((one) => (one.id === round.id ? { ...one, state } : one)) }); };
  /** Stands in for a server that takes a moment. */
  const wait = (during: (busy: boolean) => void, then: () => void) => { during(true); setTimeout(() => { during(false); then(); }, 1600); };
  const refresh = () => wait((busy) => (refreshing = busy), () => (refreshed = true));
  const look = () => wait((busy) => (looking = busy), () => set({ unknown: false }));
</script>

<!-- Playing, reading and listening. -->
{#snippet versions()}{#each VERSIONS as one (one)}<Cell label={one} pressed={(now.version ?? VERSIONS[0]) === one} onclick={() => set({ version: one })} />{/each}{/snippet}
{#snippet languages()}
  {#each LANGUAGES as language, i (language.code)}
    {#snippet results()}
      {#each found(language.code).slice(0, 5) as one (one.id)}<Cell label={one.name} line={said(one) || undefined} pressed={now.subtitles === one.name} keeps onclick={() => set({ subtitles: one.name })} />{:else}<Cell label="No subtitles found" disabled onclick={() => {}} />{/each}
      <Divider />
      <Cell icon="search" label="Advanced search" opens onclick={() => { tongue = language.code; open('subtitles'); }} />
    {/snippet}
    <Cell label={language.label} value={i ? undefined : 'Yours'} menu={results} />
    {#if !i}<Divider />{/if}
  {/each}
{/snippet}
{#snippet subtitles()}
  {#each TRACKS as one (one)}<Cell label={one} pressed={(now.subtitles ?? TRACKS[0]) === one} onclick={() => set({ subtitles: one })} />{/each}
  {#if now.subtitles && !TRACKS.includes(now.subtitles)}<Cell label={now.subtitles} line="Downloaded" pressed onclick={() => {}} />{/if}
  <Divider />
  {#if can.subtitles}<Cell icon="search" label="Find more" menu={languages} />{/if}
{/snippet}
{#snippet plays()}
  <Cell icon={reads ? 'book' : 'play'} label={resumes ? 'From where you were' : 'From the beginning'} value={now.left && screened ? `${now.left} min left` : reads && now.page ? `Page ${now.page}` : undefined} onclick={() => onplay()} />
  {#if resumes}<Cell icon="skipBack" label="From the beginning" onclick={() => onplay(true)} />{/if}
  {#if kind === 'album' || kind === 'artist'}<Cell icon="shuffle" label="Shuffle" onclick={() => onplay(true)} />
  {:else if screened && kind !== 'collection'}
    <Divider />
    <Cell icon="film" label="Version" value={now.version ?? VERSIONS[0]} menu={versions} />
    {#if !group}<Cell icon="subtitles" label="Subtitles" value={now.subtitles ?? TRACKS[0]} menu={subtitles} />{/if}
  {/if}
{/snippet}
{#snippet starts()}
  {#if kind === 'volume'}<Cell icon="list" label="View issues" disabled={!onopen} onclick={() => onopen?.()} />
  {:else if game}<!-- Nothing plays here. A game is checked in to. -->
  {:else if now.pending}<Cell icon="clock" label="Stream pending" hint="It is in the library. Coast waits for something it can play." disabled onclick={() => {}} />
  {:else if !here}<Cell icon="clock" label="Not in your library yet" disabled onclick={() => {}} />
  {:else if !(reads ? can.read : can.play)}<Cell icon="clock" label={reads ? 'Reading is off for you' : 'Playing is off for you'} disabled onclick={() => {}} />
  {:else if kind === 'track'}<Cell icon="play" label="Play" onclick={() => onplay()} />
  {:else if reads}<Cell icon="book" label={resumes ? 'Read on' : 'Read'} menu={plays} />
  {:else}<Cell icon="play" label={resumes ? 'Resume' : 'Play'} menu={plays} />{/if}
{/snippet}

<!-- Checking in. -->
{#snippet episodes()}
  {@const list = parts[part] ?? []}
  {#each list as one, i (one)}<Cell icon={!part && !i ? 'userCheck' : undefined} label={!part && !i ? `Check in to ${one}` : one} onclick={() => checkIn(one)} />{#if !part && !i}<Divider />{/if}{/each}
  <Divider />
  {#if part}<Cell icon="left" label={kind === 'artist' ? 'Earlier tracks' : 'Earlier episodes'} keeps onclick={() => (part -= 1)} />{/if}
  {#if part < parts.length - 1}<Cell icon="right" label={kind === 'artist' ? 'More tracks' : 'More episodes'} keeps onclick={() => (part += 1)} />{/if}
{/snippet}
{#snippet checks()}<Cell icon="check" label="Finish" onclick={finish} /><Divider /><Cell icon="close" label="Cancel check-in" onclick={leave} />{/snippet}
{#snippet checkins()}
  {#if checked}<Cell icon="userCheck" label="Checked in" value={parted ? checked.what : undefined} menu={checks} />
  {:else if parted}<Cell icon="userCheck" label="Check in" menu={episodes} />
  {:else}<Cell icon="userCheck" label="Check in" onclick={() => checkIn(title.name)} />{/if}
{/snippet}

<!-- Having it behind you, and doing it again. -->
{#snippet logs()}
  <Cell icon="check" label="Now" opens={group || kind === 'artist'} onclick={mark} />
  {#if title.out && !music && !reads && title.out <= new Date()}<Cell icon="clock" label={kind === 'film' || kind === 'collection' || game ? 'On release date' : 'On air date'} onclick={() => (game ? mine.played(id, now, title.out) : mine.watched(id, title.out))} />{/if}
  <Cell icon="calendar" label="Choose a date" opens onclick={() => open('watched')} />
{/snippet}
{#snippet reactions()}
  <Cell only label="Reaction">
    {#each REACTIONS as [sign, label] (sign)}<Button bare material="none" {sign} {label} pressed={now.reaction === sign} passed={!!now.reaction} onclick={() => set({ reaction: now.reaction === sign ? undefined : sign })} />{/each}
  </Cell>
{/snippet}
{#snippet agains()}
  {#if game ? replaying : now.again}<Cell icon="close" label={say.end} onclick={() => (game ? turn('dropped') : set({ again: undefined }))} />
  {:else}
    <Cell icon="replay" label="Now" onclick={() => (game ? mine.begun(id, now, { again: true }) : set({ again: new Date(), ...(reads && { reading: 'reading', page: 0 }) }))} />
    <Cell icon="calendar" label="Choose a date" opens onclick={() => open('again')} />
  {/if}
{/snippet}

<!-- Asking for it. -->
{#snippet seasons(which: 'plain' | 'sharp')}
  {@const all = picked[which]}
  {#each SEASONS as season (season)}
    {@const why = seasonOf(season, which === 'sharp', here, asks)}
    <Cell label={`Season ${season}`} value={why} disabled={!!why} pressed={all.includes(season)} keeps onclick={() => flip(season, which)} />
  {/each}
  <Divider />
  <Cell icon="download" label={all.length > 1 ? `Request ${all.length} seasons` : 'Request season'} opens disabled={!all.length} onclick={() => { sharp = which === 'sharp'; open('request'); }} />
{/snippet}
{#snippet sharpSeasons()}{@render seasons('sharp')}{/snippet}
{#snippet answers()}
  {#each asks as one (one.id)}
    {#snippet answer()}
      <Cell icon="info" label={stateOf[one.state]} value={one.yours ? undefined : one.by} disabled onclick={() => {}} />
      <Divider />
      {#if can.answer && one.state === 'asked'}
        <Cell icon="check" label="Approve" opens onclick={() => open('approve', one.id)} />
        <Cell icon="close" label="Decline" danger opens onclick={() => open('decline', one.id)} />
      {/if}
      {#if (one.yours || can.answer) && one.state !== 'declined'}<Cell icon="trash" label="Cancel request" danger opens onclick={() => open('cancel', one.id)} />{/if}
    {/snippet}
    <Cell icon="download" label={scopeOf(one)} line={one.yours ? 'Asked by you' : `Asked by ${one.by}`} menu={answer} />
  {/each}
{/snippet}
{#snippet requests()}
  {#if can.left === 0}<Cell icon="info" label="No requests left this week" disabled onclick={() => {}} />
  {:else if kind === 'series'}
    {@render seasons('plain')}
    <Divider />
    <Cell icon="hd" label="Request 4K" menu={sharpSeasons} />
  {:else}
    {@const taken = asks.find((one) => !one.sharp && one.state !== 'declined')}
    {@const taken4k = asks.find((one) => one.sharp && one.state !== 'declined')}
    <Cell icon="film" label="Standard" value={here ? 'In your library' : taken ? 'Requested' : undefined} opens={!here && !taken} disabled={here || !!taken} onclick={() => { sharp = false; open('request'); }} />
    <Divider />
    <Cell icon="hd" label="4K" value={taken4k ? 'Requested' : undefined} opens={!taken4k} disabled={!!taken4k} onclick={() => { sharp = true; open('request'); }} />
  {/if}
  <Divider />
  {#if asks.length}<Cell icon="list" label="Manage requests" value={String(asks.length)} menu={answers} />{/if}
{/snippet}

<!-- Keeping track. -->
{#snippet playthroughs()}
  {#if round?.state === 'planned' || round?.state === 'playing'}<Cell icon="clock" label="Log a play session" opens onclick={() => open('session')} />
  {:else if round?.state === 'paused'}<Cell icon="play" label="Resume playthrough" onclick={() => turn('playing')} />{/if}
  <Cell icon="plus" label={round ? 'Start another playthrough' : 'Start a playthrough'} opens onclick={() => open('playthrough')} />
  <Divider />
  {#each rounds as one (one.id)}<Cell label={one.platform} line={`${roundSays[one.state]} · ${one.done}% · ${day(one.since)}`} pressed={one.id === round?.id} keeps onclick={() => set({ round: one.id })} />{/each}
{/snippet}
{#snippet tracking()}
  {#if game}
    <Cell icon="play" label="Playthrough" value={round && roundSays[round.state]} menu={playthroughs} />
    {#if round}
      <Cell icon="clock" label="Update progress" value={`${round.done}%`} opens onclick={() => open('progress')} />
      {#if round.state === 'playing' || round.state === 'paused'}<Cell icon={round.state === 'paused' ? 'play' : 'pause'} label={round.state === 'paused' ? 'Resume playthrough' : 'Pause playthrough'} keeps onclick={() => turn(round.state === 'paused' ? 'playing' : 'paused')} />{/if}
      <Cell icon="list" label={round.state === 'dropped' ? 'Show in Progress' : 'Hide from Progress'} keeps onclick={() => turn(round.state === 'dropped' ? 'playing' : 'dropped')} />
      <Divider />
    {/if}
    <Cell icon="layers" label={now.queued ? 'Remove from queue' : 'Add to queue'} keeps onclick={() => set({ queued: !now.queued })} />
  {:else if reads}
    <Cell icon="clock" label="Update progress" value={now.page ? `Page ${now.page}` : undefined} opens onclick={() => open('page')} />
    {#if now.reading === 'reading' || now.reading === 'paused'}<Cell icon={now.reading === 'paused' ? 'play' : 'pause'} label={now.reading === 'paused' ? 'Resume tracking' : 'Pause tracking'} keeps onclick={() => set({ reading: now.reading === 'paused' ? 'reading' : 'paused' })} />{/if}
    {#if now.reading}<Cell icon="list" label={now.reading === 'dropped' ? 'Show in Progress' : 'Hide from Progress'} keeps onclick={() => set({ reading: now.reading === 'dropped' ? 'reading' : 'dropped' })} />{/if}
  {:else if music}<Cell icon="layers" label={now.queued ? 'Remove from queue' : 'Add to queue'} keeps onclick={() => set({ queued: !now.queued })} />
  {:else}
    {#if whole && (resumes || now.paused || now.hidden || (now.saved && !now.watched))}<Cell icon={now.paused ? 'play' : 'pause'} label={now.paused ? 'Resume tracking' : 'Pause tracking'} keeps onclick={() => set({ paused: !now.paused })} />{/if}
    <Cell icon="list" label={goes ? 'Hide from Progress' : now.hidden ? 'Show in Progress' : 'Add to Next'} keeps onclick={() => set(goes ? { hidden: true, queued: false } : { hidden: false, queued: !resumes })} />
  {/if}
{/snippet}
{#snippet history()}
  {#if music || reads}<Cell icon="clock" label="View history" opens onclick={() => open('past')} />
  {:else}<Cell icon="clock" label="View history" value={day(now.last)} disabled={!onopen} onclick={() => onopen?.()} />{/if}
  {#if game}
    <Cell icon="history" label="View play sessions" opens disabled={!round} onclick={() => open('past')} />
    <Divider />
    {#if round?.state === 'done' && !replaying}<Cell icon="replay" label="Start replay" onclick={() => mine.begun(id, now, { again: true })} />{/if}
  {:else if kind === 'track'}<Cell icon="rewind" label="Forget your place" opens onclick={() => open('reset')} />
  {:else if reads}
    <Divider />
    <Cell icon="eyeOff" label="Mark as unread" opens disabled={!now.reading && !now.watched} onclick={() => open('unwatch')} />
    <Cell icon="rewind" label="Forget your place" danger opens disabled={!now.page} onclick={() => open('reset')} />
  {:else if screened}
    <Divider />
    <Cell icon="eyeOff" label={`Mark as not ${say.done}`} opens disabled={!now.watched && !resumes} onclick={() => open('unwatch')} />
    <Cell icon="rewind" label="Forget your place" danger opens disabled={!resumes} onclick={() => open('reset')} />
    <Divider />
    <Cell icon="trash" label="Remove from history" danger opens disabled={!now.watched && !now.last} onclick={() => open('past')} />
  {/if}
{/snippet}
{#snippet lists()}
  <Cell icon="plus" label="New list" opens onclick={() => open('list')} />
  <Divider />
  {#each mine.lists as { name, ids } (name)}<Cell label={name} pressed={ids.includes(id)} keeps onclick={() => mine.list(name, id)} />{/each}
{/snippet}
{#snippet editions()}{#each EDITIONS as one (one)}<Cell label={one} pressed={(now.edition ?? EDITIONS[0]) === one} onclick={() => set({ edition: one })} />{/each}{/snippet}
{#snippet platforms()}{#each PLATFORMS as one (one)}<Cell label={one} pressed={(now.platform ?? PLATFORMS[0]) === one} onclick={() => set({ platform: one })} />{/each}{/snippet}
{#snippet manage()}
  {#if onpick}<Cell icon="checklist" label="Select multiple" onclick={onpick} />{/if}
  {#if game}
    <Cell icon="layers" label="Version" value={now.edition ?? EDITIONS[0]} menu={editions} />
    <Cell icon="gamepad" label="Platform" value={now.platform ?? PLATFORMS[0]} menu={platforms} />
  {/if}
  <Cell icon="eye" label="Tracking" menu={tracking} />
  <Cell icon="history" label="History" menu={history} />
  <Divider />
  <Cell icon="list" label="Lists" menu={lists} />
  {#if opens.mix?.can(id)}<Cell icon="antenna" label={opens.mix.has(id) ? 'Take out of your mix' : 'Add to your mix'} keeps onclick={() => opens.mix!.flip(id)} />{/if}
{/snippet}

<!-- Passing it on. -->
{#snippet links()}
  <Cell icon="globe" label="For a browser" opens onclick={() => open('link')} />
  <Cell icon="broadcast" label="For VRChat" opens onclick={() => open('vrchat')} />
{/snippet}
{#snippet share()}
  {#if here && can.links && linked(kind)}
    {#if screened}<Cell icon="link" label="Create a link" line="No sign-in, and it expires" menu={links} />
    {:else}<Cell icon="link" label="Create a link" line="No sign-in, and it expires" opens onclick={() => open('link')} />{/if}
    <Divider />
  {/if}
  {#if can.social}<Cell icon="user" label="Recommend to a friend" opens onclick={() => open('recommend')} />{/if}
  {#if can.plan}<Cell icon="calendar" label={say.plan} value={day(now.planned)} opens onclick={() => open('plan')} />{/if}
{/snippet}
{#snippet admin()}
  {#if onfeature && screened && kind !== 'collection'}<Cell icon="star" label="Feature on For You" pressed={featured} onclick={onfeature} />{/if}
  {#if screened || game}<Cell icon="refresh" label="Refresh metadata" value={refreshed ? 'Just now' : undefined} busy={refreshing} keeps onclick={refresh} />{/if}
  {#if kind !== 'volume'}<Cell icon="settings" label="Edit metadata" opens onclick={() => open('metadata')} />{/if}
  {#if tasted(kind)}<Cell icon="sparkle" label="Calculate taste score" opens onclick={() => open('taste')} />{/if}
{/snippet}

<!-- Behind the badges. -->
{#snippet stars()}<Cell only label="Your rating"><Rating value={now.rating ?? 0} onchange={(rating) => set({ rating })} /></Cell>{/snippet}
{#snippet keeps()}<Cell icon="bookmark" label="Keep for later" pressed={!!now.saved} onclick={onsave} />{/snippet}
{#snippet taste()}<Cell icon="sparkle" label="Matches your taste" value={`${now.match}%`} opens onclick={() => open('match')} />{@render stars()}{/snippet}
{#snippet seenBy()}
  {#each now.friends ?? [] as { name, art } (name)}<Cell {art} label={name} />{/each}
  {#if can.social}<Cell icon="user" label="Recommend to a friend" opens onclick={() => open('recommend')} />{/if}
{/snippet}
{#snippet ahead()}{#if can.plan}<Cell icon="calendar" label={say.plan} value={day(now.planned)} opens onclick={() => open('plan')} />{/if}{@render keeps()}{/snippet}
{#snippet behindYou()}
  <Cell icon="clock" label="View history" value={day(now.last)} disabled={!onopen} onclick={() => onopen?.()} />
  <Cell icon="replay" label={now.again ? say.again : say.start} menu={agains} />
  <Cell icon="eyeOff" label={`Mark as not ${say.done}`} opens onclick={() => open('unwatch')} />
{/snippet}
{#snippet kept()}{@render keeps()}<Cell icon="list" label="Lists" menu={lists} />{/snippet}

{#snippet volume()}
  {@render starts()}
  {#if onpick}{#snippet several()}<Cell icon="checklist" label="Select multiple" onclick={onpick} />{/snippet}<Cell icon="sliders" label="Manage" menu={several} />{/if}
  {#if can.social}<Cell icon="history" label="View history" disabled={!onopen} onclick={() => onopen?.()} />{/if}
  <Divider />
  {#if can.admin}<Cell icon="shield" label="Admin" menu={admin} />{/if}
{/snippet}
{#snippet actions()}
  {@render starts()}
  {#if now.unknown}<Cell icon="refresh" label="Look it up" line="Coast does not know this one yet" busy={looking} keeps onclick={look} />
  {:else}
    {#if can.checkIn}{@render checkins()}{/if}
    <Divider />
    {@render stars()}
    <Divider />
    <Cell icon="check" label={say.mark} menu={logs} />
    {#if game ? replaying || now.watched || rounds.some(({ state }) => state === 'done') : (reads ? now.again || now.reading === 'done' || now.watched : screened && (now.watched || now.again))}
      {@const going = game ? replaying : !!now.again}
      <Cell icon="replay" label={going ? say.again : say.start} value={going && now.again ? `Since ${day(now.again)}` : undefined} menu={agains} />
    {/if}
    {#if can.social}<Cell icon="smile" label="Reaction" value={now.reaction} menu={reactions} />{/if}
    {#if screened && kind !== 'collection'}
      {#if can.request || (can.answer && asks.length)}<Cell icon="download" label={whole ? 'Request' : 'Request season'} value={now.request === 'asked' ? 'Requested' : now.request === 'coming' ? 'On its way' : undefined} menu={requests} />
      {:else if asked}<Cell icon="download" label="Request" menu={answers} />
      {:else}<Cell icon="download" label="Request" hint="Requests are off for you" disabled onclick={() => {}} />{/if}
    {/if}
    <Cell icon="sliders" label="Manage" menu={manage} />
    <Divider />
    <Cell only label="Keep">
      <Button bare material="none" icon="bookmark" label="Keep for later" pressed={!!now.saved} whenOn={{ label: 'Kept for later' }} onclick={onsave} />
      <Button bare material="none" icon="collection" label="Add to collection" pressed={!!now.collected} whenOn={{ icon: 'check', label: 'In your collection' }} onclick={() => set({ collected: !now.collected })} />
      <Button bare material="none" icon="heart" label="Like" pressed={!!now.liked} whenOn={{ label: 'Liked' }} onclick={() => set({ liked: !now.liked })} />
      <Button bare material="none" icon="image" label="Set as profile background" pressed={mine.behind === id} whenOn={{ icon: 'check', label: 'Your profile background' }} onclick={() => (mine.behind = mine.behind === id ? undefined : id)} />
    </Cell>
    <Divider />
    {#if (here && can.links && linked(kind)) || can.social || can.plan}<Cell icon="share" label="Share" menu={share} />{/if}
    {#if can.admin}<Cell icon="shield" label="Admin" menu={admin} />{/if}
  {/if}
{/snippet}
{#snippet all()}{#if kind === 'volume'}{@render volume()}{:else}{@render actions()}{/if}{/snippet}
<!-- In a list someone ordered, its place there comes first and the title's own actions one step in. -->
{#snippet menu()}
  {#if entry}
    <Cell icon="left" label="Move earlier" keeps disabled={entry.first} onclick={() => entry.onmove(-1)} />
    <Cell icon="right" label="Move later" keeps disabled={entry.last} onclick={() => entry.onmove(1)} />
    <Divider />
    <Cell icon="close" label="Remove entry" danger opens onclick={() => open('entry')} />
    <Divider />
    <Cell icon="more" label="Title actions" menu={all} />
  {:else}{@render all()}{/if}
{/snippet}

{@render children(can.use ? menu : undefined, can.use && kind !== 'volume' ? { rating: stars, match: taste, friends: seenBy, left: plays, behind: plays, request: now.request === 'ready' ? plays : can.request || asks.length ? requests : undefined, comes: ahead, watched: behindYou, saved: kept } : {}, can.use && can.request && can.left !== 0 && kind === 'film' && !asked ? () => { sharp = false; open('request'); } : undefined)}
{#if ask}<TitleAsk {ask} {about} name={title.name} {id} {kind} {now} {can} {here} {sharp} {tongue} out={title.out} seasons={picked[sharp ? 'sharp' : 'plain']} onremove={entry?.onremove} onclose={() => { ask = about = undefined; picked = { plain: [], sharp: [] }; }} />{/if}
