<!-- What the menu of a title has to ask first: a day, who it is for, what exactly, or whether you are sure. The longer ones stand in a file of their own. -->
<script module lang="ts">
  export type Ask = 'watched' | 'again' | 'all' | 'request' | 'approve' | 'cancel' | 'decline' | 'unwatch' | 'reset' | 'entry' | 'list' | 'link' | 'vrchat' | 'recommend' | 'plan'
    | 'past' | 'metadata' | 'taste' | 'match' | 'subtitles' | 'playthrough' | 'progress' | 'session' | 'page';
</script>
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Cell, Cells, Dialog, Field, Picker, Swap, Switch } from '../../coastal';
  import { people } from '../hub/people';
  import { PARTS, SEASONS, SERVERS, asksOf, grouped, heard, paged, scopeOf, seasonOf } from './acts';
  import AskGame from './AskGame.svelte';
  import AskHistory from './AskHistory.svelte';
  import AskMetadata from './AskMetadata.svelte';
  import AskReading from './AskReading.svelte';
  import AskSubtitles from './AskSubtitles.svelte';
  import AskTaste from './AskTaste.svelte';
  import type { Made } from './badges';
  import type { Can } from './can';
  import { words } from './titles';
  import { mine, type Yours } from './yours.svelte';
  let { ask, about, name, id, kind, now, can, here, sharp: fine, tongue, out, seasons, onremove, onclose }: {
    ask: Ask;
    /** Which request it is about. */
    about?: string;
    name: string; id: string; kind: Made; now: Yours; can: Can; here: boolean;
    /** Asked for in 4K. */
    sharp: boolean;
    /** The language subtitles are looked for in. */
    tongue: string;
    out?: Date;
    /** Which seasons to ask for. */
    seasons: number[];
    /** Takes it out of the list it stands in. */
    onremove?: () => void;
    onclose: () => void;
  } = $props();
  let open = $state(true);
  const say = $derived(words[kind]), group = $derived(grouped(kind)), music = $derived(heard(kind)), reads = $derived(paged(kind)), game = $derived(kind === 'game');
  const close = () => { open = false; };
  const set = (change: Yours) => { mine.set(id, change); close(); };

  // In your own time, not in the server's.
  const two = (number: number) => String(number).padStart(2, '0'), today = new Date(), todays = `${today.getFullYear()}-${two(today.getMonth() + 1)}-${two(today.getDate())}`;
  let date = $state(todays), time = $state(untrack(() => (ask === 'plan' ? '20:30' : `${two(today.getHours())}:${two(today.getMinutes())}`)));
  const at = () => new Date(`${date}T${time}`);
  let called = $state(''), taken = $state(false), server = $state('home'), sharp = $state(untrack(() => fine)), friend = $state(''), song = $state(''), keep = $state(false);
  let wanted = $state(untrack(() => seasons.map(String)));
  let hours = $state('6'), after = $state(false), track = $state(false), made = $state(false), party = $state(false), specials = $state(false), source = $state('home'), format = $state('h264'), going = $state<string[]>([]);
  const friends = people.filter(({ id }) => id !== 'morgan');

  // As it was when this was asked, so the words stay the same while it goes.
  const asks = untrack(() => asksOf(now, kind, can.answer)), asked = untrack(() => asks.find((one) => one.id === about));
  const scope = untrack(() => (asked ? `${name}, ${scopeOf(asked)}.` : `${name}.`));
  const answer = (state?: 'coming' | 'declined') => { mine.answer(id, asks, about!, state); close(); };
  /** A new request stands with the others, so it can be taken back or answered. */
  const request = () => {
    mine.set(id, { requests: [...asks, { id: `request-${asks.length + 1}`, seasons: wanted.map(Number).sort(), server: SERVERS.find(({ value }) => value === server)!.label, sharp, state: 'asked', by: 'You', yours: true }], request: now.request ?? 'asked', ...(keep && { saved: true }) });
    close();
  };
  const over = $derived(kind === 'series' && can.left !== undefined && wanted.length > can.left);

  const parts = untrack(() => (kind === 'collection' ? 'Every title in it' : kind === 'season' ? 'Every episode of this season' : 'Every regular episode'));
  const sure: Partial<Record<Ask, { title: string; message: string; no?: string; yes: string; safe?: boolean; run: () => void }>> = untrack(() => ({
    approve: { title: 'Approve this request?', message: `${scope} It starts on ${asked?.server ?? 'the server'}, and ${asked?.yours ? 'you hear' : `${asked?.by} hears`} when it is there.`, yes: 'Approve', safe: true, run: () => answer('coming') },
    decline: { title: 'Decline this request?', message: `${scope} ${asked?.yours ? 'It is no longer asked for.' : `${asked?.by} hears about it.`}`, yes: 'Decline', run: () => answer('declined') },
    cancel: { title: 'Cancel this request?', message: `${scope} It is no longer asked for.`, no: 'Keep it', yes: 'Cancel request', run: () => answer() },
    all: { title: `Mark all of ${name} as ${say.done}?`, message: `${parts} is marked as ${say.done} now. What you ${say.done} before stays in your history.`, yes: say.mark, safe: true, run: () => { mine.watched(id); close(); } },
    unwatch: paged(kind)
      ? { title: 'Mark as unread?', message: `Your place in every edition of ${name} goes. What you read stays in your history.`, yes: 'Mark as unread', safe: true, run: () => set({ reading: undefined, watched: false, page: 0, again: undefined }) }
      : { title: `Mark as not ${say.done}?`, message: `Your place in ${group ? `all of ${name}` : name} goes. When you ${say.done} it stays in your history.`, yes: `Mark as not ${say.done}`, safe: true, run: () => set({ watched: false, left: undefined, behind: undefined }) },
    reset: { title: 'Forget your place?', message: reads ? `Every edition of ${name} starts from the first page again. What you read stays.` : `${group ? `Everything in ${name}` : name} starts from the beginning again. Your history stays.`, yes: 'Forget', run: () => set({ left: undefined, behind: undefined, page: 0 }) },
    entry: { title: 'Remove this entry?', message: `Only this one goes. ${name} elsewhere in the list and your history stay.`, yes: 'Remove entry', run: () => { onremove?.(); close(); } },
  }));
  const question = $derived(sure[ask]);
  const rest = $derived({ name, id, kind, now, can, onclose });
