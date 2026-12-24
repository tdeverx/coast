<!--
  Everything you can do with a title, as the menu of its card or of any button for it. The same as in Coast today.
  It stands round that and not in the menu, because a menu goes away and what it asks has to stay.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Button, Cell, Rating } from '../../coastal';
  import type { BadgeId, Made } from './badges';
  import { episodes, songs, words, type Shown } from './titles';
  import TitleAsk, { type Ask } from './TitleAsk.svelte';
  import { mine, type Yours } from './yours.svelte';
  let { title, kind, now, here, owner = false, featured = false, onopen, onplay, onsave, onfeature, children }: {
    title: Pick<Shown, 'id' | 'name' | 'out'>; kind: Made;
    /** What is known about it at this moment. */
    now: Yours;
    /** It can be played. */
    here: boolean;
    /** Looks after the server, so there is more to do. */
    owner?: boolean;
    featured?: boolean;
    onopen?: () => void; onplay: (start?: boolean) => void; onsave: () => void; onfeature?: () => void;
    /** Gets the whole menu, and for each badge the part of it that the badge is about. */
    children: Snippet<[menu: Snippet, behind: Partial<Record<BadgeId, Snippet>>]>;
  } = $props();
  const REACTIONS = [['❤️', 'Love'], ['😂', 'Laugh'], ['😮', 'Surprised'], ['😢', 'Sad'], ['🔥', 'Fire']];
  const VERSIONS = ['Original', '4K'], SUBTITLES = ['Off', 'English', 'Dutch'], SEASONS = [1, 2, 3, 4];
  let ask = $state<Ask>(), seasons = $state<number[]>([]), refreshing = $state(false), refreshed = $state(false);
  const id = $derived(title.id), set = (change: Yours) => mine.set(id, change);
  // A button can go on to another title, and what was picked for the last one stays behind.
  $effect(() => { void id; seasons = []; refreshed = false; });
  const album = $derived(kind === 'album'), screened = $derived(kind === 'film' || kind === 'series' || kind === 'episode'), say = $derived(words[kind]), group = $derived(kind === 'series' || album);
  const resumes = $derived(!!now.left || !!now.behind), goes = $derived(!now.hidden && (resumes || !!now.queued));
  const checked = $derived(mine.checkedIn?.id === id ? mine.checkedIn : undefined);
  const wants = $derived(now.request === 'asked' || now.request === 'coming');
  const day = (date?: Date) => date?.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const checkIn = (what: string) => { mine.checkedIn = { id, what }; };
  const leave = () => { mine.checkedIn = undefined; };
  const finish = () => { if (kind === 'series' || album) { set({ last: new Date() }); leave(); } else mine.watched(id); };
  const flip = (season: number) => { seasons = seasons.includes(season) ? seasons.filter((one) => one !== season) : [...seasons, season]; };
  /** Stands in for a server that takes a moment. */
  const refresh = () => { refreshing = true; setTimeout(() => { refreshing = false; refreshed = true; }, 1600); };
</script>

