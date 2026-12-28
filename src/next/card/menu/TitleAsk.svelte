<!-- What the menu of a title has to ask first: a day, a name for a list. The longer questions stand in files of their own. -->
<script module lang="ts">
  export type Ask = 'watched' | 'again' | 'list' | 'link' | 'vrchat' | 'recommend' | 'plan' | 'past' | 'metadata' | 'taste' | 'match' | 'subtitles';
</script>
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Cell, Cells, Dialog, Field, Switch } from 'coastal';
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
  import type { Screen } from './screen.svelte';
  let { it, ask, can, now, subs, onclose }: {
    it: Screen;
    /** What is asked, and what the menu already knows about it: the language of subtitles. */
    ask: { what: Ask; tongue?: string };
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
