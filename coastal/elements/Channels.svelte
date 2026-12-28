<!--
  Everything that is on, from edge to edge of the screen: a line for each channel, and everything on it as long as it takes. It scrolls both ways by itself.
  The channels stay at the left and the hours at the top, and a name stays in sight for as long as what it names does. Now is a line through all of it, and what is on now is not darkened.
-->
<script lang="ts">
  import { onMount, tick } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { useAnswer } from '../materials/answer.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Shade from '../materials/Shade.svelte';
  import { screen } from '../tokens/screen';
  import { gone } from './gone';
  import type { Channel } from './Guide.svelte';
  import Named from './Named.svelte';
  import Text from './Text.svelte';
  let { label, channels, long, now, says, onat, onpick }: {
    /** What a screen reader calls all of it. */
    label: string;
    /** The same as a `Guide` takes. What is on tomorrow goes on counting, so its `at` is over a day. */
    channels: Channel[];
    /** How many minutes there are to scroll through, from the first midnight on. */
    long: number;
    now?: number;
    /** The time as the app writes it. At midnight that can be the day. */
    says: (minutes: number) => string;
    /** Hears how far it is scrolled, by which minute stands beside the channels and which at the other end. */
    onat?: (from: number, to: number) => void;
    onpick: (id: string) => void;
  } = $props();
  const { scroll } = useMotion();
  /** by hand: an hour, and how far on either side of the screen everything is there already */
  const HOUR = 60;
  let view = $state<HTMLElement>(), plane = $state<HTMLElement>(), names = $state<HTMLElement>();
  /** The hours that are drawn. The rest only has its place. */
  let from = $state(0), to = $state(0);
  /** How many px a minute is. */
  const minute = () => (plane && names ? (plane.offsetWidth - names.offsetWidth) / long : 1);
  const look = () => {
    if (!view) return;
    const px = minute(), at = view.scrollLeft / px, wide = view.clientWidth / px;
    from = Math.max(0, Math.floor((at - wide / 2) / HOUR) * HOUR); to = Math.min(long, Math.ceil((at + wide + wide / 2) / HOUR) * HOUR);
    onat?.(at, at + wide - names!.offsetWidth / px);
  };
  let stop = () => {};
  /** Goes to a minute, so that it stands beside the channels. At once, or it glides there. */
  export function show(minutes: number, glides = true) {
    if (!view) return;
    const left = Math.max(0, minutes * minute());
    stop();
    if (glides) stop = scroll(view, left - view.scrollLeft, () => {}); else { view.scrollTo({ left, behavior: 'instant' }); look(); }
  }
  // Its lengths are in its CSS a moment after it is there.
  onMount(() => void tick().then(() => { if (now !== undefined) show(now - HOUR / 2, false); look(); }));
  const hours = $derived(Array.from({ length: Math.max(0, (to - from) / HOUR) }, (_, i) => from + i * HOUR));
  const put = (values: () => Record<`--${string}`, number>): Attachment<HTMLElement> => (node) => { $effect(() => { for (const [name, much] of Object.entries(values())) node.style.setProperty(name, String(much)); }); };
</script>

