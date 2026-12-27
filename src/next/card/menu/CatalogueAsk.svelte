<!-- What the menu of a game, a book, a comic or music has to ask first. The longer questions stand in files of their own. -->
<script module lang="ts">
  export type Wonder = 'marked' | 'again' | 'playthrough' | 'progress' | 'session' | 'page' | 'list' | 'link' | 'recommend' | 'plan' | 'past' | 'metadata' | 'taste';
</script>
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Cell, Cells, Dialog, Field, Picker, Switch } from 'coastal';
  import { told } from '../../notes/told';
  import AskHistory from '../asks/AskHistory.svelte';
  import AskLink from '../asks/AskLink.svelte';
  import AskMetadata from '../asks/AskMetadata.svelte';
  import AskPlan from '../asks/AskPlan.svelte';
  import AskRecommend from '../asks/AskRecommend.svelte';
  import AskTaste from '../asks/AskTaste.svelte';
  import type { Catalogue, Done } from './catalogue.svelte';
  import { readingSays, roundSays, type Reading, type RoundState } from './catalogue-shape';
  import { wordsOf } from './said';
  let { it, ask, onclose }: { it: Catalogue; ask: Wonder; onclose: () => void } = $props();
  let open = $state(true), saving = $state(false), wrong = $state('');
  const close = () => { open = false; };
  // As it was when this was asked, so the words stay the same while it goes.
  const thing = untrack(() => it.thing), at = untrack(() => it.now), { name, kind } = thing, say = wordsOf(kind), id = thing.workId ?? thing.id;
  const round = at.rounds.find((one) => one.id === at.round);
  const rest = untrack(() => ({ id, name, kind, onclose }));
  const said = (title: string) => told.say({ icon: 'check', title, line: name });
  /** Says what Coast answered, and stays open when it refused. */
  const send = async (task: () => Promise<Done>) => {
    saving = true; wrong = '';
    try { const done = await task(); if (!done.ok) { wrong = done.why; return; } if (done.said) said(done.said); close(); } finally { saving = false; }
  };

  // In your own time, not in the server's.
  const two = (number: number) => String(number).padStart(2, '0'), today = new Date(), todays = `${today.getFullYear()}-${two(today.getMonth() + 1)}-${two(today.getDate())}`;
  let date = $state(todays), time = $state(`${two(today.getHours())}:${two(today.getMinutes())}`);
  const when = () => new Date(`${date}T${time}`);

  let song = $state(''), platform = $state(at.platform ?? ''), replay = $state(!!round), done = $state(String(round?.done ?? 0)), stage: string = $state(round?.state ?? 'playing');
  let minutes = $state('60'), note = $state(''), called = $state('');
  let reading: string = $state(at.reading ?? 'reading'), leaf = $state(String(at.page ?? 0)), leaves = $state(at.pages ? String(at.pages) : '');
  const past = $derived(!!leaves && +leaf > +leaves);
  $effect(() => { if (ask === 'marked' && kind === 'artist') untrack(() => void it.loadSongs(true)); });
</script>

