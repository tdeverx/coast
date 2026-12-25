<!-- What a game asks: a new time through it, how far along that is, and one sitting of it. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Cell, Cells, Dialog, Field, Picker, Switch } from '../../coastal';
  import { PLATFORMS, pastOf, roundOf, roundSays } from './acts';
  import type { Made } from './badges';
  import { mine, type Round, type Yours } from './yours.svelte';
  let { ask, name, id, kind, now, onclose }: { ask: string; name: string; id: string; kind: Made; now: Yours; out?: Date; onclose: () => void } = $props();
  const at = untrack(() => now);
  let open = $state(true);
  const round = roundOf(at), rounds = at.rounds ?? [];
  const two = (number: number) => String(number).padStart(2, '0'), today = new Date(), todays = `${today.getFullYear()}-${two(today.getMonth() + 1)}-${two(today.getDate())}`;
  let platform = $state(at.platform ?? PLATFORMS[0]!), again = $state(!!round), done = $state(String(round?.done ?? 0)), stage: string = $state(round?.state ?? 'playing');
  let minutes = $state('60'), date = $state(todays), time = $state(`${two(today.getHours())}:${two(today.getMinutes())}`), note = $state('');
  const close = () => { open = false; };
  const send = () => {
    if (ask === 'playthrough') mine.begun(id, now, { again, platform });
    else if (ask === 'progress' && round) mine.set(id, { rounds: rounds.map((one) => (one.id === round.id ? { ...one, state: stage as Round['state'], done: +done } : one)) });
    else if (ask === 'session') mine.set(id, { past: [{ id: `session-${Date.now()}`, what: `${minutes} minutes played`, when: new Date(`${date}T${time}`), note: note || undefined }, ...pastOf(now, kind)] });
    close();
  };
</script>

{#snippet back()}<Button label="Cancel" onclick={close} />{/snippet}
{#if ask === 'playthrough'}
  <Dialog bind:open title={round ? `Play ${name} again` : `Start ${name}`} message={round ? 'The ones before stay as they are.' : undefined} {onclose} onsend={send}>
    <Cells material="fill">
      <Picker icon="gamepad" label="Platform" bind:value={platform} options={PLATFORMS.map((value) => ({ value, label: value }))} />
      <Cell icon="replay" label="This is a replay"><Switch bind:on={again} /></Cell>
    </Cells>
    {#snippet actions()}{@render back()}<Button tinted submit label="Start" />{/snippet}
  </Dialog>
{:else if ask === 'progress'}
  <Dialog bind:open title={`How far you are in ${name}`} {onclose} onsend={send}>
    <Cells material="fill">
      <Cell icon="checkCircle" label="Completed"><Field kind="number" bind:value={done} min={0} max={100} step={0.1} required note="%" /></Cell>
      <Picker icon="gamepad" label="State" bind:value={stage} options={Object.entries(roundSays).map(([value, label]) => ({ value, label }))} />
    </Cells>
    {#snippet actions()}{@render back()}<Button tinted submit label="Save" />{/snippet}
  </Dialog>
{:else}
  <Dialog bind:open title={kind === 'game' ? 'Log a play session' : name} message={name} {onclose} onsend={send}>
    <Cells material="fill">
      <Cell icon="clock" label="Played for"><Field kind="number" bind:value={minutes} min={1} max={1440} required note="minutes" /></Cell>
      <Cell icon="calendar" label="Date"><Field kind="date" bind:value={date} max={todays} required /></Cell>
      <Cell icon="clock" label="Time"><Field kind="time" bind:value={time} required /></Cell>
      <Cell icon="chat" label="Note"><Field kind="lines" bind:value={note} length={2000} note="Optional" /></Cell>
    </Cells>
    {#snippet actions()}{@render back()}<Button tinted submit label="Save" />{/snippet}
  </Dialog>
{/if}
