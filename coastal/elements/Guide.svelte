<!-- What is on tonight, as a guide: a line for each network, everything as long as it takes, and now as a line through each.
  Or `whole`: the same from edge to edge of the screen, and it scrolls both ways by itself. There every picture is whole, the names stand over their lines, and the hours stay at the top. -->
<script module lang="ts">
  /** Things on at the same time need a line each, and those may have the same name. `at` and `minutes` in minutes, `at` since midnight. */
  import type { IconName } from './Icon.svelte';
  export type Shown = { id: string; name: string; line?: string; art: string; at: number; minutes: number };
  /** What comes after the hours, in its order. When that is stands in its `line`. */
  export type Later = Omit<Shown, 'at' | 'minutes'>;
  /** With `art` its name is cut out of that, and with `href` it leads there. An `icon` stands before it, for a line that is no network. */
  export type Channel = { name: string; icon?: IconName; art?: string; href?: string; all: Shown[]; /** With `whole`: what comes once the hours are over, one after the other. */ later?: Later[] };
</script>
<script lang="ts">
  import { onMount, tick, untrack, type Snippet } from 'svelte';
  import Blurred from '../materials/Blurred.svelte';
  import Edge from '../layout/Edge.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Plane from '../materials/Plane.svelte';
  import { resized } from '../materials/resized';
  import Shade from '../materials/Shade.svelte';
  import { waits } from '../tokens/hands';
  import Cutout from './Cutout.svelte';
  import { gone } from './gone';
  import Icon from './Icon.svelte';
  import Text from './Text.svelte';
  import Named from './Named.svelte';
  let { channels, start, ends, now, says, step = 60, whole = false, waits: awaits, onat, onopen, children }: {
    channels: Channel[];
    /** When it begins, in minutes since midnight. A day before that one is below nothing. */
    start: number;
    /** When it ends, on the same clock. Without it that is when the last thing does. */
    ends?: number;
    now?: number;
    /** The time as the app writes it. */
    says: (minutes: number) => string;
    /** How many minutes are between the times it writes. Each step is as wide, so a shorter one gives everything more room. */
    step?: number;
    /**
     * Fills the screen and scrolls both ways by itself, under whatever floats over the page. What is on tomorrow goes on counting, so its `at` is over a day. It opens at `now`.
     * An hour is one whole wide picture, and what is shorter shows the middle of it. What is on for longer goes on in its colours, and its picture and words go along with the clock for as long as it is on. The name of a line is cut out of the picture that stands at the edge.
     */
    whole?: boolean;
    /** With `whole`: says when something begins, where nothing is on before it. Its name stands there, so a line is never just empty. That can be the first of what comes `later`. Or nothing, while nobody knows yet what is on before it. `from` is when the empty stretch begins. */
    waits?: (one: Shown, from: number) => string | undefined;
    /** With `whole`: hears which minute stands beside the channels, and which at the other end. */
    onat?: (from: number, to: number) => void;
    /** Goes where the name of a line leads, in place of the browser. */
    onopen?: (href: string) => void;
    /** The `Card` for one of them. It takes this as its `picture`. */
    children: Snippet<[one: Shown, picture: Snippet]>;
  } = $props();
  const { follow, scroll } = useMotion();
  const put = (values: Record<string, number>) => (node: HTMLElement) => { for (const [name, much] of Object.entries(values)) node.style.setProperty(name, String(much)); };
  /** by hand: an hour is as long as a wide picture, and a name fits in half of one */
  const HOUR = 60, HALF = HOUR / 2;
  /** by hand: a little room between the last hour and what has none */
  const APART = HOUR / 6;
  /** How much of the header stands under what floats over the page: the hours. */
  let stands = $state(0);
  /** by hand: twice as much again under it, so it stands where the blur and the dark are still strong enough to read on */
  const measure = (node: HTMLElement) => resized(() => { stands = 3 * node.offsetHeight; }, node);
  const since = (minutes: number) => minutes - start;
  const hours = $derived((ends ?? Math.max(...channels.flatMap(({ all }) => all.map((one) => one.at + one.minutes)))) - start), times = $derived(Array.from({ length: Math.ceil(hours / step) }, (_, i) => start + i * step));
  /** Each line from the first hour to the last, and what comes later as whole pictures behind that. Those have a place like everything else and no hour. */
  const lines = $derived(whole ? channels.map((channel) => ({ ...channel, all: [
    ...channel.all.flatMap((one) => { const at = Math.max(one.at, start), minutes = Math.min(one.at + one.minutes, start + hours) - at; return minutes > 0 ? [{ ...one, at, minutes }] : []; }),
    ...(channel.later ?? []).map((one, i) => ({ ...one, at: start + hours + APART + i * HOUR, minutes: HOUR })),
  ] })) : channels);
  const most = $derived(whole ? Math.max(0, ...channels.map(({ later }) => later?.length ?? 0)) : 0), long = $derived(hours + (most && APART + most * HOUR));
  let view = $state<HTMLElement>(), ruler = $state<HTMLElement>(), names = $state<HTMLElement>();
  /** With `whole`: the part that is drawn, as far on as the screen and half of it on either side. The rest only has its place. */
  let from = $state(0), to = $state(0);
  const drawn = (at: number, minutes: number) => !whole || (at < to && at + minutes > from);
  /** by hand: nearer to now than a sixth of a step, the two times would stand on each other */
  const clear = (time: number) => !whole || now === undefined || Math.abs(time - now) > step / 6;
  /** A stretch without anything, where a name fits in it. */
  const free = (all: Shown[]) => {
    const out: { from: number; next: Shown; says: string }[] = [];
    let end = start;
    for (const one of awaits ? all.toSorted((a, b) => a.at - b.at) : []) { const says = one.at - end >= HALF ? awaits?.(one, end) : undefined; if (says) out.push({ from: end, next: one, says }); end = Math.max(end, one.at + one.minutes); }
    return out;
  };
  const lead = () => names?.offsetWidth ?? 0, minute = () => (ruler ? ruler.offsetWidth / long : 1);
  const look = () => {
    if (!view) return;
    const px = minute(), at = start + view.scrollLeft / px, wide = view.clientWidth / px;
    from = Math.floor((at - wide / 2) / step) * step; to = Math.ceil((at + wide + wide / 2) / step) * step;
    onat?.(at, at + wide - lead() / px);
    stood = at; settle ??= setTimeout(settles, waits.pauses);
  };
  /** A line is known by its name, and which one of that name it is. */
  const idOf = (line: number) => { const { name } = lines[line]!; return `${name} ${lines.slice(0, line).filter((one) => one.name === name).length}`; };
  /**
   * What stands at the edge of each line, whose picture its name is cut out of: what is on there, or else the next one. A name takes on another one
   * once that has stood there for a moment, so nothing flickers by while someone scrolls far.
   */
  const locked = () => Object.fromEntries(lines.map(({ all }, line) => { const left = all.filter((one) => one.at + one.minutes > stood); return [idOf(line), (left.length ? left.reduce((a, b) => (b.at < a.at ? b : a)) : all.at(-1))?.art] as const; }));
  let stood = untrack(() => now ?? start), settle: ReturnType<typeof setTimeout> | undefined, looked: Record<string, string | undefined> = {}, arts = $state.raw<Record<string, string | undefined>>(untrack(locked));
  function settles() {
    settle = undefined;
    const next = locked(), before = looked, moved = Object.keys(next).filter((line) => next[line] !== before[line]);
    looked = next;
    // A line that is new has nothing to change from.
    if (Object.keys(next).some((line) => next[line] !== arts[line] && (!moved.includes(line) || !(line in arts)))) arts = Object.fromEntries(Object.entries(next).map(([line, art]) => [line, moved.includes(line) && line in arts ? arts[line] : art]));
    if (moved.length) settle = setTimeout(settles, waits.pauses);
  }
  $effect(() => { void lines; untrack(() => { settle ??= setTimeout(settles, waits.pauses); }); });
  $effect(() => () => clearTimeout(settle));
  let stop = () => {};
  /** With `whole`: goes to a minute, so that it stands beside the channels. It glides there, or is there at once. */
  export function show(at: number, glides = true) {
    if (!view) return;
    const place = Math.max(0, since(at) * minute());
    stop();
    if (glides) stop = scroll(view, place - view.scrollLeft, () => {}); else { view.scrollTo({ left: place, behavior: 'instant' }); look(); }
  }
  // Its lengths are in its CSS a moment after it is there.
  onMount(() => void (whole && tick().then(() => { if (now !== undefined) show(now - step / 2, false); look(); })));
