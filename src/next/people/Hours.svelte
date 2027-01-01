<!-- The hours someone can play in: as many windows as they need, in quarters of an hour. Without one it is any time. It saves nothing itself, it hands over what changed. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Cell, Cells, Field, Picker, Swap, Switch } from 'coastal';
  import { asTime, dayOf, days, fresh, good, most, ofTime, same, says, schedulesOf, windowsOf, zoneHere, type Day, type Schedule, type Window } from './hours';
  import Zone from '../Zone.svelte';
  let { value, zone, disabled = false, everyone, onchange }: {
    value: Schedule[];
    /** Whose clock they go by. Empty while there are none. */
    zone: string;
    disabled?: boolean;
    /** For a group: whether it leaves this to Everyone, and how it does or no longer does. */
    everyone?: { on: boolean; onchange: (on: boolean) => void };
    onchange: (value: Schedule[], zone: string) => void;
  } = $props();
  let made = 0;
  const another = () => `hours-${++made}`;
  let windows: Window[] = $state.raw(untrack(() => windowsOf(value, [], another)));
  /** Always what was handed in, also when a change was not taken over. */
  $effect.pre(() => { if (!same(value, schedulesOf(windows))) windows = windowsOf(value, windows, another); });
  /** The one that is open, and a time that does not fit yet: it counts once the window ends after it starts. */
  let open: string | undefined = $state(), wrong: (Partial<Window> & { id: string }) | undefined = $state.raw();
  const hand = (next: Window[]) => { windows = next; onchange(schedulesOf(next), zone || zoneHere()); };
  const add = () => { const one = fresh(another()); open = one.id; hand([...windows, one]); };
  const drop = (id: string) => { if (wrong?.id === id) wrong = undefined; hand(windows.filter((one) => one.id !== id)); };
  const set = (one: Window, change: Partial<Window>) => {
    const next = { ...one, ...(wrong?.id === one.id ? wrong : undefined), ...change };
    if (!good(next)) { wrong = next; return; }
    wrong = undefined;
    hand(windows.map((other) => (other.id === one.id ? next : other)));
  };
  const time = (one: Window, part: 'from' | 'to', typed: string) => { const hour = ofTime(typed, part === 'to'); if (hour !== undefined) set(one, { [part]: hour }); };
  const now = (one: Window): Window => (wrong?.id === one.id ? { ...one, ...wrong } : one);
</script>

<Cells title="When" message={windows.length ? 'Outside these nothing plays. With hours, requests, parties, Upcoming, recommendations and sharing are off.' : undefined}>
  {#if everyone}<Cell icon="friends" label="As everyone" {disabled}><Switch bind:on={() => everyone.on, (on) => everyone.onchange(on)} /></Cell>{/if}
  {#if !windows.length}<Cell icon="check" label="Any time" />{/if}
  {#each windows as one (one.id)}
    {#snippet details()}
      <Picker icon="calendar" label="On" options={days} bind:value={() => now(one).days, (to) => set(one, { days: to as Day })} />
      <Cell icon="clock" label="From"><Field kind="time" step={900} required value={asTime(now(one).from)} ondone={(typed) => time(one, 'from', typed)} /></Cell>
      <Cell icon="moon" label="Until"><Field kind="time" step={900} required value={asTime(now(one).to)} state={wrong?.id === one.id ? 'wrong' : undefined} message={wrong?.id === one.id ? 'Has to end after it starts' : undefined} ondone={(typed) => time(one, 'to', typed)} /></Cell>
      <Cell icon="trash" label="Take away" danger onclick={() => drop(one.id)} />
    {/snippet}
    <Cell icon="clock" label={dayOf(one.days)} value={says(one)} {disabled} {details} bind:open={() => open === one.id, (on) => { open = on ? one.id : undefined; }} />
  {/each}
  <!-- Jellyfin goes by its own clock, so this has to be that one. -->
  <Swap id={windows.length ? 'zone' : undefined} what={windows.length || undefined}>{#snippet children()}<Zone line="Where the Jellyfin server is" {disabled} value={zone} onchange={(to) => onchange(schedulesOf(windows), to)} />{/snippet}</Swap>
  <Cell icon="plus" label="Add hours" disabled={disabled || windows.length >= most} onclick={add} />
</Cells>
