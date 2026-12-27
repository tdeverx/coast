<!-- The evening from top to foot, with the movie as a piece of it you can move. Friends stand where they are usually around from, and whoever is before it comes along. A concept. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Avatar, Segmented, Text } from '../../coastal';
  import { useMotion } from '../../coastal/materials/linked.svelte';
  import { LONG, clock, movie } from '../spruce/data';
  import Block from './Block.svelte';
  import Some from './Some.svelte';
  import { and, days, faceOf, freeFrom, friends, here, long, type Plan } from './plan.svelte';
  let { plan }: { plan: Plan } = $props();
  const { follow } = useMotion();
  const FROM = 18 * 60, TO = 26 * 60, STEP = 15, hours = Array.from({ length: (TO - FROM) / 60 + 1 }, (_, i) => FROM + i * 60);
  const crowd = friends.slice(0, 5), all = $derived(plan.titles.length ? plan.titles : [movie]), length = $derived(plan.titles.length ? long(all[0]!) : LONG), last = $derived(TO - length);
  /** Left at home by hand, although they could. */
  let out = $state.raw<string[]>([]), line = $state<HTMLElement>(), held = $state<number>();
  const at = $derived(plan.at ?? 20 * 60 + 30);
  const put = (to: number) => { plan.at = Math.min(last, Math.max(FROM, Math.round(to / STEP) * STEP)); };
  const comes = (name: string) => freeFrom(name, plan.day) <= at && !out.includes(name);
  $effect(() => { const who = crowd.map(({ name }) => name).filter(comes); untrack(() => { plan.who = who; if (plan.at === undefined) put(at); }); });
  const minuteAt = (event: PointerEvent) => { const { top, height } = line!.getBoundingClientRect(); return FROM + ((event.clientY - top) / height) * (TO - FROM); };
  const down = (event: PointerEvent) => { held = minuteAt(event) - at; (event.currentTarget as Element).setPointerCapture(event.pointerId); };
  const key = (event: KeyboardEvent) => { const by = { ArrowUp: -STEP, ArrowDown: STEP, PageUp: -60, PageDown: 60 }[event.key]; if (by) { event.preventDefault(); put(at + by); } };
</script>

<div class="all">
  <Segmented label="Which day" options={days.map(({ day, label }) => ({ value: String(day), label: day < 2 ? label : label.slice(0, 3) }))} bind:value={() => String(plan.day), (day) => (plan.day = Number(day))} />
  <div class="evening" bind:this={line} style:--hours={hours.length - 1}>
    {#each hours as hour, i (hour)}<span class="hour" style:--at={i}><Text role="small" quiet counts>{clock(hour)}</Text></span>{/each}
    <div class="movie" class:held={held !== undefined} role="slider" tabindex="0" aria-label={`When ${all[0]!.name} starts`} aria-valuemin={FROM} aria-valuemax={last} aria-valuenow={at} aria-valuetext={clock(at)}
      onpointerdown={down} onpointermove={(event) => { if (held !== undefined) put(minuteAt(event) - held); }} onpointerup={() => (held = undefined)} onpointercancel={() => (held = undefined)} onkeydown={key} {@attach follow('--at', () => (at - FROM) / 60, 'push', '')}>
      <Block title={all[0]!} {at} />
      <span class="over"><Text role="small" quiet counts>Over at {clock(at + length)}</Text></span>
    </div>
    {#each crowd as { name } (name)}{@const free = freeFrom(name, plan.day)}{@const on = comes(name)}
      <span class="friend" class:on {@attach follow('--at', () => (free - FROM) / 60, 'push', '')}><Avatar {...faceOf(name)} label={`${name}, around from ${clock(free)}`} onclick={() => { if (free > at) { out = out.filter((one) => one !== name); put(Math.ceil(free / STEP) * STEP); } else out = out.includes(name) ? out.filter((one) => one !== name) : [...out, name]; }} /></span>
    {/each}
  </div>
  <Text quiet>{plan.who.length ? `${and(plan.who)} can make it` : 'Nobody is around yet'}</Text>
</div>
<Some title="Or something else" all={here.slice(0, 8)} {plan} />

<style>
  .all { display: grid; gap: var(--space-gap); }
  .evening { --hour: calc(var(--size-control) + var(--space-nest)); --minute: calc(var(--hour) / 60); position: relative; height: calc(var(--hours) * var(--hour)); margin-block: var(--space-nest); }
  .hour { position: absolute; top: calc(var(--at) * var(--hour)); left: 0; transform: translateY(-50%); }
  .movie { position: absolute; top: calc(var(--at) * var(--hour)); left: var(--size-control); right: calc(var(--size-control) + var(--space-nest)); cursor: grab; touch-action: none; }
  .movie.held { cursor: grabbing; }
  .movie:focus-visible { outline: var(--size-line) solid var(--ink); outline-offset: var(--size-line); border-radius: var(--radius); }
  .over { position: absolute; top: 100%; left: var(--space-gap); padding-top: var(--space-tight); }
  .friend { position: absolute; top: calc(var(--at) * var(--hour)); right: 0; transform: translateY(-50%); transition: opacity var(--motion); opacity: var(--opacity-off); }
  .friend.on { opacity: 1; }
</style>
