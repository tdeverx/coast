<!--
  Everything you can do with a game, a book, a comic or music, as the menu of its card: the same menu as a film has,
  with what these kinds have of their own. It stands round the card and not in the menu, because a menu goes away and what it asks has to stay.
-->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { Button, Cell, Divider, Rating, written } from 'coastal';
  import InMenu from '../../taste/InMenu.svelte';
  import Reactions from './Reactions.svelte';
  import { asker } from '../../ask.svelte';
  import { entryOf, making } from '../../lists/making.svelte';
  import { told } from '../../notes/told';
  import { telling } from '../../reports/telling';
  import { plays } from '../../plays.svelte';
  import type { BadgeId } from '../badges';
  import { canOf } from './can';
  import { Catalogue, type Done } from './catalogue.svelte';
  import type { Thing } from './catalogue-offers';
  import { readingSays, roundSays } from './catalogue-shape';
  import CatalogueAsk, { type Wonder } from './CatalogueAsk.svelte';
  import Opens from './Opens.svelte';
  import SeenBy from './SeenBy.svelte';
  import { wordsOf } from './said';
  let { thing, match, entry, onpick, children }: {
    thing: Thing;
    /** How well it fits someone's taste, once that is known. */
    match?: number;
    /** It stands in a list someone ordered themselves, so it can be moved and taken out there. */
    entry?: { first?: boolean; last?: boolean; onmove: (by: -1 | 1) => void; onremove: () => void };
    /** Starts picking several, with this one. Only where the cards round it can be picked too. */
    onpick?: () => void;
    /** Gets the whole menu and, for each badge, the part of it that the badge is about, and last what it knows, for a page with buttons of its own. Without anything to do there is no menu. */
    children: Snippet<[menu: Snippet | undefined, behind: Partial<Record<BadgeId, Snippet>>, request: (() => void) | undefined, screen: undefined, it: Catalogue, /** Asks who to send it to. */ send: (() => void) | undefined]>;
  } = $props();
  // One for a title, however often the row it stands in is read again: what its menu knows and shows stays.
  let last: { key: string; it: Catalogue } | undefined;
  const it = $derived.by(() => {
    const key = `${thing.id} ${thing.workId}`;
    if (last?.key !== key) last = { key, it: untrack(() => new Catalogue(thing, { viewer: () => page.data, onplay: (what, how) => (how.read ? plays.read(what) : plays.music(what, how.shuffle)) })) };
    return last.it;
  });
  const kind = $derived(thing.kind), name = $derived(thing.name), say = $derived(wordsOf(kind));
  const game = $derived(kind === 'game'), reads = $derived(kind === 'book' || kind === 'comic');
  const now = $derived(it.now), can = $derived(it.can), round = $derived(now.rounds.find(({ id }) => id === now.round));

  const about = $derived(thing.workId ? { id: thing.workId, name: thing.name, kind: thing.kind } : undefined), suggest = $derived(canOf(page.data).suggest);
  /** Not a whole artist or a series of comics, which have nothing of their own to be wrong. */
  const reports = $derived(!!thing.workId && kind !== 'artist' && kind !== 'volume' && canOf(page.data).report);
  let ask = $state.raw<Wonder>();
  const open = (what: Wonder) => { ask = what; };
  const day = (date?: Date) => date && written(date, { day: 'numeric', month: 'short' });
  /** Says what Coast answered. Nothing is said where Coast says nothing. */
  const run = async (task: Promise<Done>) => { const done = await task; if (done.ok) { if (done.said) told.say({ icon: 'check', title: done.said, line: name }); } else if (done.why) told.failed(name, new Error(done.why)); return done.ok; };
  const sure = (title: string, message: string, yes: string, task: () => unknown, danger = false) => { asker.now = { title, message, yes, danger, run: () => void task() }; };
</script>