{#snippet versions()}{#each VERSIONS as one (one)}<Cell label={one} pressed={(now.version ?? VERSIONS[0]) === one} onclick={() => set({ version: one })} />{/each}{/snippet}
{#snippet subtitles()}{#each SUBTITLES as one (one)}<Cell label={one} pressed={(now.subtitles ?? SUBTITLES[0]) === one} onclick={() => set({ subtitles: one })} />{/each}{/snippet}
{#snippet plays()}
  <Cell icon={kind === 'comic' ? 'book' : 'play'} label={resumes ? 'From where you were' : 'From the beginning'} value={now.left && screened ? `${now.left} min left` : undefined} onclick={() => onplay()} />
  {#if resumes}<Cell icon="skipBack" label="From the beginning" onclick={() => onplay(true)} />{/if}
  {#if album}<Cell icon="shuffle" label="Shuffle" onclick={() => onplay(true)} />
  {:else if screened}
    <Cell icon="film" label="Version" value={now.version ?? VERSIONS[0]} menu={versions} />
    <Cell icon="subtitles" label="Subtitles" value={now.subtitles ?? SUBTITLES[0]} menu={subtitles} />
  {/if}
{/snippet}

{#snippet parts()}{#each album ? songs : episodes as part (part)}<Cell label={part} onclick={() => checkIn(part)} />{/each}{/snippet}
{#snippet checks()}<Cell icon="check" label="Finish" onclick={finish} /><Cell icon="close" label="Cancel check-in" onclick={leave} />{/snippet}

{#snippet logs()}
  <Cell icon="check" label="Now" onclick={() => (album ? set({ last: new Date() }) : mine.watched(id))} />
  {#if title.out && !album && kind !== 'comic'}<Cell icon="clock" label={kind === 'film' || kind === 'game' ? 'On release date' : 'On air date'} onclick={() => mine.watched(id, title.out)} />{/if}
  <Cell icon="calendar" label="Choose a date" opens onclick={() => (ask = 'watched')} />
{/snippet}
{#snippet agains()}
  {#if now.again}<Cell icon="close" label={say.end} onclick={() => set({ again: undefined })} />
  {:else}
    <Cell icon="replay" label="Now" onclick={() => set({ again: new Date() })} />
    <Cell icon="calendar" label="Choose a date" opens onclick={() => (ask = 'again')} />
  {/if}
{/snippet}

{#snippet requests()}
  {#if wants}
    {#if owner && now.request === 'asked'}
      <Cell icon="check" label="Approve" onclick={() => set({ request: 'coming' })} />
      <Cell icon="close" label="Decline" danger onclick={() => (ask = 'decline')} />
    {/if}
    <Cell icon="trash" label="Cancel request" danger onclick={() => (ask = 'cancel')} />
  {:else if kind === 'series'}
    {#each SEASONS as season (season)}
      {@const has = here && season === 1}
      <Cell label={`Season ${season}`} value={has ? 'In your library' : undefined} disabled={has} pressed={seasons.includes(season)} keeps onclick={() => flip(season)} />
    {/each}
    <Cell icon="download" label={seasons.length > 1 ? `Request ${seasons.length} seasons` : 'Request season'} opens disabled={!seasons.length} onclick={() => (ask = 'request')} />
  {:else}
    <Cell icon="film" label="Standard" value={here ? 'In your library' : undefined} opens={!here} disabled={here} onclick={() => (ask = 'request')} />
    <Cell icon="hd" label="4K" opens onclick={() => (ask = 'request4k')} />
  {/if}
{/snippet}

{#snippet tracking()}
  {#if resumes || now.paused}<Cell icon={now.paused ? 'play' : 'pause'} label={now.paused ? 'Resume tracking' : 'Pause tracking'} onclick={() => set({ paused: !now.paused })} />{/if}
  <Cell icon="list" label={goes ? 'Hide from Progress' : now.hidden ? 'Show in Progress' : 'Add to Next'} onclick={() => set(goes ? { hidden: true, queued: false } : { hidden: false, queued: !resumes })} />
{/snippet}
{#snippet history()}
  <Cell icon="clock" label="View history" value={day(now.last)} disabled={!onopen} onclick={() => onopen?.()} />
  {#if !album}<Cell icon="eyeOff" label={`Mark as not ${say.done}`} disabled={!now.watched} onclick={() => (ask = 'unwatch')} />{/if}
  <Cell icon="rewind" label="Forget your place" danger disabled={!resumes} onclick={() => (ask = 'reset')} />
  <Cell icon="trash" label="Remove from history" danger disabled={!now.watched && !now.last} onclick={() => (ask = 'history')} />
{/snippet}
{#snippet lists()}
  <Cell icon="plus" label="New list" opens onclick={() => (ask = 'list')} />
  {#each mine.lists as { name, ids } (name)}<Cell label={name} pressed={ids.includes(id)} keeps onclick={() => mine.list(name, id)} />{/each}
{/snippet}
{#snippet manage()}
  {#if album}<Cell icon="layers" label={now.queued ? 'Remove from queue' : 'Add to queue'} onclick={() => set({ queued: !now.queued })} />
  {:else}<Cell icon="checklist" label="Tracking" menu={tracking} />{/if}
  <Cell icon="history" label="History" menu={history} />
  <Cell icon="list" label="Lists" menu={lists} />
{/snippet}

{#snippet links()}
  <Cell icon="globe" label="For a browser" opens onclick={() => (ask = 'link')} />
  <Cell icon="broadcast" label="For VRChat" opens onclick={() => (ask = 'vrchat')} />
{/snippet}
{#snippet share()}
  {#if here && !group && kind !== 'game'}<Cell icon="link" label="Create a link" line="No sign-in, and it expires" menu={links} />{/if}
  <Cell icon="user" label="Recommend to a friend" opens onclick={() => (ask = 'recommend')} />
  <Cell icon="calendar" label={say.plan} value={day(now.planned)} opens onclick={() => (ask = 'plan')} />
{/snippet}
{#snippet admin()}
  {#if onfeature}<Cell icon="star" label="Feature on For You" pressed={featured} onclick={onfeature} />{/if}
  <Cell icon="refresh" label="Refresh metadata" value={refreshed ? 'Just now' : undefined} busy={refreshing} keeps onclick={refresh} />
{/snippet}

<!-- Behind the badges. -->
{#snippet stars()}<Cell icon="star" label="Your rating"><Rating value={now.rating ?? 0} onchange={(rating) => set({ rating })} /></Cell>{/snippet}
{#snippet keeps()}<Cell icon="bookmark" label="Keep for later" pressed={!!now.saved} onclick={onsave} />{/snippet}
{#snippet taste()}<Cell icon="sparkle" label="Matches your taste" value={`${now.match}%`} />{@render stars()}{/snippet}
{#snippet seenBy()}
  {#each now.friends ?? [] as { name, art } (name)}<Cell {art} label={name} />{/each}
  <Cell icon="user" label="Recommend to a friend" opens onclick={() => (ask = 'recommend')} />
{/snippet}
{#snippet ahead()}<Cell icon="calendar" label={say.plan} value={day(now.planned)} opens onclick={() => (ask = 'plan')} />{@render keeps()}{/snippet}
{#snippet behindYou()}
  <Cell icon="clock" label="View history" value={day(now.last)} disabled={!onopen} onclick={() => onopen?.()} />
  <Cell icon="replay" label={now.again ? say.again : say.start} menu={agains} />
  <Cell icon="eyeOff" label={`Mark as not ${say.done}`} onclick={() => (ask = 'unwatch')} />
{/snippet}
{#snippet kept()}{@render keeps()}<Cell icon="list" label="Lists" menu={lists} />{/snippet}

{#snippet menu()}
  {#if !here}<Cell icon="clock" label="Not in your library yet" disabled onclick={() => {}} />
  {:else if kind === 'comic'}<Cell icon="book" label={resumes ? 'Read on' : 'Read'} menu={plays} />
  {:else if kind !== 'game'}<Cell icon="play" label={resumes ? 'Resume' : 'Play'} menu={plays} />{/if}
  {#if checked}<Cell icon="userCheck" label="Checked in" value={group ? checked.what : undefined} menu={checks} />
  {:else if group}<Cell icon="userCheck" label="Check in" menu={parts} />
  {:else}<Cell icon="userCheck" label="Check in" onclick={() => checkIn(title.name)} />{/if}
  {@render stars()}
  <Cell icon="check" label={say.mark} menu={logs} />
  {#if !album && (now.watched || now.again)}<Cell icon="replay" label={now.again ? say.again : say.start} value={now.again && `Since ${day(now.again)}`} menu={agains} />{/if}
  <Cell icon="smile" label="Reaction">
    {#each REACTIONS as [sign, label] (sign)}<Button bare size="small" material="none" {sign} {label} pressed={now.reaction === sign} passed={!!now.reaction} onclick={() => set({ reaction: now.reaction === sign ? undefined : sign })} />{/each}
  </Cell>
  {#if kind === 'film' || kind === 'series'}<Cell icon="download" label="Request" value={now.request === 'asked' ? 'Requested' : now.request === 'coming' ? 'On its way' : undefined} menu={requests} />{/if}
  <Cell icon="sliders" label="Manage" menu={manage} />
  <Cell icon="bookmark" label="Keep">
    <Button bare size="small" material="none" icon="bookmark" label="Keep for later" pressed={!!now.saved} whenOn={{ label: 'Kept for later' }} onclick={onsave} />
    <Button bare size="small" material="none" icon="collection" label="Add to collection" pressed={!!now.collected} whenOn={{ icon: 'check', label: 'In your collection' }} onclick={() => set({ collected: !now.collected })} />
    <Button bare size="small" material="none" icon="heart" label="Like" pressed={!!now.liked} whenOn={{ label: 'Liked' }} onclick={() => set({ liked: !now.liked })} />
    <Button bare size="small" material="none" icon="image" label="Set as profile background" pressed={mine.behind === id} whenOn={{ icon: 'check', label: 'Your profile background' }} onclick={() => (mine.behind = mine.behind === id ? undefined : id)} />
  </Cell>
  <Cell icon="share" label="Share" menu={share} />
  {#if owner}<Cell icon="shield" label="Admin" menu={admin} />{/if}
{/snippet}

{@render children(menu, { rating: stars, match: taste, friends: seenBy, left: plays, behind: plays, request: now.request === 'ready' ? plays : requests, comes: ahead, watched: behindYou, saved: kept })}
{#if ask}<TitleAsk {ask} name={title.name} {id} {kind} {seasons} onclose={() => { ask = undefined; seasons = []; }} />{/if}
