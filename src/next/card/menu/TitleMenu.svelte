<!--
  Everything you can do with a title, as the menu of its card or of any button for it: every action Coast has,
  for every kind of title, and only what this person may do. One menu, so a card, the hero and a page can never differ.
  It stands round that and not in the menu, because a menu goes away and what it asks has to stay.
-->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { page } from '$app/state';
  import { Button, Cell, Divider, Rating, written } from 'coastal';
  import Again from '../../Again.svelte';
  import { requestStatusLabel } from '#lib/library-feed.js';
  import type { MediaView } from '#lib/ui/types.js';
  import InMenu from '../../taste/InMenu.svelte';
  import Reactions from './Reactions.svelte';
  import { asker } from '../../ask.svelte';
  import { Subtitles } from '../asks/subtitles.svelte';
  import Tongues from '../asks/Tongues.svelte';
  import { told } from '../../notes/told';
  import { plays } from '../../plays.svelte';
  import { planning } from '../../planning/opening';
  import { nameOf, shownOf, type Shown } from '../../titles';
  import { entryOf, making } from '../../lists/making.svelte';
  import { telling } from '../../reports/telling';
  import { askFor, asking, isAsked } from '../../requests/asking';
  import { long, type BadgeId, type Facts } from '../badges';
  import type { Can } from './can';
  import ListCells from './ListCells.svelte';
  import Opens from './Opens.svelte';
  import SeenBy from './SeenBy.svelte';
  import { Screen, type Asked } from './screen.svelte';
  import TitleAsk, { type Ask } from './TitleAsk.svelte';
  let { title, now, can, entry, onpick, ahead = false, children }: {
    title: Shown;
    /** What is known about it at this moment. */
    now: Facts;
    /** What this person may do. The menu leaves out the rest, or says why not. */
    can: Can;
    /** Reads what the menu knows before it is opened, for a page that has to say it without, such as whether the title was asked for. */
    ahead?: boolean;
    /** It stands in a list someone ordered themselves, so it can be moved and taken out there. */
    entry?: { first?: boolean; last?: boolean; onmove: (by: -1 | 1) => void; onremove: () => void };
    /** Starts picking several, with this one. Only where the cards round it can be picked too. */
    onpick?: () => void;
    /** Gets the whole menu, for each badge the part of it that the badge is about, and how to ask for it right away, for a whole movie or show. Without `can.use` there is no menu, and without `can.all`, `can.keep` or `can.rate` nothing to keep or rate it with. */
    children: Snippet<[menu: Snippet | undefined, behind: Partial<Record<BadgeId, Snippet>>, request: (() => void) | undefined, it: Screen | undefined, /** Asks who to send it to. */ send: (() => void) | undefined, /** When it was watched, to pick from. */ logs: Snippet | undefined]>;
  } = $props();
  const settings = $derived(page.data.user?.settings);
  /** Films, series and their parts. Other kinds get theirs from the catalogue. */
  // One for a title, however often the row it stands in is read again: what its menu knows and shows stays.
  let last: { id: string; it: Screen } | undefined;
  const it = $derived.by(() => {
    const here = !!title.item && ['film', 'series', 'season', 'episode', 'collection'].includes(title.kind), id = title.id;
    if (!here) return (last = undefined);
    if (last?.id === id) return last.it;
    return (last = { id, it: untrack(() => new Screen(title.item!, {
    say: (words, undo) => told.say(words, undo), failed: (what, cause) => told.failed(what, cause),
    play: (id, how) => plays.media(id, how), start: (source, from) => plays.sequence(source, from),
    settings: () => ({ clearPlaysOnUnwatch: settings?.clearPlaysOnUnwatch, background: settings?.profile?.backgroundMediaId }),
    featured: () => page.data.featuredHeroIds,
  })) }).it;
  });
  $effect(() => { const item = title.item; if (item) untrack(() => it?.renew(item)); });
  $effect(() => { const menu = it; if (ahead && menu) untrack(() => { if (!menu.data && !menu.loading) void menu.load(); }); });

  /** Subtitles of what plays, for the menu and for the search it leads to. */
  const subs = $derived(it && can.subtitles ? new Subtitles({
    id: () => it.spoken?.id, edition: () => (it.edition === undefined ? {} : { edition: it.edition }),
    said: (text, wrong) => (wrong ? told.failed('Those subtitles', new Error(text)) : told.say({ icon: 'subtitles', title: 'Subtitles added', line: it.active.title })),
  }) : undefined);

  const about = $derived({ id: title.id, name: title.name, kind: title.kind, href: title.href });
  let ask = $state.raw<{ what: Ask; tongue?: string }>();
  /** Whether there is more to ask for of one that is here, by its id. */
  let askable = $state.raw<Record<string, boolean>>({});
  const open = (what: Ask, more: Omit<NonNullable<typeof ask>, 'what'> = {}) => { ask = { what, ...more }; };
  const day = (date?: string | Date | null) => (date ? written(new Date(date), { day: 'numeric', month: 'short' }) : undefined);
  /** What everyone would watch: this, or for a show and a collection whatever is next in it. */
  const shared = $derived(it && can.parties ? [it.group || it.active.kind === 'collection' ? it.playable : it.active].filter((one) => !!one && ['movie', 'episode'].includes(one.kind) && one.available) as MediaView[] : []);
  /** How much of it, on the page in the sidebar. A season begins with its own poster picked. */
  const wants = () => askFor(it!.active);
  const sure = (title: string, message: string, yes: string, run: () => unknown, danger = false) => { asker.now = { title, message, yes, danger, run: () => void run() }; };
