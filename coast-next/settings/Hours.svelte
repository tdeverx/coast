<!-- The hours someone can play in: as many windows as they need, in quarters of an hour, by the clock of one time zone. Without one it is any time. -->
<script lang="ts">
  import { Cell, Cells, Field, Picker, Swap } from '../../coastal';
  import { asTime, dayOf, days, fresh, good, isZone, most, ofTime, place, says, zones, type Day, type Hours, type Window } from '../people/hours';
  import { another } from './mine.svelte';
  let { hours, disabled = false, instead }: {
    hours: Hours; disabled?: boolean;
    /** Why these do not count now, like a home owner whose own hours do. */
    instead?: string;
  } = $props();
  /** The one that is open, and the one whose times do not fit yet. */
  let open: string | undefined = $state(), wrong: string | undefined = $state(), odd = $state(false);
  const off = $derived(disabled || !!instead);
  const add = () => { const one = fresh(another('hours')); hours.windows.push(one); open = one.id; };
  const drop = (id: string) => { hours.windows = hours.windows.filter((one) => one.id !== id); };
  /** A time only counts once the window still ends after it starts. */
  const set = (one: Window, next: Partial<Window>) => { if (good({ ...one, ...next })) { Object.assign(one, next); wrong = undefined; } else wrong = one.id; };
  const time = (one: Window, part: 'from' | 'to', typed: string) => { const hour = ofTime(typed, part === 'to'); if (hour !== undefined) set(one, { [part]: hour }); };
  const choices = $derived([...new Set([...zones, hours.zone])].map((value) => ({ value, label: place(value), line: value })));
  const elsewhere = (name: string) => { odd = !!name && !isZone(name.trim()); if (name && !odd) hours.zone = name.trim(); };
</script>

{#snippet other()}<Cell icon="globe" label="Another"><Field placeholder="Europe/London" length={80} state={odd ? 'wrong' : undefined} message={odd ? 'Not a time zone, like Europe/London' : undefined} ondone={elsewhere} /></Cell>{/snippet}

<Cells title="When" message={instead ?? (hours.windows.length ? 'Outside these nothing plays. With hours, requests, parties and sharing are off.' : undefined)}>
  {#if !hours.windows.length}<Cell icon="check" label="Any time" />{/if}
  {#each hours.windows as one (one.id)}
    {#snippet details()}
      <Picker icon="calendar" label="On" options={days} bind:value={() => one.days, (to) => { one.days = to as Day; }} />
      <Cell icon="clock" label="From"><Field kind="time" step={900} required value={asTime(one.from)} ondone={(typed) => time(one, 'from', typed)} /></Cell>
      <Cell icon="moon" label="Until"><Field kind="time" step={900} required value={asTime(one.to)} state={wrong === one.id ? 'wrong' : undefined} message={wrong === one.id ? 'Has to end after it starts' : undefined} ondone={(typed) => time(one, 'to', typed)} /></Cell>
      <Cell icon="trash" label="Take away" danger onclick={() => drop(one.id)} />
    {/snippet}
    <Cell icon="clock" label={dayOf(one.days)} value={says(one)} disabled={off} {details} bind:open={() => open === one.id, (on) => { open = on ? one.id : undefined; }} />
  {/each}
  <Swap id={hours.windows.length ? 'zone' : undefined} what={hours.windows.length || undefined}>{#snippet children()}<Picker icon="globe" label="By the clock in" disabled={off} options={choices} more={other} bind:value={() => hours.zone, (to) => { hours.zone = to as string; }} />{/snippet}</Swap>
  <Cell icon="plus" label="Add hours" disabled={off || hours.windows.length >= most} onclick={add} />
</Cells>
