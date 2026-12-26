<!--
  Everything you can do with a title, as the menu of its card or of any button for it: every action Coast has,
  for every kind of title, and only what this person may do. One menu, so a card, the hero and a page can never differ.
  It stands round that and not in the menu, because a menu goes away and what it asks has to stay.
-->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { page } from '$app/state';
  import { Button, Cell, Divider, Rating } from 'coastal';
  import { requestStatusLabel } from '#lib/library-feed.js';
  import { requestQualityStatus, requestSeasonChoices, requestSeasonStatus } from '#lib/media/requests.js';
  import { emojis, reactionLabels } from '#lib/social/model.js';
  import { asker } from '../../ask.svelte';
  import { Subtitles } from '../asks/subtitles.svelte';
  import { subtitleLine } from '../asks/words';
  import { told } from '../../notes/told';
  import { plays } from '../../plays.svelte';
  import { nameOf, type Shown } from '../../titles';
  import { long, type BadgeId, type Facts } from '../badges';
  import type { Can } from './can';
  import Opens from './Opens.svelte';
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
    /** Gets the whole menu, for each badge the part of it that the badge is about, and how to ask for it right away where that is one question. Without `can.use` there is no menu. */
    children: Snippet<[menu: Snippet | undefined, behind: Partial<Record<BadgeId, Snippet>>, request: (() => void) | undefined, it: Screen | undefined]>;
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

  let ask = $state.raw<{ what: Ask; sharp?: boolean; seasons?: number[]; tongue?: string }>();
  let picked = $state<{ standard: number[]; fourK: number[] }>({ standard: [], fourK: [] });
  // A button can go on to another title, and what was picked for the last one stays behind.
  $effect(() => { void title.id; picked = { standard: [], fourK: [] }; });
  const open = (what: Ask, more: Omit<NonNullable<typeof ask>, 'what'> = {}) => { ask = { what, ...more }; };
  const day = (date?: string | Date | null) => (date ? new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : undefined);
  const flip = (season: number, which: 'standard' | 'fourK') => { const all = picked[which]; picked = { ...picked, [which]: all.includes(season) ? all.filter((one) => one !== season) : [...all, season] }; };
  const sure = (title: string, message: string, yes: string, run: () => unknown, danger = false) => { asker.now = { title, message, yes, danger, run: () => void run() }; };
</script>

