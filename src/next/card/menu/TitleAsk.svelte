<!-- What the menu of a title has to ask first: a day, where a request goes, a name for a list. The longer questions stand in files of their own. -->
<script module lang="ts">
  export type Ask = 'watched' | 'again' | 'request' | 'list' | 'link' | 'vrchat' | 'recommend' | 'plan' | 'past' | 'metadata' | 'taste' | 'match' | 'subtitles';
</script>
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Cell, Cells, Dialog, Field, Picker, Switch } from 'coastal';
  import { told } from '../../notes/told';
  import { madeOf, nameOf } from '../../titles';
  import AskHistory from '../asks/AskHistory.svelte';
  import AskLink from '../asks/AskLink.svelte';
  import AskMetadata from '../asks/AskMetadata.svelte';
  import AskPlan from '../asks/AskPlan.svelte';
  import AskRecommend from '../asks/AskRecommend.svelte';
  import AskSubtitles from '../asks/AskSubtitles.svelte';
  import AskTaste from '../asks/AskTaste.svelte';
  import type { Subtitles } from '../asks/subtitles.svelte';
  import type { Facts } from '../badges';
  import type { Can } from './can';
  import { seasonsOf, serversFor, sharpOn, startOf, stateOf } from './request';
  import type { Screen } from './screen.svelte';
  let { it, ask, can, now, subs, onclose }: {
    it: Screen;
    /** What is asked, and what the menu already knows about it: the quality and seasons of a request, the language of subtitles. */
    ask: { what: Ask; sharp?: boolean; seasons?: number[]; tongue?: string };
    can: Can; now: Facts; subs?: Subtitles;
    onclose: () => void;
  } = $props();
  let open = $state(true);
  const close = () => { open = false; };
  // As it was when this was asked, so the words stay the same while it goes.
  const active = untrack(() => it.active), name = nameOf(active), kind = madeOf(active.kind), group = untrack(() => it.group);
  const rest = untrack(() => ({ id: active.id, name, kind, onclose }));
  const said = (title: string) => told.say({ icon: 'check', title, line: name });

  // In your own time, not in the server's.
  const two = (number: number) => String(number).padStart(2, '0'), today = new Date(), todays = `${today.getFullYear()}-${two(today.getMonth() + 1)}-${two(today.getDate())}`;
  let date = $state(todays), time = $state(`${two(today.getHours())}:${two(today.getMinutes())}`), specials = $state(false);
  const at = () => new Date(`${date}T${time}`);
  const parts = active.kind === 'collection' ? 'Every title in it' : active.kind === 'season' ? 'Every episode of this season' : 'Every regular episode';

  let called = $state(''), saving = $state(false);
  const send = async (run: () => unknown) => { saving = true; try { if (await run()) close(); } finally { saving = false; } };

  // A request: where it goes, in which quality, and which seasons. Read when the menu went there, or now.
  const wanted = untrack(() => it.wanted), series = wanted?.kind === 'show', meant = untrack(() => ask.seasons ?? (active.kind === 'season' || active.kind === 'episode' ? [active.seasonNumber ?? 0].filter(Boolean) : []));
  let server = $state(''), sharp = $state(untrack(() => !!ask.sharp)), keep = $state(true), begun = false;
  let seasons: string[] = $state([]);
  const servers = $derived(serversFor(it.options ?? [], !!ask.sharp)), on = $derived(servers.find(({ id }) => id === server));
  const choices = $derived(seasonsOf(on, sharp)), how = $derived(stateOf(on, sharp, series, seasons.map(Number)));
  const choose = () => { const open = new Set(choices.filter((one) => one.open).map(({ number }) => number)); seasons = meant.filter((season) => open.has(season)).map(String); };
  $effect(() => { if (ask.what === 'request') untrack(() => void it.lookOptions()); });
  $effect(() => {
    if (ask.what !== 'request' || !it.options || begun) return;
    untrack(() => { begun = true; const start = startOf(it.options!, meant, !!ask.sharp); server = start.server; sharp = start.sharp; choose(); });
  });
</script>