{#snippet back()}<Button label="Cancel" onclick={close} />{/snippet}
{#snippet day()}
  <Cell icon="calendar" label="Date"><Field kind="date" bind:value={date} max={todays} required /></Cell>
  <Cell icon="clock" label="Time"><Field kind="time" bind:value={time} required /></Cell>
{/snippet}
{#snippet fill(message?: string)}<Cells material="fill" state={wrong ? 'wrong' : undefined} message={wrong || message}>{@render inside()}</Cells>{/snippet}
{#snippet inside()}
  {#if ask === 'marked' || ask === 'again'}
    {#if ask === 'marked' && kind === 'artist'}<Picker icon="headphones" label="Track" bind:value={song} busy={!it.songs.items.length && it.songs.more} options={it.songs.items.map(({ id: value, title: label }) => ({ value, label }))} />{/if}
    {@render day()}
  {:else if ask === 'playthrough'}
    {#if it.platforms.length}<Picker icon="gamepad" label="Platform" bind:value={platform} options={it.platforms.map((value) => ({ value, label: value }))} />{/if}
    <Cell icon="replay" label="This is a replay"><Switch bind:on={replay} /></Cell>
  {:else if ask === 'progress'}
    <Cell icon="checkCircle" label="Completed"><Field kind="number" bind:value={done} min={0} max={100} step={0.1} required note="%" /></Cell>
    <Picker icon="gamepad" label="State" bind:value={stage} options={Object.entries(roundSays).map(([value, label]) => ({ value, label }))} />
  {:else if ask === 'session'}
    <Cell icon="clock" label="Played for"><Field kind="number" bind:value={minutes} min={1} max={1440} required note="minutes" /></Cell>
    {@render day()}
    <Cell icon="chat" label="Note"><Field kind="lines" bind:value={note} length={2000} note="Optional" /></Cell>
  {:else if ask === 'page'}
    <Picker icon="book" label="State" bind:value={reading} options={Object.entries(readingSays).map(([value, label]) => ({ value, label }))} />
    <Cell icon="bookmark" label="Page"><Field kind="number" bind:value={leaf} min={0} max={1000000} required /></Cell>
    <Cell icon="layers" label="Of"><Field kind="number" bind:value={leaves} min={1} max={1000000} note="Optional" placeholder="Your edition" /></Cell>
  {:else if ask === 'list'}
    <Cell icon="list" label="Name"><Field bind:value={called} required length={120} /></Cell>
  {/if}
{/snippet}

{#if ask === 'marked'}
  <Dialog bind:open title={kind === 'artist' ? `Log a listen of ${name}` : `${say.mark}: ${name}`} {onclose} onsend={() => send(() => it.mark(when(), kind === 'artist' ? it.songs.items.find(({ id: one }) => one === song) : undefined))}>
    {@render fill()}
    {#snippet actions()}{@render back()}<Button tinted submit label={kind === 'album' || kind === 'track' || kind === 'artist' ? 'Log it' : say.mark} busy={saving} disabled={kind === 'artist' && !song} />{/snippet}
  </Dialog>
{:else if ask === 'again'}
  <Dialog bind:open title={`${say.start}: ${name}`} message="Only what comes after that counts. Your history stays." {onclose} onsend={() => send(() => it.again(when()))}>
    {@render fill()}
    {#snippet actions()}{@render back()}<Button tinted submit label="Start" busy={saving} />{/snippet}
  </Dialog>
{:else if ask === 'playthrough'}
  <Dialog bind:open title={round ? `Play ${name} again` : `Start ${name}`} message={round ? 'The ones before stay as they are.' : undefined} {onclose} onsend={() => send(() => { if (platform) it.pickPlatform(platform); return it.start(replay); })}>
    {@render fill()}
    {#snippet actions()}{@render back()}<Button tinted submit label="Start" busy={saving} />{/snippet}
  </Dialog>
{:else if ask === 'progress'}
  <Dialog bind:open title={`How far you are in ${name}`} {onclose} onsend={() => send(() => it.progress(+done, stage as RoundState))}>
    {@render fill()}
    {#snippet actions()}{@render back()}<Button tinted submit label="Save" busy={saving} />{/snippet}
  </Dialog>
{:else if ask === 'session'}
  <Dialog bind:open title="Log a play session" message={name} {onclose} onsend={() => send(() => it.session({ minutes: +minutes, at: when(), note: note.trim() || undefined }))}>
    {@render fill()}
    {#snippet actions()}{@render back()}<Button tinted submit label="Save" busy={saving} />{/snippet}
  </Dialog>
{:else if ask === 'page'}
  <Dialog bind:open title={`Your place in ${name}`} {onclose} onsend={() => { if (!past) void send(() => it.toPage(+leaf, leaves ? +leaves : undefined, reading as Reading)); }}>
    <Cells material="fill" state={past || wrong ? 'wrong' : undefined} message={wrong || (past ? 'The page you are on cannot be past the last one.' : 'Reaching the last page does not finish it. Choose Finished when you are done.')}>{@render inside()}</Cells>
    {#snippet actions()}{@render back()}<Button tinted submit label="Save" busy={saving} disabled={past} />{/snippet}
  </Dialog>
{:else if ask === 'list'}
  <Dialog bind:open title="Create a list" {onclose} onsend={() => send(() => it.newList(called.trim()))}>
    {@render fill()}
    {#snippet actions()}{@render back()}<Button tinted submit label="Create" busy={saving} disabled={!called.trim()} />{/snippet}
  </Dialog>
{:else if ask === 'recommend'}<AskRecommend {...rest} />
{:else if ask === 'plan'}<AskPlan {...rest} party={it.can.party} />
{:else if ask === 'link'}<AskLink {...rest} target="website" onsaid={said} />
{:else if ask === 'past'}<AskHistory {...rest} round={at.round} onsaid={(text) => { said(text); void it.load(); }} />
{:else if ask === 'metadata'}<AskMetadata {...rest} />
{:else if ask === 'taste'}<AskTaste {...rest} rating={at.rating} admin />{/if}