{#if it}
  {@const active = it.active}
  {@const name = nameOf(active)}
  {@const whole = active.kind === 'movie' || active.kind === 'show'}
  {@const parts = active.kind === 'collection' ? 'Every title in it' : active.kind === 'season' ? 'Every episode of this season' : 'Every regular episode'}
  {@const left = it.playable && it.resumes ? Math.max(1, Math.round((it.playable.duration - it.playable.progress) / 60)) : undefined}

  <!-- Playing. -->
  {#snippet versions()}{#each it.editions as one (one)}<Cell label={one || 'Original'} pressed={(it.edition ?? it.editions[0]) === one} keeps onclick={() => it.choose(one)} />{/each}{/snippet}
  {#snippet tongues()}
    {#if subs}
      {#if subs.busy}<Cell label="Looking which languages there are" busy disabled onclick={() => {}} />
      {:else if subs.failed}<Cell icon="info" label="Subtitles can’t be searched" disabled onclick={() => {}} />
      {:else if subs.searchable}
        {#each subs.languages as language (language.code)}
          {#snippet results()}
            <Opens onopen={() => void subs.look(language.code)} onclose={() => subs.leave(language.code)} />
            {#if subs.language !== language.code || subs.searching}<Cell label="Looking for subtitles" busy disabled onclick={() => {}} />
            {:else if subs.searchFailed}<Cell icon="info" label="Subtitles can’t be searched" disabled onclick={() => {}} />
            {:else}{#each (subs.results ?? []).slice(0, 5) as one (one.id)}<Cell label={one.name} line={subtitleLine(one) || undefined} pressed={subs.has(one)} keeps busy={subs.downloading === one.id} disabled={!!subs.downloading} onclick={() => subs.download(one)} />{:else}<Cell label="No subtitles found" disabled onclick={() => {}} />{/each}{/if}
            <Divider />
            <Cell icon="search" label="Advanced search" opens onclick={() => open('subtitles', { tongue: language.code })} />
          {/snippet}
          <Cell label={language.label} value={language.code === subs.preferred ? 'Yours' : undefined} menu={results} />
          {#if language.code === subs.preferred}<Divider />{/if}
        {/each}
      {:else if subs.unavailable}<Cell icon="info" label={subs.unavailable} disabled onclick={() => {}} />{/if}
    {/if}
  {/snippet}
  {#snippet subtitles()}
    {#if subs}
      <Opens onopen={() => void subs.open()} onclose={subs.close} />
      {#if subs.busy}<Cell label="Looking for subtitles" busy disabled onclick={() => {}} />
      {:else if subs.failed}<Cell icon="info" label="Subtitles can’t be reached" disabled onclick={() => {}} />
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
      <Cell icon="film" label="Version" value={(it.edition ?? it.editions[0]) || 'Original'} menu={versions} />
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
    {:else if it.partsFailed}<Cell label="Episodes can’t be reached" disabled onclick={() => {}} />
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
      onclick={() => (it.group ? all(() => it.watched('release'), 'Each is marked as watched on the day it came out. What is not out yet, or has no date, is left as it is. Your history stays.') : void it.watched('release'))} />{/if}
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
    <Cell only label="Reaction">
      {#each emojis as sign (sign)}<Button bare material="none" {sign} label={reactionLabels[sign]} pressed={it.reaction === sign} passed={!!it.reaction} disabled={it.reaction === undefined || it.working} onclick={() => it.react(sign)} />{/each}
    </Cell>
  {/snippet}

  <!-- Asking for it. -->
  {#snippet seasons(which: 'standard' | 'fourK')}
    {@const choices = requestSeasonChoices(it.options ?? [], which, active.kind === 'season' ? active.seasonNumber : undefined)}
    {@const all = picked[which].filter((season) => choices.some((one) => one.number === season && one.selectable))}
    {#each choices as one (one.number)}<Cell label={`Season ${one.number}`} value={one.selectable ? undefined : requestSeasonStatus(one) ?? 'Unavailable'} disabled={!one.selectable} pressed={all.includes(one.number)} keeps onclick={() => flip(one.number, which)} />{/each}
    {#if choices.length}
      <Divider />
      <Cell icon="download" label={all.length > 1 ? `Request ${all.length} seasons` : 'Request season'} opens disabled={!all.length} onclick={() => open('request', { sharp: which === 'fourK', seasons: all })} />
    {/if}
  {/snippet}
  {#snippet sharpSeasons()}{@render seasons('fourK')}{/snippet}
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
    {@const series = it.wanted?.kind === 'show'}
    {@const standard = !!it.options?.some((one) => one.variants.standard)}
    {@const fourK = !!it.options?.some((one) => one.variants.fourK)}
    {@const plain = !!it.options?.some((one) => one.variants.standard?.requestable)}
    {@const sharp = !!it.options?.some((one) => one.variants.fourK?.requestable)}
    <Opens onopen={() => void it.lookRequest()} />
    {#if it.optionsBusy || (it.loading && !it.data)}<Cell label="Looking where it can go" busy disabled onclick={() => {}} />
    {:else if it.unaskable && !it.asks.length}<Cell icon="info" label={it.unaskable} disabled onclick={() => {}} />
    {:else if it.optionsFailed}<Cell icon="info" label="Requests can’t be reached" disabled onclick={() => {}} />{/if}
    {#if standard}
      {#if series}{@render seasons('standard')}
      {:else}<Cell icon="film" label="Standard" value={plain ? undefined : requestQualityStatus(it.options ?? [], 'standard')} opens={plain} disabled={!plain} onclick={() => open('request', { sharp: false })} />{/if}
    {/if}
    {#if fourK}
      {#if standard}<Divider />{/if}
      {#if series}<Cell icon="hd" label="Request 4K" menu={sharpSeasons} />
      {:else}<Cell icon="hd" label="4K" value={sharp ? undefined : requestQualityStatus(it.options ?? [], 'fourK')} opens={sharp} disabled={!sharp} onclick={() => open('request', { sharp: true })} />{/if}
    {/if}
    {#if it.asks.length}
      {#if standard || fourK}<Divider />{/if}
      <Cell icon="list" label="Manage requests" value={String(it.asks.length)} menu={answers} />
    {:else if !standard && !fourK && it.options && !it.optionsBusy}<Cell icon="info" label="Nothing to request" disabled onclick={() => {}} />{/if}
  {/snippet}

  <!-- Keeping track. -->
  {#snippet tracking()}
    {#if it.canPause}<Cell icon={it.paused ? 'play' : 'pause'} label={it.paused ? 'Resume tracking' : 'Pause tracking'} keeps disabled={it.busy} onclick={() => it.pause()} />{/if}
    <Cell icon="list" label={it.going || it.paused ? 'Hide from Progress' : it.whole.dropped ? 'Show in Progress' : 'Add to Next'} keeps disabled={it.busy} onclick={() => it.progress()} />
  {/snippet}
  {#snippet history()}
    <Cell icon="clock" label="View history" opens onclick={() => open('past')} />
    <Divider />
    <Cell icon="eyeOff" label="Mark as not watched" opens disabled={it.busy || !it.seen} onclick={() => sure('Mark as not watched?',
      settings?.clearPlaysOnUnwatch ? `Your place in ${it.group ? `all of ${name}` : name} goes, and so does when you watched it. Services you linked may take those plays away too.` : `Your place in ${it.group ? `all of ${name}` : name} goes. When you watched it stays in your history.`,
      'Mark as not watched', () => it.unwatched(), !!settings?.clearPlaysOnUnwatch)} />
    <Cell icon="rewind" label="Forget your place" danger opens disabled={it.busy || !it.placed} onclick={() => sure('Forget your place?', `${it.group ? `Everything in ${name}` : name} starts from the beginning again. Your history stays.`, 'Forget', () => it.forget(), true)} />
    <Divider />
    <Cell icon="trash" label="Remove from history" danger opens onclick={() => open('past')} />
  {/snippet}
  {#snippet lists()}
    <Opens onopen={() => void it.lookLists()} />
    <Cell icon="plus" label="New list" opens onclick={() => open('list')} />
    <Divider />
    {#each it.lists.items as list (list.id)}<Cell icon={list.playlist ? 'plus' : undefined} label={list.playlist ? `Add to ${list.name}` : list.name} pressed={list.playlist ? undefined : list.count > 0} keeps={!list.playlist} disabled={it.busy || it.listsBusy} onclick={() => it.list(list)} />{/each}
    {#if it.listsBusy}<Cell label="Looking for your lists" busy disabled onclick={() => {}} />
    {:else if it.listsFailed}<Cell icon="info" label="Lists can’t be reached" disabled onclick={() => {}} />
    {:else if !it.lists.items.length && it.lists.page}<Cell label="No lists yet" disabled onclick={() => {}} />
    {:else if it.lists.page && it.lists.page < it.lists.pages}<Divider /><Cell icon="down" label="More lists" keeps onclick={() => it.moreLists()} />{/if}
  {/snippet}
  {#snippet manage()}
    {#if onpick}<Cell icon="checklist" label="Select multiple" onclick={onpick} />{/if}
    <Cell icon="eye" label="Tracking" menu={tracking} />
    <Cell icon="history" label="History" menu={history} />
    <Divider />
    <Cell icon="list" label="Lists" menu={lists} />
  {/snippet}

  <!-- Passing it on. -->
  {#snippet links()}
    <Cell icon="globe" label="For a browser" opens onclick={() => open('link')} />
    <Cell icon="broadcast" label="For VRChat" opens onclick={() => open('vrchat')} />
  {/snippet}
  {@const linked = can.links && ['movie', 'episode'].includes(active.kind) && active.available}
  {#snippet share()}
    {#if linked}<Cell icon="link" label="Create a link" line="No sign-in, and it expires" menu={links} />{#if can.social || can.plan}<Divider />{/if}{/if}
    {#if can.social}<Cell icon="user" label="Recommend to a friend" opens onclick={() => open('recommend')} />{/if}
    {#if can.plan}<Cell icon="calendar" label="Plan to watch" opens onclick={() => open('plan')} />{/if}
  {/snippet}
  {#snippet admin()}
    {#if it.features}<Cell icon="star" label="Feature on For You" pressed={it.featured} disabled={it.busy} onclick={() => it.feature()} />{/if}
    {#if it.refreshes}<Cell icon="refresh" label="Refresh metadata" line={it.refreshes.id === active.id ? undefined : it.refreshes.title} value={it.refreshed ? 'Just now' : undefined} busy={it.working} keeps onclick={() => it.refresh()} />{/if}
    <Cell icon="settings" label="Edit metadata" opens onclick={() => open('metadata')} />
    {#if whole || active.kind === 'collection' || active.kind === 'season'}<Cell icon="sparkle" label="Calculate taste score" opens onclick={() => open('taste')} />{/if}
  {/snippet}

  <!-- Behind the badges. -->
  {#snippet stars()}<Cell only label="Your rating"><Rating value={active.rating ?? 0} disabled={it.working} onchange={(rating) => it.rate(rating || null)} /></Cell>{/snippet}
  {#snippet keeps()}<Cell icon="bookmark" label="Keep for later" pressed={active.watchlist} disabled={it.busy} onclick={() => it.keep('watchlist')} />{/snippet}
  {#snippet rated()}<Opens onopen={it.open} onclose={it.close} />{@render stars()}{/snippet}
  {#snippet taste()}<Opens onopen={it.open} onclose={it.close} /><Cell icon="sparkle" label="Matches your taste" value={`${now.match}%`} opens onclick={() => open('match')} />{@render stars()}{/snippet}
  {#snippet seenBy()}
    {#each now.friends ?? [] as { name: friend, art } (friend)}<Cell {art} label={friend} />{/each}
    {#if can.social}<Cell icon="user" label="Recommend to a friend" opens onclick={() => open('recommend')} />{/if}
  {/snippet}
  {#snippet ahead()}<Opens onopen={it.open} onclose={it.close} />{#if can.plan}<Cell icon="calendar" label="Plan to watch" opens onclick={() => open('plan')} />{/if}{@render keeps()}{/snippet}
  {#snippet behindYou()}
    <Opens onopen={it.open} onclose={it.close} />
    <Cell icon="clock" label="View history" opens onclick={() => open('past')} />
    <Cell icon="replay" label={it.rewatching ? 'Rewatch' : 'Start rewatch'} value={it.rewatching ? `Since ${day(it.rewatching)}` : undefined} menu={agains} />
    <Cell icon="eyeOff" label="Mark as not watched" opens disabled={it.busy || !it.seen} onclick={() => sure('Mark as not watched?', `Your place in ${it.group ? `all of ${name}` : name} goes. When you watched it stays in your history.`, 'Mark as not watched', () => it.unwatched())} />
  {/snippet}
  {#snippet kept()}<Opens onopen={it.open} onclose={it.close} />{@render keeps()}<Cell icon="list" label="Lists" menu={lists} />{/snippet}

  {#snippet actions()}
    <Opens onopen={it.open} onclose={it.close} />
    {@render starts()}
    {#if can.checkIn}{@render checkins()}{/if}
    <Divider />
    {@render stars()}
    <Divider />
    <Cell icon="check" label="Mark as watched" disabled={it.busy} menu={logs} />
    {#if active.watched || it.again || it.rewatching}<Cell icon="replay" label={it.rewatching ? 'Rewatch' : 'Start rewatch'} value={it.rewatching ? `Since ${day(it.rewatching)}` : undefined} disabled={it.busy} menu={agains} />{/if}
    {#if can.social}<Cell icon="smile" label="Reaction" value={it.reaction ?? undefined} menu={reactions} />{/if}
    {#if active.kind !== 'collection' && can.request && active.seasonNumber !== 0}
      {#if it.answers || !it.unaskable}<Cell icon="download" label={whole ? 'Request' : 'Request season'} value={now.request === 'asked' ? 'Requested' : now.request === 'coming' ? 'On its way' : undefined} disabled={it.busy} menu={requests} />
      {:else}<Cell icon="download" label="Request" hint={it.unaskable} disabled onclick={() => {}} />{/if}
    {/if}
    <Cell icon="sliders" label="Manage" disabled={it.loading} menu={manage} />
    <Divider />
    <Cell only label="Keep">
      <Button bare material="none" icon="bookmark" label="Keep for later" pressed={active.watchlist} whenOn={{ label: 'Kept for later' }} disabled={it.busy} onclick={() => it.keep('watchlist')} />
      <Button bare material="none" icon="collection" label="Add to collection" pressed={active.collected} whenOn={{ icon: 'check', label: 'In your collection' }} disabled={it.busy} onclick={() => it.keep('collected')} />
      <Button bare material="none" icon="heart" label="Like" pressed={active.favourite} whenOn={{ label: 'Liked' }} disabled={it.busy} onclick={() => it.keep('favourite')} />
      <Button bare material="none" icon="image" label="Set as profile background" pressed={it.behind} whenOn={{ icon: 'check', label: 'Your profile background' }} disabled={it.busy} onclick={() => it.background()} />
    </Cell>
    {#if linked || can.social || can.plan || can.admin}<Divider />{/if}
    {#if linked || can.social || can.plan}<Cell icon="share" label="Share" menu={share} />{/if}
    {#if can.admin}<Cell icon="shield" label="Admin" menu={admin} />{/if}
  {/snippet}
  <!-- In a list someone ordered, its place there comes first and the title's own actions one step in. -->
  {#snippet menu()}
    {#if entry}
      <Cell icon="left" label="Move earlier" keeps disabled={entry.first} onclick={() => entry.onmove(-1)} />
      <Cell icon="right" label="Move later" keeps disabled={entry.last} onclick={() => entry.onmove(1)} />
      <Divider />
      <Cell icon="close" label="Remove entry" danger opens onclick={() => sure('Remove this entry?', `Only this one goes. ${name} elsewhere in the list and your history stay.`, 'Remove entry', entry.onremove, true)} />
      <Divider />
      <Cell icon="more" label="Title actions" menu={actions} />
    {:else}{@render actions()}{/if}
  {/snippet}

  {@render children(can.use ? menu : undefined,
    can.use ? { rating: rated, match: taste, friends: seenBy, left: plays, behind: plays, request: now.request === 'ready' ? plays : can.request ? requests : undefined, comes: ahead, watched: behindYou, saved: kept } : {},
    can.use && can.request && title.kind === 'film' && !now.request ? () => open('request', { sharp: false }) : undefined, can.use ? it : undefined)}
  {#if ask}<TitleAsk {it} {ask} {can} {now} {subs} onclose={() => { ask = undefined; picked = { standard: [], fourK: [] }; }} />{/if}
{:else}{@render children(undefined, {}, undefined, undefined)}{/if}