</script>

{#snippet said(time: string, quiet = false)}{#if whole}<Plane><Text role="small" {quiet} counts>{time}</Text></Plane>{:else}<Text role="small" {quiet} counts>{time}</Text>{/if}{/snippet}
{#snippet clock()}{#each times.filter((time) => drawn(time, step) && clear(time)) as time (time)}<span class="hour" {@attach put({ '--begins': since(time) })}>{@render said(says(time), true)}</span>{/each}{#if now !== undefined}<span class="hour now">{@render said(says(now))}</span>{/if}{/snippet}
{#snippet named(name: string, art?: string, href?: string, icon?: IconName)}{#if icon}<Icon name={icon} />{/if}{#if art || whole}<span><Cutout text={name} {art} {href} onclick={onopen && href ? (event) => { if (event.metaKey || event.ctrlKey) return; event.preventDefault(); onopen(href); } : undefined} /></span>{:else}<Text role="title" lines={2}>{name}</Text>{/if}{/snippet}
{#snippet uncut({ art, minutes }: Shown)}{@const goes = minutes > HOUR}<span class="picture" class:goes data-corner>
  {#if goes}<Blurred {art} hides />{/if}
  <span class="along"><img data-cover="out" src={art} alt="" draggable="false" onerror={gone} /><span class="foot"><Shade edge="bottom" /></span></span>
</span>{/snippet}
{#snippet guide()}<div class="guide" class:whole {@attach put({ '--long': long, '--step': step, '--hours': most && hours })} {@attach follow('--now', () => (now ?? start) - start, 'push', '')}>
  {#if !whole}<div class="hours">{@render clock()}</div>{/if}
  {#each lines as { name, icon, art, href, all }, line (idOf(line))}
    <div class="channel">{#if !whole}<span class="name">{@render named(name, art, href, icon)}</span>{/if}{#each all.filter((one) => drawn(one.at, one.minutes)) as one (one.id)}<div class="one" {@attach put({ '--begins': since(one.at), '--minutes': one.minutes })}>{#snippet picture()}{#if whole}{@render uncut(one)}{:else}<span class="picture" data-corner><img data-cover="out" src={one.art} alt="" draggable="false" onerror={gone} /></span>{/if}{/snippet}{@render children(one, picture)}{#if whole}<span class="words"><Plane><span class="said"><Named name={one.name} line={one.line} /></span></Plane></span>{:else}<span class="says"><Named name={one.name} line={one.line} /></span>{/if}</div>{/each}{#if whole}{#each free(all).filter(({ from, next }) => drawn(from, next.at - from)) as { from, next, says } (next.id)}<div class="one free" {@attach put({ '--begins': since(from), '--minutes': next.at - from })}><span class="words"><Plane><span class="said"><Text quiet lines={1}>{next.name}</Text><Text role="small" quiet lines={1}>{says}</Text></span></Plane></span></div>{/each}{/if}{#if now !== undefined}<span class="line" class:short={whole && free(all).some(({ from, next }) => from <= now && now < next.at)}></span>{/if}{#if whole}<div class="stays" {@attach line ? undefined : (node) => { names = node; }}><span class="name">{@render named(name, arts[idOf(line)], href, icon)}</span></div>{/if}</div>
  {/each}
  <!-- After the channels, so it lies over them. -->
  {#if whole}<div class="floats">
    <span class="ruler" bind:this={ruler}></span>
    <div class="strip"><Edge at="top" sliver {stands} /></div>
    <div class="head"><div class="hours" {@attach measure}>{@render clock()}</div></div>
  </div>{/if}
</div>{/snippet}

<svelte:window onresize={look} />

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
{#if whole}<div class="view" data-arrows role="region" aria-label="Guide" tabindex="0" bind:this={view} onscroll={look}>{@render guide()}</div>{:else}{@render guide()}{/if}

<style>
  /* by hand: how wide a step is, so that half of one still has room for a name */
  .guide { --now: 0; --long: 60; --hours: 0; --step: 60; --minute: calc(var(--size-control) * 20 / 3 / var(--step)); --names: calc(3 * var(--size-control)); --high: calc(var(--outer-card, var(--size-card)) / 2); position: relative; display: grid; gap: var(--space-gap); width: calc(var(--names) + var(--long) * var(--minute)); }
  .hours { position: relative; height: var(--size-icon); }
  .hour { --begins: 0; position: absolute; left: calc(var(--names) + var(--begins) * var(--minute)); }
  .now { left: calc(var(--names) + var(--now) * var(--minute)); translate: calc(-100% / 2); }
  .channel { position: relative; height: calc(var(--high) + var(--space-nest) + var(--size-control)); }
  .name { position: absolute; inset: 0 auto auto 0; display: flex; align-items: center; gap: var(--space-nest); width: calc(var(--names) - var(--space-gap)); height: var(--high); }
  .one { --begins: 0; --minutes: 1; --outer-card: var(--high); position: absolute; left: calc(var(--names) + var(--begins) * var(--minute)); display: grid; gap: var(--space-nest); }
  .picture { --corner: var(--radius); --side: var(--high); position: relative; display: block; width: calc(var(--minutes) * var(--minute) - var(--space-nest)); height: var(--high); background: var(--fill-quiet); overflow: hidden; }
  .says { justify-self: start; max-width: calc(var(--minutes) * var(--minute) - var(--space-nest)); }
  .line { position: absolute; top: calc(-1 * var(--space-tight)); left: calc(var(--names) + var(--now) * var(--minute)); height: calc(var(--high) + 2 * var(--space-tight)); width: var(--size-line); background: var(--ink); pointer-events: none; }

  /* What floats at the top and at the foot of the app lies over it, so the hours stand under that and the last line can come up over it. */
  .view { --head: calc(var(--outer-head, 0px) + var(--space-edge) + var(--size-control) + var(--space-gap)); --foot: calc(var(--outer-foot, 0px) + var(--space-edge) + var(--size-control) + var(--space-gap)); height: 100svh; overflow: auto; overscroll-behavior: none; scrollbar-width: none; outline: none; }
  /* by hand: two thirds of a card high, so an hour is one whole wide picture and three lines and a bit are on the screen */
  .whole { --names: var(--space-edge); --high: calc(var(--outer-card, var(--size-card)) * 0.67); --minute: calc((var(--high) * var(--shape-wide) + var(--space-nest)) / 60); --above: calc(var(--size-icon-large) + var(--space-nest)); padding-block: calc(var(--head) + var(--size-icon) + var(--space-section)) var(--foot); }
  /* However little comes after the hours, it can stand at the edge like everything else. */
  .whole { min-width: calc(var(--hours) * var(--minute) + 100vw); }
  .whole .channel { height: calc(var(--above) + var(--high)); }
  .whole .one, .whole .line { top: var(--above); }
  .whole .line { margin-top: calc(-1 * var(--space-tight)); }
  /* Where only words stand it ends above them, so it never runs through one. */
  .whole .short { height: calc(var(--high) - var(--size-control) - var(--space-gap)); }
  /* The name stands over its line, so all of the screen is for what is on. */
  .stays { position: sticky; left: 0; width: var(--names); height: 100%; pointer-events: none; }
  .stays .name { left: var(--space-edge); width: max-content; height: var(--size-icon-large); pointer-events: auto; }
  .floats { position: absolute; inset: 0; pointer-events: none; }
  .ruler { position: absolute; width: calc(var(--long) * var(--minute)); }
  .head { position: sticky; top: 0; height: calc(var(--head) + var(--size-icon)); }
  .head .hours { position: absolute; inset: var(--head) 0 auto; }
  /* What scrolls up goes on under the header, and the hours stand on that. */
  .strip { position: sticky; top: 0; left: 0; width: 100vw; height: 0; }
  .hour > :global(.coastal-plane), .words > :global(.coastal-plane) { position: relative; }
  .whole .picture { display: grid; overflow: clip; }
  .whole .picture > :global(*), .whole .one > :global(*) { grid-area: 1 / 1; }
  .along { position: sticky; left: 0; justify-self: start; display: block; height: 100%; aspect-ratio: var(--shape-wide); max-width: 100%; }
  /* by hand: it runs out over a third of itself, past what it is mostly of */
  .goes .along { mask-image: linear-gradient(to left, transparent, var(--canvas) calc(100% / 3)); }
  .foot { position: absolute; inset: 0; }
  /* They lie over the glass of a card, so they are no part of its picture. As wide as what is there whole, so they can go along with it. */
  .words { position: sticky; left: var(--space-gap); place-self: end start; max-width: min(calc(var(--high) * var(--shape-wide) - 2 * var(--space-gap)), calc(var(--minutes) * var(--minute) - var(--space-nest) - 2 * var(--space-gap))); margin: 0 var(--space-gap) var(--space-gap); pointer-events: none; }
  .said { display: block; }
  /* Without a picture its words begin where the names do. */
  .free .words { left: var(--space-edge); margin-left: 0; }
  .free { width: calc(var(--minutes) * var(--minute) - var(--space-nest)); height: var(--high); pointer-events: none; }
</style>