{#snippet back()}<Button label="Cancel" onclick={close} />{/snippet}
{#snippet when()}
  <Cell icon="calendar" label="Date"><Field kind="date" bind:value={date} max={todays} required /></Cell>
  <Cell icon="clock" label="Time"><Field kind="time" bind:value={time} required /></Cell>
{/snippet}

{#if ask.what === 'watched' || ask.what === 'again'}
  {@const again = ask.what === 'again'}
  <Dialog bind:open title={again ? `Watch ${it.whole.title} again` : `Mark ${name} as watched`}
    message={again ? 'Only what comes after that counts. Your history stays.' : group ? `${parts} is marked as watched then.` : it.again ? 'This adds another time to your history.' : undefined} {onclose}
    onsend={() => send(() => (again ? it.rewatch(at()) : it.watched('date', at(), specials)))}>
    <Cells material="fill">
      {@render when()}
      {#if !again && group && active.kind !== 'season' && !active.sequence}<Cell icon="layers" label="Include specials"><Switch bind:on={specials} /></Cell>{/if}
    </Cells>
    {#snippet actions()}{@render back()}<Button tinted submit label={again ? 'Start' : 'Mark as watched'} busy={saving} />{/snippet}
  </Dialog>
{:else if ask.what === 'request' && wanted}
  <Dialog bind:open title={`Request ${wanted.title}`} message="You hear about it as soon as it is there." {onclose} onsend={() => send(() => it.request({ server, sharp, seasons: seasons.map(Number), keep: keep && !wanted.watchlist }))}>
    {#if it.options && !servers.length}
      <Cells material="fill" message="There is no server you can ask for this."><Cell icon="server" label="Server" value="None" /></Cells>
    {:else}
      <Cells material="fill" state={it.optionsFailed || (it.options && how.wrong) ? 'wrong' : undefined} message={it.optionsFailed ? 'Requests can’t be reached. Try again in a moment.' : it.options ? how.says : undefined}>
        <Picker icon="server" label="Server" bind:value={server} busy={it.optionsBusy} options={servers.map(({ id, name }) => ({ value: id, label: name }))} onchange={() => { sharp = sharpOn(on, !!ask.sharp); choose(); }} />
        {#if on?.variants.fourK}<Cell icon="hd" label="In 4K"><Switch bind:on={sharp} onchange={choose} /></Cell>{/if}
        {#if series}<Picker icon="layers" label="Seasons" bind:value={seasons} empty="None" all="All seasons" options={choices.map(({ number, open, why }) => ({ value: String(number), label: `Season ${number}`, line: why, disabled: !open }))} />{/if}
        {#if !wanted.watchlist}<Cell icon="bookmark" label="Keep for later"><Switch bind:on={keep} /></Cell>{/if}
      </Cells>
    {/if}
    {#snippet actions()}{@render back()}<Button tinted submit label="Request" busy={saving} disabled={!how.ready} />{/snippet}
  </Dialog>
{:else if ask.what === 'list'}
  <Dialog bind:open title="Create a list" {onclose} onsend={() => send(() => it.newList(called.trim()))}>
    <Cells material="fill"><Cell icon="list" label="Name"><Field bind:value={called} required length={120} /></Cell></Cells>
    {#snippet actions()}{@render back()}<Button tinted submit label="Create" busy={saving} disabled={!called.trim()} />{/snippet}
  </Dialog>
{:else if ask.what === 'recommend'}<AskRecommend {...rest} />
{:else if ask.what === 'plan'}<AskPlan {...rest} party={can.parties} />
{:else if ask.what === 'link' || ask.what === 'vrchat'}<AskLink {...rest} target={ask.what === 'vrchat' ? 'vrchat' : 'website'} onsaid={said} />
{:else if ask.what === 'past'}<AskHistory {...rest} onsaid={(text) => { said(text); void it.load(); }} />
{:else if ask.what === 'metadata'}<AskMetadata {...rest} />
{:else if ask.what === 'taste' || ask.what === 'match'}<AskTaste {...rest} rating={active.rating} card={now.match} admin={ask.what === 'taste'} />
{:else if ask.what === 'subtitles' && subs}<AskSubtitles subtitles={subs} name={it.spoken?.title ?? name} tongue={ask.tongue} {onclose} />{/if}