<!-- Playing, reading and listening. -->
{#snippet starts()}
  {#if kind === 'volume'}{#if can.issues && it.pages.issues}<Cell icon="list" label="View issues" onclick={() => goto(it.pages.issues!)} />{/if}
  {:else if game}<!-- Nothing plays here. A game is checked in to. -->
  {:else if reads}
    {#if can.read}<Cell icon="book" label={now.bookmark || (now.page && now.reading !== 'done') ? 'Read on' : 'Read'} value={now.page ? `Page ${now.page}` : undefined} onclick={() => it.read()} />
    {:else}<Cell icon="clock" label={thing.available ? 'Reading is off for you' : 'Not in your library yet'} disabled onclick={() => {}} />{/if}
  {:else if can.play}
    <Cell icon="play" label="Play" onclick={() => it.play()} />
    {#if can.shuffle}<Cell icon="shuffle" label="Shuffle" onclick={() => it.play(true)} />{/if}
  {:else}<Cell icon="clock" label={thing.available === false ? 'Not in your library yet' : 'Playing is off for you'} disabled onclick={() => {}} />{/if}
{/snippet}

<!-- Checking in. -->
{#snippet songs()}
  <Opens onopen={() => void it.loadTracks(true)} />
  {#each it.tracks.items as one (one.id)}<Cell label={one.title} disabled={it.busy} onclick={() => run(it.checkIn(one))} />{/each}
  {#if it.tracks.more}<Divider /><Cell icon="right" label="More tracks" keeps onclick={() => void it.loadTracks()} />{/if}
{/snippet}
{#snippet checks()}{#if can.finishCheckIn}<Cell icon="check" label="Finish" onclick={() => run(it.checkOut('finish'))} /><Divider />{/if}<Cell icon="close" label="Cancel check-in" onclick={() => run(it.checkOut('cancel'))} />{/snippet}
{#snippet checkins()}
  {#if can.checkOut}<Cell icon="userCheck" label="Checked in" value={now.checkedIn?.what} menu={checks} />
  {:else if can.checkIn && kind === 'artist'}<Cell icon="userCheck" label="Check in" menu={songs} />
  {:else if can.checkIn}<Cell icon="userCheck" label="Check in" disabled={it.busy} onclick={() => run(it.checkIn())} />{/if}
{/snippet}

<!-- Having it behind you, and doing it again. -->
{#snippet logs()}
  <Cell icon="check" label="Now" opens={kind === 'artist'} disabled={it.busy} onclick={() => (kind === 'artist' ? open('marked') : run(it.mark()))} />
  {#if can.markOnRelease}<Cell icon="clock" label="On release date" value={day(it.release)} disabled={it.busy} onclick={() => run(it.markOnRelease())} />{/if}
  <Cell icon="calendar" label="Choose a date" opens onclick={() => open('marked')} />
{/snippet}
{#snippet reactions()}
  <Reactions value={now.reaction} disabled={it.busy} onpick={sign => run(it.react(sign))} />
{/snippet}
{#snippet agains()}
  {#if can.endAgain}<Cell icon="close" label={say.end} disabled={it.busy} onclick={() => run(it.endAgain())} />
  {:else}
    <Cell icon="replay" label="Now" disabled={it.busy} onclick={() => run(it.again())} />
    <Cell icon="calendar" label="Choose a date" opens onclick={() => open('again')} />
  {/if}
{/snippet}

<!-- Keeping track. -->
{#snippet playthroughs()}
  <Opens onopen={() => { if (!now.rounds.length) void it.loadRounds(); }} />
  {#if can.session}<Cell icon="clock" label="Log a play session" opens onclick={() => open('session')} />
  {:else if can.resume}<Cell icon="play" label="Resume playthrough" disabled={it.busy} onclick={() => run(it.resume())} />{/if}
  {#if can.start}<Cell icon="plus" label={round ? 'Start another playthrough' : 'Start a playthrough'} opens onclick={() => open('playthrough')} />{/if}
  <Divider />
  {#each now.rounds as one (one.id)}<Cell label={one.platform} line={[roundSays[one.state], `${one.done}%`, day(one.since)].filter(Boolean).join(' · ')} pressed={one.id === now.round} keeps disabled={it.busy} onclick={() => void it.pickRound(one.id)} />{/each}
  {#if it.moreRounds}<Cell icon="right" label="Earlier playthroughs" keeps onclick={() => void it.loadRounds()} />{/if}
{/snippet}
{#snippet standing()}
  {#if can.pause || can.resume}<Cell icon={can.resume ? 'play' : 'pause'} label={can.resume ? (game ? 'Resume playthrough' : 'Resume tracking') : game ? 'Pause playthrough' : 'Pause tracking'} keeps disabled={it.busy} onclick={() => run(can.resume ? it.resume() : it.pause())} />{/if}
  {#if can.hide || can.show}<Cell icon="list" label={can.show ? 'Show in Progress' : 'Hide from Progress'} keeps disabled={it.busy} onclick={() => run(can.show ? it.show() : it.hide())} />{/if}
{/snippet}
{#snippet tracking()}
  {#if game}
    {#if can.rounds}<Cell icon="play" label="Playthrough" value={round && roundSays[round.state]} menu={playthroughs} />{/if}
    {#if can.progress}<Cell icon="clock" label="Update progress" value={round && `${round.done}%`} opens onclick={() => open('progress')} />{/if}
    {@render standing()}
    <Divider />
  {:else if reads}
    {#if can.progress}<Cell icon="clock" label="Update progress" value={now.page ? `Page ${now.page}` : now.reading && readingSays[now.reading]} opens onclick={() => open('page')} />{/if}
    {@render standing()}
  {/if}
  {#if can.queue}<Cell icon="layers" label={now.queued ? 'Remove from queue' : 'Add to queue'} keeps disabled={it.busy} onclick={() => run(it.queue())} />{/if}
{/snippet}
{#snippet history()}
  {#if game}
    {#if can.history}<Cell icon="history" label="View history" value={day(now.last)} onclick={() => goto(it.pages.history)} />{/if}
    <Cell icon="history" label="View play sessions" opens disabled={!can.past} onclick={() => open('past')} />
  {:else}
    <Cell icon="history" label="View history" value={day(now.last)} opens disabled={!can.past} onclick={() => open('past')} />
    {#if kind === 'track' && can.forget}<Cell icon="rewind" label="Forget your place" opens onclick={() => sure('Forget your place?', `${name} starts from the beginning again. Your history stays.`, 'Forget', () => run(it.forget()))} />{/if}
    {#if reads}
      <Divider />
      <Cell icon="eyeOff" label="Mark as unread" opens disabled={!can.unread} onclick={() => sure('Mark as unread?', `Your place in every edition of ${name} goes. What you read stays in your history.`, 'Mark as unread', () => run(it.unread()))} />
      <Cell icon="rewind" label="Forget your place" danger opens disabled={!can.forget} onclick={() => sure('Forget your place?', `Every edition of ${name} starts from the first page again. What you read stays.`, 'Forget', () => run(it.forget()), true)} />
    {/if}
  {/if}
{/snippet}
{#snippet lists()}
  <Opens onopen={() => void it.loadLists(true)} />
  <Cell icon="plus" label="New list" opens onclick={() => { if (thing.workId) making.begin([entryOf(thing.workId, { name })]); }} />
  <Divider />
  {#each it.lists.items as list (list.id)}<Cell icon={list.playlist ? 'plus' : undefined} label={list.playlist ? `Add to ${list.name}` : list.name} pressed={list.playlist ? undefined : it.inList(list)} keeps={!list.playlist} disabled={it.busy} onclick={() => run(it.list(list))} />{/each}
  {#if it.lists.more}<Cell icon="right" label="More lists" keeps onclick={() => void it.loadLists()} />{/if}
{/snippet}
{#snippet editions()}{#each it.editions as one (one.id)}<Cell label={one.label} line={one.line} pressed={now.edition === one.id} keeps disabled={it.busy} onclick={() => void it.pickEdition(one.id)} />{/each}{/snippet}
{#snippet platforms()}{#each it.platforms as one (one)}<Cell label={one} pressed={now.platform === one} keeps onclick={() => it.pickPlatform(one)} />{/each}{/snippet}
{#snippet manage()}
  {#if onpick}<Cell icon="checklist" label="Select multiple" onclick={onpick} />{/if}
  {#if game}
    {#if can.edition && it.editions.length > 1}<Cell icon="layers" label="Version" value={it.editions.find(({ id }) => id === now.edition)?.label} menu={editions} />{/if}
    {#if can.platform && it.platforms.length}<Cell icon="gamepad" label="Platform" value={now.platform} menu={platforms} />{/if}
  {/if}
  <Cell icon="eye" label="Tracking" menu={tracking} />
  <Cell icon="history" label="History" menu={history} />
  {#if can.lists}<Divider /><Cell icon="list" label="Lists" menu={lists} />{/if}
{/snippet}

<!-- Passing it on. -->
{#snippet share()}
  {#if can.link}<Cell icon="link" label="Create a link" line="No sign-in, and it expires" opens onclick={() => open('link')} /><Divider />{/if}
  {#if can.recommend}<Cell icon="user" label="Send to a friend" opens onclick={() => open('recommend')} />{/if}
  {#if can.plan}<Cell icon="calendar" label={say.plan} opens onclick={() => open('plan')} />{/if}
{/snippet}
{#snippet admin()}
  {#if it.refreshes}<Cell icon="refresh" label="Refresh metadata" keeps busy={it.working} onclick={() => run(it.refresh())} />{/if}
  {#if can.metadata}<Cell icon="settings" label="Edit metadata" opens onclick={() => open('metadata')} />{/if}
  {#if can.taste}<Cell icon="sparkle" label="Calculate taste score" opens onclick={() => open('taste')} />{/if}
{/snippet}

<!-- Behind the badges. -->
{#snippet stars()}<Cell only label="Your rating"><Rating value={now.rating ?? 0} disabled={it.busy} onchange={(rating) => run(it.rate(rating))} /></Cell>{/snippet}
{#snippet rated()}<Opens onopen={it.open} onclose={it.stop} />{@render stars()}{/snippet}
{#snippet fits()}<Opens onopen={it.open} onclose={it.stop} />{#if about}<InMenu {about} {match} only />{/if}{@render stars()}{/snippet}
{#snippet kept()}<Opens onopen={it.open} onclose={it.stop} /><Cell icon="bookmark" label="Keep for later" pressed={now.saved} disabled={it.busy} onclick={() => run(it.save())} />{#if can.lists}<Cell icon="list" label="Lists" menu={lists} />{/if}{/snippet}
{#snippet far()}<Opens onopen={it.open} onclose={it.stop} />{@render starts()}{@render tracking()}{/snippet}

{#snippet volume()}
  {@render starts()}
  {#if onpick}{#snippet several()}<Cell icon="checklist" label="Select multiple" onclick={onpick} />{/snippet}<Cell icon="sliders" label="Manage" menu={several} />{/if}
  {#if can.history}<Cell icon="history" label="View history" onclick={() => goto(it.pages.history)} />{/if}
  {#if can.taste}<Divider /><Cell icon="shield" label="Admin" menu={admin} />{/if}
{/snippet}
{#snippet actions()}
  {@render starts()}
  {#if can.lookUp}<Cell icon="refresh" label="Look it up" line="Coast does not know this one yet" busy={it.working} keeps onclick={() => run(it.lookUp())} />
  {:else if it.loading && !it.ready}<Cell label="Looking what you can do" busy disabled onclick={() => {}} />
  {:else if it.failed && !it.ready}<Cell icon="info" label="This can’t be reached" line="Try again in a moment" keeps onclick={() => void it.load()} />
  {:else}
    {@render checkins()}
    <Divider />
    {#if can.rate}{@render stars()}<Divider />{/if}
    {#if can.mark}<Cell icon="check" label={say.mark} menu={logs} />{/if}
    {#if can.again || can.endAgain}<Cell icon="replay" label={can.endAgain ? say.again : say.start} value={now.again ? `Since ${day(now.again)}` : undefined} menu={agains} />{/if}
    {#if can.react}<Cell icon="smile" label="Reaction" value={now.reaction} menu={reactions} />{/if}
    <Cell icon="sliders" label="Manage" menu={manage} />
    {#if about && suggest}<InMenu {about} {match} />{/if}
    {#if can.keep}
      <Divider />
      <Cell only label="Keep">
        <Button bare material="none" icon="bookmark" label="Keep for later" pressed={now.saved} whenOn={{ label: 'Kept for later' }} disabled={it.busy} onclick={() => run(it.save())} />
        <Button bare material="none" icon="collection" label="Add to collection" pressed={now.collected} whenOn={{ icon: 'check', label: 'In your collection' }} disabled={it.busy} onclick={() => run(it.collect())} />
        <Button bare material="none" icon="heart" label="Like" pressed={now.liked} whenOn={{ label: 'Liked' }} disabled={it.busy} onclick={() => run(it.like())} />
        {#if can.background}<Button bare material="none" icon="image" label="Set as profile background" pressed={it.behind} whenOn={{ icon: 'check', label: 'Your profile background' }} disabled={it.busy} onclick={() => run(it.background())} />{/if}
      </Cell>
    {/if}
    {#if can.link || can.recommend || can.plan || reports || can.admin}<Divider />{/if}
    {#if can.link || can.recommend || can.plan}<Cell icon="share" label="Share" menu={share} />{/if}
    {#if reports}<Cell icon="flag" label="Report a problem" opens onclick={() => telling.open(thing.workId!)} />{/if}
    {#if can.admin && (it.refreshes || can.metadata || can.taste)}<Cell icon="shield" label="Admin" menu={admin} />{/if}
  {/if}
{/snippet}
{#snippet all()}<Opens onopen={it.open} onclose={it.stop} />{#if kind === 'volume'}{@render volume()}{:else}{@render actions()}{/if}{/snippet}
<!-- In a list someone ordered, its place there comes first and the title's own actions one step in. -->
{#snippet menu()}
  {#if entry}
    <Cell icon="left" label="Move earlier" keeps disabled={entry.first} onclick={() => entry.onmove(-1)} />
    <Cell icon="right" label="Move later" keeps disabled={entry.last} onclick={() => entry.onmove(1)} />
    <Divider />
    <Cell icon="trash" label="Remove entry" danger opens onclick={() => sure('Remove this entry?', `Only this one goes. ${name} elsewhere in the list and your history stay.`, 'Remove entry', entry.onremove, true)} />
    <Divider />
    <Cell icon="more" label="Title actions" menu={all} />
  {:else}{@render all()}{/if}
{/snippet}

{#snippet seenBy()}{#if thing.workId}<SeenBy id={thing.workId} {kind} />{/if}{#if can.recommend}<Divider /><Cell icon="user" label="Send to a friend" opens onclick={() => open('recommend')} />{/if}{/snippet}
{@render children(can.use ? menu : undefined, can.use && kind !== 'volume' && thing.workId ? { rating: rated, match: fits, saved: kept, friends: seenBy, page: far, trophies: far, nearly: far, playing: far, repeat: far, unheard: far } : {}, undefined, undefined, it, can.recommend ? () => open('recommend') : undefined)}
{#if ask}<CatalogueAsk {it} {ask} onclose={() => { ask = undefined; }} />{/if}