</script>

{#if it}
  {@const active = it.active}
  {@const name = nameOf(active)}
  {@const mixes = can.play && !!it.mix}
  {@const whole = active.kind === 'movie' || active.kind === 'show'}{@const here = whole && active.available}
  {@const parts = active.kind === 'collection' ? 'Every title in it' : active.kind === 'season' ? 'Every episode of this season' : 'Every regular episode'}
  {@const left = it.playable && it.resumes ? Math.max(1, Math.round((it.playable.duration - it.playable.progress) / 60)) : undefined}

  <!-- Playing. -->
  {#snippet versions()}{#each it.editions as one (one)}<Cell label={one || 'Original'} pressed={(it.edition ?? it.editions[0]) === one} keeps onclick={() => it.choose(one)} />{/each}{/snippet}
  {#snippet tongues()}{#if subs}<Tongues {subs} onsearch={(tongue) => open('subtitles', { tongue })} />{/if}{/snippet}
  {#snippet subtitles()}
    {#if subs}
      <Opens onopen={() => void subs.open()} onclose={subs.close} />
      {#if subs.busy}<Cell label="Looking for subtitles" busy disabled onclick={() => {}} />
      {:else if subs.failed}<Again what="Subtitles" keeps onretry={() => void subs.open()} />
      {:else}
        <Cell label="Off" pressed={subs.selected === -1} keeps disabled={!subs.selectable} onclick={() => subs.select(-1)} />
        {#each subs.tracks as track (track.index)}<Cell label={track.label} pressed={subs.selected === track.index} keeps onclick={() => subs.select(track.index)} />{/each}
      {/if}
      <Divider />
      <Cell icon="search" label="Find more" menu={tongues} />
    {/if}
  {/snippet}
  {#snippet plays()}
    <Opens onopen={it.open} onclose={it.close} />
    <Cell icon="play" label={it.resumes ? 'From where you were' : 'From the beginning'} value={left ? `${long(left)} left` : undefined} disabled={it.loading} onclick={() => it.play()} />
    {#if it.resumes}<Cell icon="skipBack" label="From the beginning" onclick={() => it.play(true)} />{/if}
    {#if it.editions.length > 1 && it.playable}
      <Divider />
      <Cell icon="layers" label="Version" value={(it.edition ?? it.editions[0]) || 'Original'} menu={versions} />
    {/if}
    {#if subs && it.spoken}
      {#if it.editions.length <= 1}<Divider />{/if}
      <Cell icon="subtitles" label="Subtitles" value={subs.selected === undefined ? undefined : subs.selected === -1 ? 'Off' : subs.tracks.find(({ index }) => index === subs.selected)?.label} menu={subtitles} />
    {/if}
  {/snippet}
  {#snippet starts()}
    {@const episode = it.episode}
    {#if it.pending}<Cell icon="clock" label="Stream pending" hint="It is in the library. Coast waits for something it can play." disabled onclick={() => {}} />
    {:else if !can.play}<Cell icon="clock" label="Playing is off for you" disabled onclick={() => {}} />
    {:else if !it.canPlay}<Cell icon="clock" label={it.loading ? 'Looking what there is to play' : 'Not in your library yet'} busy={it.loading} disabled onclick={() => {}} />
    {:else if it.resumes || it.editions.length > 1 || (subs && it.spoken)}<Cell icon="play" label={it.resumes ? 'Resume' : 'Play'} line={episode && `Season ${episode.season}, episode ${episode.number}`} menu={plays} />
    {:else}<Cell icon="play" label="Play" line={episode && `Season ${episode.season}, episode ${episode.number}`} disabled={it.loading} onclick={() => it.play()} />{/if}
  {/snippet}

  <!-- Checking in. -->
  {#snippet episodes()}
    {@const first = it.upNext ?? (it.parts.items[0] && { id: it.parts.items[0].id, label: it.partLabel(it.parts.items[0]) })}
    <Opens onopen={() => void it.lookParts(1)} />
    {#if first}<Cell icon="userCheck" label={`Check in to ${first.label}`} disabled={it.busy} onclick={() => it.checkIn(first.id)} /><Divider />{/if}
    {#each it.parts.items.filter(({ id }) => id !== first?.id) as one (one.id)}<Cell label={it.partLabel(one)} disabled={it.busy || it.partsBusy} onclick={() => it.checkIn(one.id)} />{/each}
    {#if it.partsBusy}<Cell label="Looking for episodes" busy disabled onclick={() => {}} />
    {:else if it.partsFailed}<Again what="Episodes" keeps onretry={() => void it.lookParts(it.part)} />
    {:else if !it.parts.items.length && !first}<Cell label="No episodes are out yet" disabled onclick={() => {}} />{/if}
    {#if it.part > 1 || it.parts.hasMore}
      <Divider />
      {#if it.part > 1}<Cell icon="left" label="Earlier episodes" keeps disabled={it.partsBusy} onclick={() => void it.lookParts(it.part - 1)} />{/if}
      {#if it.parts.hasMore}<Cell icon="right" label="More episodes" keeps disabled={it.partsBusy} onclick={() => void it.lookParts(it.part + 1)} />{/if}
    {/if}
  {/snippet}
  {#snippet checks()}<Cell icon="check" label="Finish" onclick={() => it.checkOut('finish')} /><Divider /><Cell icon="close" label="Cancel check-in" onclick={() => it.checkOut('cancel')} />{/snippet}
  {#snippet checkins()}
    {#if it.checkin?.mode === 'manual'}<Cell icon="userCheck" label="Checked in" menu={checks} />
    {:else if it.checkin}<Cell icon="close" label="Cancel check-in" disabled={it.busy} onclick={() => it.checkOut('cancel')} />
    {:else if it.parted}<Cell icon="userCheck" label="Check in" disabled={it.busy} menu={episodes} />
    {:else}<Cell icon="userCheck" label="Check in" disabled={it.busy} onclick={() => it.checkIn()} />{/if}
  {/snippet}

  <!-- Having it behind you, and doing it again. -->
  {#snippet logs()}
    {@const all = (run: () => unknown, message: string) => sure(`Mark all of ${name} as watched?`, message, 'Mark as watched', run)}
    <Cell icon="check" label="Now" opens={it.group} disabled={it.busy} onclick={() => (it.group ? all(() => it.watched('now'), `${parts} is marked as watched now. What you watched before stays in your history.`) : void it.watched('now'))} />
    {#if it.released}<Cell icon="clock" label={['show', 'season', 'episode'].includes(active.kind) ? 'On air date' : 'On release date'} opens={it.group} disabled={it.busy}
      onclick={() => (it.group ? all(() => it.watched('release'), 'Each is marked as watched on the day it came out. What is not released yet, or has no date, is left as it is. Your history stays.') : void it.watched('release'))} />{/if}
    <Cell icon="calendar" label="Choose a date" opens onclick={() => open('watched')} />
  {/snippet}
  {#snippet agains()}
    {#if it.rewatching}<Cell icon="close" label="End rewatch" disabled={it.busy} onclick={() => it.endRewatch()} />
    {:else}
      <Cell icon="replay" label="Now" disabled={it.busy} onclick={() => it.rewatch()} />
      <Cell icon="calendar" label="Choose a date" opens onclick={() => open('again')} />
    {/if}
  {/snippet}
  {#snippet reactions()}
    <Opens onopen={() => void it.lookReaction()} />
    <Reactions value={it.reaction} disabled={it.reaction === undefined || it.working} onpick={sign => it.react(sign)} />
  {/snippet}

  <!-- Asking for it. -->
  {#snippet answer(one: Asked)}
    {@const scope = `${it.wanted?.title ?? name}, ${it.scopeOf(one)}.`}
    <Cell icon="info" label={requestStatusLabel(one.state)} disabled onclick={() => {}} />
    {#if one.canApprove || one.canDecline || one.canCancel}<Divider />{/if}
    {#if one.canApprove}<Cell icon="check" label="Approve" opens disabled={it.busy} onclick={() => sure('Approve this request?', scope, 'Approve', () => it.answer(one, 'approve'))} />{/if}
    {#if one.canDecline}<Cell icon="close" label="Decline" danger opens disabled={it.busy} onclick={() => sure('Decline this request?', scope, 'Decline', () => it.answer(one, 'decline'), true)} />{/if}
    {#if one.canCancel}<Cell icon="trash" label="Cancel request" danger opens disabled={it.busy} onclick={() => sure('Cancel this request?', `${scope} It is no longer asked for.`, 'Cancel request', () => it.answer(one, 'cancel'), true)} />{/if}
  {/snippet}
  {#snippet answers()}
    {#each it.asks as one (one.id)}
      {#snippet about()}{@render answer(one)}{/snippet}
      <Cell icon="download" label={it.scopeOf(one)} line={requestStatusLabel(one.state)} menu={about} />
    {/each}
  {/snippet}
  {#snippet requests()}
    <Opens onopen={() => { if (!it.data) void it.load(); }} />
    {#if it.loading && !it.data}<Cell label="Looking where it can go" busy disabled onclick={() => {}} />
    {:else if it.unaskable}<Cell icon="info" label={it.unaskable} disabled onclick={() => {}} />
    {:else}<Cell icon="plus" label={it.asks.length ? 'Ask for more' : 'Request'} opens onclick={wants} />{/if}
    {#if it.asks.length}<Divider />{@render answers()}{/if}
  {/snippet}

  <!-- Keeping track. -->
  {#snippet tracking()}
    {#if it.canPause}<Cell icon={it.paused ? 'play' : 'pause'} label={it.paused ? 'Resume tracking' : 'Pause tracking'} keeps disabled={it.busy} onclick={() => it.pause()} />{/if}
    <Cell icon="list" label={it.going || it.paused ? 'Hide from Progress' : it.whole.dropped ? 'Show in Progress' : 'Add to Next'} keeps disabled={it.busy} onclick={() => it.progress()} />
  {/snippet}
  {#snippet history()}
    <Cell icon="history" label="View history" opens onclick={() => open('past')} />
    <Divider />
    <Cell icon="eyeOff" label="Mark as not watched" opens disabled={it.busy || !it.seen} onclick={() => sure('Mark as not watched?',
      settings?.clearPlaysOnUnwatch ? `Your place in ${it.group ? `all of ${name}` : name} goes, and so does when you watched it. Services you linked may take those plays away too.` : `Your place in ${it.group ? `all of ${name}` : name} goes. When you watched it stays in your history.`,
      'Mark as not watched', () => it.unwatched(), !!settings?.clearPlaysOnUnwatch)} />
    <Cell icon="rewind" label="Forget your place" danger opens disabled={it.busy || !it.placed} onclick={() => sure('Forget your place?', `${it.group ? `Everything in ${name}` : name} starts from the beginning again. Your history stays.`, 'Forget', () => it.forget(), true)} />
    <Divider />
    <Cell icon="trash" label="Remove from history" danger opens onclick={() => open('past')} />
  {/snippet}
  {#snippet lists()}
    <ListCells lists={it.lists.items} busy={it.busy} looking={it.listsBusy} failed={it.listsFailed} more={!!it.lists.page && it.lists.page < it.lists.pages} has={({ count }) => count > 0} onopen={() => void it.lookLists()}
      onnew={() => making.begin([entryOf(active.id, shownOf(active))])} onpick={(list) => it.list(list)} onmore={() => it.moreLists()} onretry={() => void it.lookLists(it.lists.page + 1)} />
  {/snippet}
  {#snippet manage()}
    {#if can.all}
      {#if onpick}<Cell icon="checklist" label="Select multiple" onclick={onpick} />{/if}
      <Cell icon="eye" label="Tracking" menu={tracking} />
      <Cell icon="history" label="History" menu={history} />
    {/if}
    {#if can.suggest}<InMenu {about} match={now.match} />{/if}
    {#if (can.all || can.suggest) && (can.all || mixes)}<Divider />{/if}
    {#if can.all}<Cell icon="list" label="Lists" menu={lists} />{/if}
    {#if mixes}<Cell icon="antenna" label="Add to your mix" pressed={it.mix === 'in'} disabled={it.busy} onclick={() => it.mixes()} />{/if}
  {/snippet}

  <!-- Passing it on. -->
  {#snippet links()}
    <Cell icon="globe" label="For a browser" opens onclick={() => open('link')} />
    <Cell icon="broadcast" label="For VRChat" opens onclick={() => open('vrchat')} />
  {/snippet}
  {@const linked = can.links && ['movie', 'episode'].includes(active.kind) && active.available}
  {#snippet plan()}
    {#if shared.length}<Cell icon="party" label="Plan a party" opens onclick={() => planning.open({ titles: shared })} />{/if}
    {#if can.plan}<Cell icon="calendar" label="Plan to watch" opens onclick={() => open('plan')} />{/if}
  {/snippet}
  {#snippet share()}
    {#if linked}<Cell icon="link" label="Create a link" line="No sign-in, and it expires" menu={links} />{#if can.social || can.plan}<Divider />{/if}{/if}
    {#if can.social}<Cell icon="send" label="Send to a friend" opens onclick={() => open('recommend')} />{/if}
    {@render plan()}
  {/snippet}
  {#snippet admin()}
    {#if it.features}<Cell icon="star" label="Feature on For You" pressed={it.featured} disabled={it.busy} onclick={() => it.feature()} />{/if}
    {#if it.refreshes}<Cell icon="refresh" label="Refresh metadata" line={it.refreshes.id === active.id ? undefined : it.refreshes.title} value={it.refreshed ? 'Just now' : undefined} busy={it.working} keeps onclick={() => it.refresh()} />{/if}
    {#if can.titles}<Cell icon="settings" label="Edit metadata" opens onclick={() => open('metadata')} />{/if}
    {#if whole || active.kind === 'collection' || active.kind === 'season'}<Cell icon="sparkle" label="Calculate taste score" opens onclick={() => open('taste')} />{/if}
  {/snippet}

  <!-- Behind the badges. -->
  {#snippet stars()}<Cell only label="Your rating"><Rating value={active.rating ?? 0} disabled={it.working} onchange={(rating) => it.rate(rating || null)} /></Cell>{/snippet}
  {#snippet keeps()}<Cell icon="bookmark" label="Keep for later" pressed={active.watchlist} disabled={it.busy} onclick={() => it.keep('watchlist')} />{/snippet}
  {#snippet rated()}<Opens onopen={it.open} onclose={it.close} />{@render stars()}{/snippet}
  {#snippet taste()}<Opens onopen={it.open} onclose={it.close} /><InMenu {about} match={now.match} only />{#if can.rate}{@render stars()}{/if}{/snippet}
  {#snippet seenBy()}
    {#if can.social}<SeenBy id={title.thing?.workId ?? title.id} kind={title.kind} faces={now.friends} /><Divider /><Cell icon="send" label="Send to a friend" opens onclick={() => open('recommend')} />{/if}
  {/snippet}
  {#snippet ahead()}<Opens onopen={it.open} onclose={it.close} />{@render plan()}{@render keeps()}{/snippet}
  {#snippet behindYou()}
    <Opens onopen={it.open} onclose={it.close} />
    <Cell icon="history" label="View history" opens onclick={() => open('past')} />
    <Cell icon="replay" label={it.rewatching ? 'Rewatch' : 'Start rewatch'} value={it.rewatching ? `Since ${day(it.rewatching)}` : undefined} menu={agains} />
    <Cell icon="eyeOff" label="Mark as not watched" opens disabled={it.busy || !it.seen} onclick={() => sure('Mark as not watched?', `Your place in ${it.group ? `all of ${name}` : name} goes. When you watched it stays in your history.`, 'Mark as not watched', () => it.unwatched())} />
  {/snippet}
  {#snippet kept()}<Opens onopen={it.open} onclose={it.close} />{#if can.keep}{@render keeps()}{/if}{#if can.lists}<Cell icon="list" label="Lists" menu={lists} />{/if}{/snippet}

  <!-- As buttons beside each other. -->
  {#snippet marks()}
    <Button bare material="none" icon="bookmark" label="Keep for later" pressed={active.watchlist} whenOn={{ label: 'Kept for later' }} disabled={it.busy} onclick={() => it.keep('watchlist')} />
    {#if can.all}<Button bare material="none" icon="collection" label="Add to collection" pressed={active.collected} whenOn={{ icon: 'check', label: 'In your collection' }} disabled={it.busy} onclick={() => it.keep('collected')} />{/if}
    <Button bare material="none" icon="pin" label="Pin" pressed={active.favourite} whenOn={{ label: 'Pinned' }} disabled={it.busy} onclick={() => it.keep('favourite')} />
  {/snippet}
  {#snippet asks()}
    {#if here && can.request}<Opens onopen={() => { const { id } = active; if (!(id in askable)) void asking.more(id).catch(() => true).then((more) => { askable = { ...askable, [id]: more }; }); }} />{/if}
    {#if active.kind !== 'collection' && can.request && active.seasonNumber !== 0}
      {#if isAsked(now.request)}<Cell icon="download" label={whole ? 'Request' : 'Request season'} value={now.request === 'asked' ? 'Requested' : 'On its way'} disabled={it.busy} opens onclick={() => asking.see(active)} />
      {:else if here && !askable[active.id] && !it.answers}<Cell icon="download" label="Request more" hint={!(active.id in askable) ? 'Checking what there is to ask for' : 'All of it is in your library'} disabled onclick={() => {}} />
      {:else if it.answers || !it.unaskable}<Cell icon="download" label={whole ? active.available ? 'Request more' : 'Request' : 'Request season'} disabled={it.busy} opens={!it.answers} menu={it.answers ? requests : undefined} onclick={it.answers ? undefined : wants} />
      {:else}<Cell icon="download" label="Request" hint={it.unaskable} disabled onclick={() => {}} />{/if}
    {/if}
  {/snippet}
  {#snippet actions()}
    <Opens onopen={it.open} onclose={it.close} />
    {@render starts()}
    {#if can.checkIn}{@render checkins()}{/if}
    <Divider />
    {#if !can.all}
      {#if can.rate}{@render stars()}<Divider />{/if}
      {@render asks()}
      {#if can.lists}<Cell icon="list" label="Lists" disabled={it.loading} menu={lists} />{/if}
      {#if can.suggest || mixes}<Cell icon="sliders" label="Manage" menu={manage} />{/if}
      {#if can.keep}<Divider /><Cell only label="Keep">{@render marks()}</Cell>{/if}
    {:else}
    {@render stars()}
    <Divider />
    <Cell icon="check" label="Mark as watched" disabled={it.busy} menu={logs} />
    {#if active.watched || it.again || it.rewatching}<Cell icon="replay" label={it.rewatching ? 'Rewatch' : 'Start rewatch'} value={it.rewatching ? `Since ${day(it.rewatching)}` : undefined} disabled={it.busy} menu={agains} />{/if}
    {#if can.social}<Cell icon="smile" label="Reaction" value={it.reaction ?? undefined} menu={reactions} />{/if}
    {@render asks()}
    <Cell icon="sliders" label="Manage" disabled={it.loading} menu={manage} />
    {#if can.report && active.kind !== 'collection'}<Cell icon="flag" label="Report a problem" opens onclick={() => telling.open(active.id)} />{/if}
    <Divider />
    <Cell only label="Keep">
      {@render marks()}
      <Button bare material="none" icon="image" label="Set as profile background" pressed={it.behind} whenOn={{ icon: 'check', label: 'Your profile background' }} disabled={it.busy} onclick={() => it.background()} />
    </Cell>
    {#if linked || can.social || can.plan || can.admin}<Divider />{/if}
    {#if linked || can.social || can.plan}<Cell icon="share" label="Share" menu={share} />{/if}
    {#if can.admin}<Cell icon="shield" label="Admin" menu={admin} />{/if}
    {/if}
  {/snippet}
  <!-- In a list someone ordered, its place there comes first and the title's own actions one step in. -->
  {#snippet menu()}
    {#if entry}
      <Cell icon="left" label="Move earlier" keeps disabled={entry.first} onclick={() => entry.onmove(-1)} />
      <Cell icon="right" label="Move later" keeps disabled={entry.last} onclick={() => entry.onmove(1)} />
      <Divider />
      <Cell icon="trash" label="Remove entry" danger opens onclick={() => sure('Remove this entry?', `Only this one goes. ${name} elsewhere in the list and your history stay.`, 'Remove entry', entry.onremove, true)} />
      <Divider />
      <Cell icon="more" label="Title actions" menu={actions} />
    {:else}{@render actions()}{/if}
  {/snippet}

  {@render children(can.use ? menu : undefined,
    can.use ? { ...(can.rate ? { rating: rated } : {}), ...(can.keep || can.lists ? { saved: kept } : {}), ...(can.suggest || can.all ? { match: taste } : {}), ...(can.all ? { friends: seenBy, planned: ahead, ahead: seenBy, wanted: seenBy, popular: seenBy, soon: ahead, back: ahead, comes: ahead, watched: behindYou } : {}), left: plays, behind: plays, seen: plays, new: plays, ends: plays, stopped: plays, playing: plays, finale: plays, subtitles: plays, notes: plays, gaps: can.request ? requests : undefined, request: now.request === 'ready' ? plays : can.request ? requests : undefined } : {},
    can.use && can.request && ['film', 'series'].includes(title.kind) && !now.request ? wants : undefined, can.all || can.keep || can.rate ? it : undefined, can.use && can.social ? () => open('recommend') : undefined, can.all ? logs : undefined)}
  {#if ask}<TitleAsk {it} {ask} {subs} onclose={() => (ask = undefined)} />{/if}
{:else}{@render children(undefined, {}, undefined, undefined, undefined, undefined)}{/if}