{#snippet hit(id: string, says: string)}{@const answer = useAnswer(() => true, () => false)}<button type="button" data-hit data-tint data-answer={answer.steps} {@attach answer.watch} aria-label={says} onclick={() => onpick(id)}></button>{/snippet}

<svelte:window onresize={look} />

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="channels" class:phone={screen.phone} role="region" aria-label={label} tabindex="0" bind:this={view} onscroll={look}>
  <div class="plane" bind:this={plane} {@attach put(() => ({ '--long': long, '--now': now ?? 0 }))}>
    {#each channels as { name, all }, line (name)}
      <div class="channel" role="group" aria-label={name}>
        {#each all.filter((one) => one.at < to && one.at + one.minutes > from) as one (one.id)}<div class="one" {@attach put(() => ({ '--begins': one.at, '--minutes': one.minutes }))}>
          <img data-cover="out" src={one.art} alt="" draggable="false" loading="lazy" onerror={gone} />{#if !(now !== undefined && one.at <= now && now < one.at + one.minutes)}<Shade />{/if}<Shade edge="bottom" />
          {@render hit(one.id, [one.name, one.line, says(one.at), name].filter(Boolean).join(', '))}
          <span class="says"><Named name={one.name} line={one.line} /></span>
        </div>{/each}
        <div class="name" {@attach line ? undefined : (node) => { names = node; }}><span class="dark"><Shade edge="left" solid /><Shade edge="left" solid /></span><span class="words"><Text lines={2}>{name}</Text></span></div>
      </div>
    {/each}
    <div class="over">{#if now !== undefined}<span class="line"></span>{/if}
      <div class="hours"><span class="dark"><Shade edge="top" solid /><Shade edge="top" solid /></span>{#each hours as hour (hour)}<span class="hour" {@attach put(() => ({ '--begins': hour }))}><Text role="small" quiet counts>{says(hour)}</Text></span>{/each}{#if now !== undefined}<span class="hour now"><Text role="small" counts>{says(now)}</Text></span>{/if}</div>
    </div>
  </div>
</div>

<style>
  /* What floats at the top of the app and at its foot lies over it, so the hours stand under that and the last line can come up over it. */
  .channels { --head: calc(var(--space-edge) + var(--size-control) + 2 * var(--space-gap) + var(--size-icon)); --foot: calc(var(--space-edge) + var(--size-control) + var(--space-gap)); --inset: var(--space-gap); height: 100svh; overflow: auto; overscroll-behavior: none; scrollbar-width: none; outline: none; scroll-padding: var(--head) 0 var(--foot) var(--names); }
  /* by hand: how long a minute is, so that half an hour still has room for a name, and how wide the name of a channel can be */
  .channels { --minute: calc(var(--size-control) / 9); --names: calc(3 * var(--size-control)); }
  /* by hand: the same, where there is less room */
  .phone { --minute: calc(var(--size-control) / 10); --names: calc(2.5 * var(--size-control)); --inset: var(--space-nest); }
  .plane { --long: 0; --now: 0; position: relative; width: calc(var(--names) + var(--long) * var(--minute)); padding-block: var(--head) var(--foot); }
  /* The hours come after the channels, so they lie over them. */
  .over { position: absolute; inset: 0; pointer-events: none; }
  .hours { position: sticky; top: 0; height: var(--head); }
  .hour { --begins: 0; position: absolute; bottom: var(--space-nest); left: calc(var(--names) + var(--begins) * var(--minute)); white-space: nowrap; }
  .now { left: calc(var(--names) + var(--now) * var(--minute)); translate: calc(-100% / 2); }
  .channel { position: relative; height: calc(var(--size-card) / 2); }
  .name { position: sticky; left: 0; width: var(--names); height: 100%; pointer-events: none; }
  /* At the top, and what is on says its name at the foot, so the two never meet. */
  .words { position: absolute; inset: var(--inset) var(--space-nest) auto var(--space-edge); }
  /* It goes on a little further than what stands on it, so that is always on the dark of it. */
  .name .dark { position: absolute; inset: 0 calc(-1 * var(--space-edge)) 0 0; }
  .hours .dark { position: absolute; inset: 0 0 calc(-1 * var(--space-edge)); }
  .one { --begins: 0; --minutes: 1; position: absolute; inset: 0 auto 0 calc(var(--names) + var(--begins) * var(--minute)); width: calc(var(--minutes) * var(--minute)); overflow: clip; display: flex; align-items: flex-end; }
  .says { position: sticky; left: calc(var(--names) + var(--inset)); min-width: 0; margin: var(--inset); pointer-events: none; }
  .line { position: absolute; inset: var(--head) auto 0 calc(var(--names) + var(--now) * var(--minute)); width: var(--size-line); background: var(--ink); }
</style>