</script>

{#snippet back()}<Button label="Cancel" onclick={close} />{/snippet}
{#snippet when(past = false)}
  <Cell icon="calendar" label="Date"><Field kind="date" bind:value={date} max={past ? todays : undefined} required /></Cell>
  <Cell icon="clock" label="Time"><Field kind="time" bind:value={time} required /></Cell>
{/snippet}

{#if question}
  <Dialog bind:open alert title={question.title} message={question.message} {onclose}>
    {#snippet actions()}<Button label={question.no ?? 'Cancel'} onclick={close} /><Button tinted danger={!question.safe} label={question.yes} onclick={question.run} />{/snippet}
  </Dialog>
{:else if ask === 'watched' || ask === 'again'}
  {@const again = ask === 'again'}
  <Dialog bind:open title={again ? `${say.verb} ${name} again` : music ? (kind === 'album' ? `Log ${name}` : 'Log a listen') : `Mark ${name} as ${say.done}`}
    message={again ? 'Only what comes after that counts. Your history stays.' : group ? `${parts} is marked as ${say.done} then.` : now.watched ? 'This adds another time to your history.' : undefined} {onclose}
    onsend={() => {
      if (game) { if (again) mine.begun(id, now, { again: true, since: at() }); else mine.played(id, now, at()); close(); }
      else if (again) set({ again: at(), ...(reads && { reading: 'reading', page: 0 }) });
      else if (reads) set({ reading: 'done', watched: true, last: at(), page: now.pages });
      else if (music) set({ last: at() });
      else { mine.watched(id, at()); close(); }
    }}>
    <Cells material="fill">
      {#if kind === 'artist'}<Picker icon="headphones" label="Track" bind:value={song} options={PARTS.listen.flat().map((value) => ({ value, label: value }))} />{/if}
      {@render when(true)}
      {#if kind === 'series' && !again}<Cell icon="layers" label="Include specials"><Switch bind:on={specials} /></Cell>{/if}
    </Cells>
    {#snippet actions()}{@render back()}<Button tinted submit label={again ? 'Start' : music ? 'Log it' : say.mark} disabled={kind === 'artist' && !song} />{/snippet}
  </Dialog>
{:else if ask === 'plan'}
  <Dialog bind:open title={`Plan ${name}`} {onclose} onsend={() => set({ planned: at() })}>
    <Cells material="fill">
      {@render when()}
      {#if can.parties && (kind === 'film' || kind === 'episode' || kind === 'track')}<Cell icon="party" label="Plan a party"><Switch bind:on={party} /></Cell>{/if}
      <Swap id={party ? 'friends' : undefined} what={party || undefined}>{#snippet children()}<Picker icon="friends" label="Friends" bind:value={going} empty="Nobody yet" all="Everyone" options={friends.map(({ id, name, face }) => ({ value: id, label: name, art: face }))} />{/snippet}</Swap>
    </Cells>
    {#snippet actions()}{@render back()}<Button tinted submit label="Save" />{/snippet}
  </Dialog>
{:else if ask === 'request'}
  <Dialog bind:open title={`Request ${name}`} message="You hear about it as soon as it is there." {onclose} onsend={request}>
    <Cells material="fill" state={over ? 'wrong' : undefined} message={can.left === undefined ? undefined : over ? `Choose up to ${can.left} seasons. That is what you have left this week.` : `${can.left} ${can.left === 1 ? 'request' : 'requests'} left this week.`}>
      <Picker icon="server" label="Server" bind:value={server} options={SERVERS} />
      <Cell icon="hd" label="In 4K"><Switch bind:on={sharp} /></Cell>
      {#if kind === 'series'}<Picker icon="layers" label="Seasons" bind:value={wanted} empty="None" all="All seasons" options={SEASONS.map((season) => { const why = seasonOf(season, sharp, here, asks); return { value: String(season), label: `Season ${season}`, line: why, disabled: !!why }; })} />{/if}
      {#if !now.saved}<Cell icon="bookmark" label="Keep for later"><Switch bind:on={keep} /></Cell>{/if}
    </Cells>
    {#snippet actions()}{@render back()}<Button tinted submit label="Request" disabled={over || (kind === 'series' && !wanted.length)} />{/snippet}
  </Dialog>
{:else if ask === 'list'}
  <Dialog bind:open title="Create a list" {onclose} onsend={() => { if (mine.begin(called.trim(), id)) close(); else taken = true; }}>
    <Cells material="fill" state={taken ? 'wrong' : undefined} message={taken ? 'You already have a list with this name.' : undefined}>
      <Cell icon="list" label="Name"><Field bind:value={called} required onchange={() => (taken = false)} /></Cell>
    </Cells>
    {#snippet actions()}{@render back()}<Button tinted submit label="Create" disabled={!called.trim()} />{/snippet}
  </Dialog>
{:else if ask === 'recommend'}
  <Dialog bind:open title={`Recommend ${name}`} {onclose}>
    <Cells material="fill">{#each friends as one (one.id)}<Cell art={one.face} label={one.name} pressed={friend === one.id} onclick={() => (friend = one.id)} />{/each}</Cells>
    {#snippet actions()}{@render back()}<Button tinted label="Send" disabled={!friend} onclick={close} />{/snippet}
  </Dialog>
{:else if ask === 'link' || ask === 'vrchat'}
  {@const does = reads ? 'read' : 'play'}
  <Dialog bind:open title={ask === 'vrchat' ? `Share ${name} to VRChat` : `Share ${name}`} {onclose} onsend={() => (made = true)}
    message={made ? `Anyone with this link can ${does} it until it expires or you take it back.` : reads ? 'Anyone with the link can read it, without signing in. Their place stays apart from yours.' : 'Anyone with the link can play it, without signing in. Each of them has their own controls.'}>
    <Cells material="fill">
      {#if made}<Cell icon="link" label="Link"><Field readonly value="https://coast.example/s/7f3k" /></Cell>
      {:else}
        <Picker icon="server" label="From" bind:value={source} options={SERVERS} />
        <Cell icon="clock" label="Expires in"><Field kind="number" bind:value={hours} min={1} max={24} required note="hours" /></Cell>
        {#if ask === 'vrchat'}<Picker icon="film" label="Video" bind:value={format} options={[{ value: 'h264', label: 'H.264', line: 'Works in every world' }, { value: 'hevc', label: 'H.265', line: 'Experimental' }]} />{/if}
        {#if !reads}
          <Cell icon="closeCircle" label="Close after playback" line="Once everyone has left, or nobody came"><Switch bind:on={after} /></Cell>
          {#if kind !== 'track'}<Cell icon="history" label="Count as watched by you" line={ask === 'vrchat' ? 'Estimated from what was sent' : undefined}><Switch bind:on={track} /></Cell>{/if}
        {/if}
      {/if}
    </Cells>
    {#snippet actions()}{#if made}<Button danger label="Take it back" onclick={close} /><Button tinted label="Done" onclick={close} />{:else}{@render back()}<Button tinted submit label="Create" />{/if}{/snippet}
  </Dialog>
{:else if ask === 'past'}<AskHistory {...rest} />
{:else if ask === 'metadata'}<AskMetadata {...rest} />
{:else if ask === 'taste' || ask === 'match'}<AskTaste {...rest} admin={ask === 'taste'} />
{:else if ask === 'subtitles'}<AskSubtitles {...rest} {tongue} />
{:else if ask === 'page'}<AskReading {...rest} />
{:else}<AskGame {...rest} {ask} {out} />{/if}
