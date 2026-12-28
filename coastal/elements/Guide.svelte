<!-- What is on tonight, as a guide: a line for each network, everything as long as it takes, and now as a line through each.
  Or `whole`: the same from edge to edge of the screen, and it scrolls both ways by itself. The channels then stay at the left and the hours at the top. With `uncut` it never cuts a picture. -->
<script module lang="ts">
  /** Things on at the same time need a line each, and those may have the same name. `at` and `minutes` in minutes, `at` since midnight. */
  export type Shown = { id: string; name: string; line?: string; art: string; at: number; minutes: number };
  /** With `art` its name is cut out of that, and with `href` it leads there. */
  export type Channel = { name: string; art?: string; href?: string; all: Shown[] };
</script>
<script lang="ts">
  import { onMount, tick, untrack, type Snippet } from 'svelte';
  import Blurred from '../materials/Blurred.svelte';
  import Edge from '../layout/Edge.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Plane from '../materials/Plane.svelte';
  import { pointed } from '../materials/pointed';
  import { resized } from '../materials/resized';
  import Shade from '../materials/Shade.svelte';
  import { waits } from '../tokens/hands';
  import Cutout from './Cutout.svelte';
  import { gone } from './gone';
  import Text from './Text.svelte';
  import Named from './Named.svelte';
  let { channels, start, now, says, step = 60, whole = false, uncut, waits: awaits, onat, onopen, children }: {
    channels: Channel[];
    /** When it begins, in minutes since midnight. */
    start: number;
    now?: number;
    /** The time as the app writes it. */
    says: (minutes: number) => string;
    /** How many minutes are between the times it writes. Each step is as wide, so a shorter one gives everything more room. */
    step?: number;
    /** Fills the screen and scrolls both ways by itself, under whatever floats over the page. What is on tomorrow goes on counting, so its `at` is over a day. It opens at `now`. */
    whole?: boolean;
    /**
     * With `whole`: every picture is there whole, and that is half an hour. What is on for longer goes on in its colours, and its picture goes along with the clock for as long as it is on. Its words stand on it.
     * The name of a line is `over` it or `beside` it. `upright` has the lines side by side, and the time goes down. With `open` one line is, and the others are low until they are pointed at. `folds` is that with the names over the lines.
     */
    uncut?: 'over' | 'beside' | 'upright' | 'open' | 'folds';
    /** With `uncut`: says when something begins, where nothing is on before it. Its name stands there, so a line is never just empty. */
    waits?: (one: Shown) => string;
    /** With `whole`: hears which minute stands beside the channels, and which at the other end. */
    onat?: (from: number, to: number) => void;
    /** Goes where the name of a line leads, in place of the browser. */
    onopen?: (href: string) => void;
    /** The `Card` for one of them. It takes this as its `picture`. */
    children: Snippet<[one: Shown, picture: Snippet]>;
  } = $props();
  const { fade, follow, scroll, share } = useMotion();
  const put = (values: Record<string, number>) => (node: HTMLElement) => { for (const [name, much] of Object.entries(values)) node.style.setProperty(name, String(much)); };
  /** by hand: half an hour, the shortest there is on most channels, is as long as a wide picture when none is cut */
  const HALF = 30;
  const down = $derived(uncut === 'upright'), opens = $derived(uncut === 'open' || uncut === 'folds'), over = $derived(uncut === 'over' || uncut === 'folds');
  /** How much of the header stands under what floats over the page: the hours, or the names when the time goes down. by hand: twice as much again under it, so it stands where the blur and the dark are still strong enough to read on */
  let stands = $state(0);
  const measure = (node: HTMLElement) => { const one = down ? node.firstElementChild as HTMLElement : node; return resized(() => { stands = 3 * one.offsetHeight; }, one); };
  const since = (minutes: number) => minutes - start;
  const long = $derived(Math.max(...channels.flatMap(({ all }) => all.map((one) => one.at + one.minutes))) - start), times = $derived(Array.from({ length: Math.ceil(long / step) }, (_, i) => start + i * step));
  let view = $state<HTMLElement>(), plane = $state<HTMLElement>(), names = $state<HTMLElement>();
  /** With `whole`: the part that is drawn, as far on as the screen and half of it on either side. The rest only has its place. */
  let from = $state(0), to = $state(0);
  const drawn = (at: number, minutes: number) => !whole || (at < to && at + minutes > from);
  /** by hand: nearer to now than a sixth of a step, the two times would stand on each other */
  const clear = (time: number) => !uncut || now === undefined || Math.abs(time - now) > step / 6;
  /** by hand: a stretch without anything has to be as long as half an hour for a name to stand in it */
  const free = (all: Shown[]) => {
    const out: { from: number; next: Shown }[] = [];
    let end = start;
    for (const one of awaits ? all.toSorted((a, b) => a.at - b.at) : []) { if (one.at - end >= HALF) out.push({ from: end, next: one }); end = Math.max(end, one.at + one.minutes); }
    return out;
  };
  /** Which line is open. At first one with something on now, and then the one that was pointed at last. */
  const isOn = ({ all }: Channel) => now !== undefined && all.some(({ at, minutes }) => at <= now && at + minutes > now);
  let opened = $state(untrack(() => Math.max(0, channels.findIndex(isOn))));
  const lead = () => (down ? (names?.offsetHeight ?? 0) : names?.offsetWidth ?? 0), minute = () => (plane ? ((down ? plane.offsetHeight : plane.offsetWidth) - lead()) / long : 1);
  const look = () => {
    if (!view) return;
    const px = minute(), at = start + (down ? view.scrollTop : view.scrollLeft) / px, wide = (down ? view.clientHeight : view.clientWidth) / px;
    from = Math.floor((at - wide / 2) / step) * step; to = Math.ceil((at + wide + wide / 2) / step) * step;
    onat?.(at, at + wide - lead() / px);
    stood = at; settle ??= setTimeout(settles, waits.pauses);
  };
  /**
   * What stands at the edge of each line, whose picture its name is cut out of: what is on there, or else the next one. A name takes on another one
   * once that has stood there for a moment, so nothing flickers by while someone scrolls far.
   */
  const locked = () => channels.map(({ all }) => { const left = all.filter((one) => one.at + one.minutes > stood); return (left.length ? left.reduce((a, b) => (b.at < a.at ? b : a)) : all.at(-1))?.art; });
  let stood = untrack(() => now ?? start), settle: ReturnType<typeof setTimeout> | undefined, looked: (string | undefined)[] = [], arts = $state.raw<(string | undefined)[]>(untrack(locked));
  function settles() {
    settle = undefined;
    const next = locked(), same = next.map((art, i) => art === looked[i]);
    looked = next;
    if (next.some((art, i) => same[i] && art !== arts[i])) arts = next.map((art, i) => (same[i] ? art : arts[i]));
    if (same.includes(false)) settle = setTimeout(settles, waits.pauses);
  }
  $effect(() => { void channels; untrack(() => { settle ??= setTimeout(settles, waits.pauses); }); });
  $effect(() => () => clearTimeout(settle));
  let stop = () => {};
  /** With `whole`: goes to a minute, so that it stands beside the channels. It glides there, or is there at once. */
  export function show(at: number, glides = true) {
    if (!view) return;
    const place = Math.max(0, since(at) * minute());
    stop();
    if (glides) stop = scroll(view, place - (down ? view.scrollTop : view.scrollLeft), () => {}, undefined, down); else { view.scrollTo({ [down ? 'top' : 'left']: place, behavior: 'instant' }); look(); }
  }
  // Its lengths are in its CSS a moment after it is there.
  onMount(() => void (whole && tick().then(() => { if (now !== undefined) show(now - step / 2, false); look(); })));
</script>

{#snippet said(time: string, quiet = false)}{#if whole && !down}<Plane><Text role="small" {quiet} counts>{time}</Text></Plane>{:else}<Text role="small" {quiet} counts>{time}</Text>{/if}{/snippet}
{#snippet clock()}{#each times.filter((time) => drawn(time, step) && clear(time)) as time (time)}<span class="hour" {@attach put({ '--begins': since(time) })}>{@render said(says(time), true)}</span>{/each}{#if now !== undefined}<span class="hour now">{@render said(says(now))}</span>{/if}{/snippet}
{#snippet named(name: string, art?: string, href?: string)}{#if art || uncut}<span><Cutout text={name} {art} {href} onclick={onopen && href ? (event) => { if (event.metaKey || event.ctrlKey) return; event.preventDefault(); onopen(href); } : undefined} /></span>{:else}<Text role="title" lines={2}>{name}</Text>{/if}{/snippet}
{#snippet dark(edge: 'top' | 'left')}<span class="dark"><Shade {edge} solid /><Shade {edge} solid /><Shade {edge} solid /></span>{/snippet}
{#snippet uncutOf({ art, minutes }: Shown, line: number)}{@const goes = minutes > HALF}<span class="picture" class:goes data-corner>
  {#if goes || opens}<Blurred {art} hides />{/if}
  {#if goes && down}<span class="deep"><Shade /></span>{:else if opens}<span class="deep comes" {@attach fade(() => opened !== line, 'push')}><Shade /></span>{/if}
  <span class="along"><img data-cover="out" src={art} alt="" draggable="false" onerror={gone} />{#if !goes || !down}<span class="foot" class:comes={opens} {@attach opens && fade(() => opened === line, 'push')}><Shade edge="bottom" /></span>{/if}</span>
</span>{/snippet}
{#snippet guide()}<div class="guide {uncut === 'folds' ? 'over open' : uncut}" class:whole class:uncut bind:this={plane} {@attach put({ '--long': long, '--step': step })} {@attach follow('--now', () => (now ?? start) - start, 'push', '')}>
  {#if !whole}<div class="hours">{@render clock()}</div>{/if}{#if down}<span></span>{/if}
  {#each channels as { name, art, href, all }, line (line)}
    <div class="channel" onfocusin={opens ? () => { opened = line; } : undefined} {@attach opens && ((node) => pointed(node, (is) => { if (is) opened = line; }))} {@attach opens && share('--open', () => opened === line, 'push')}>{#if !whole}<span class="name">{@render named(name, art, href)}</span>{/if}{#each all.filter((one) => drawn(one.at, one.minutes)) as one (one.id)}<div class="one" {@attach put({ '--begins': since(one.at), '--minutes': one.minutes })}>{#snippet picture()}{#if uncut}{@render uncutOf(one, line)}{:else}<span class="picture" data-corner><img data-cover="out" src={one.art} alt="" draggable="false" onerror={gone} /></span>{/if}{/snippet}{@render children(one, picture)}{#if uncut}<span class="words" class:goes={one.minutes > HALF}><Plane><span class="said"><Named name={one.name} line={one.line} /></span></Plane></span>{:else}<span class="says"><Named name={one.name} line={one.line} /></span>{/if}</div>{/each}{#if uncut}{#each free(all).filter(({ from, next }) => drawn(from, next.at - from)) as { from, next } (next.id)}<div class="one free" {@attach put({ '--begins': since(from), '--minutes': next.at - from })}><span class="words"><Plane><span class="said"><Text quiet lines={1}>{next.name}</Text><Text role="small" quiet lines={1}>{awaits?.(next)}</Text></span></Plane></span></div>{/each}{/if}{#if now !== undefined}<span class="line"></span>{/if}{#if whole && !down}<div class="stays" {@attach line ? undefined : (node) => { names = node; }}>{#if !over}{@render dark('left')}{/if}<span class="name">{@render named(name, uncut ? arts[line] : art, href)}</span></div>{/if}</div>
  {/each}
  <!-- After the channels, so it lies over them. -->
  {#if whole}<div class="floats">
    {#if down}<div class="head">{@render dark('left')}<div class="hours">{@render clock()}</div></div>{/if}
    <div class="strip"><Edge at="top" sliver {stands} /></div>
    {#if down}<div class="tops" bind:this={names} {@attach measure}>{#each channels as { name, href }, line (line)}<span class="name"><Plane>{@render named(name, arts[line], href)}</Plane></span>{/each}</div>
    {:else}<div class="head"><div class="hours" {@attach measure}>{@render clock()}</div></div>{/if}
  </div>{/if}
</div>{/snippet}

<svelte:window onresize={look} />

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
{#if whole}<div class="view" role="region" aria-label="Guide" tabindex="0" bind:this={view} onscroll={look}>{@render guide()}</div>{:else}{@render guide()}{/if}

<style>
  /* by hand: how wide a step is, so that half of one still has room for a name */
  .guide { --now: 0; --long: 60; --step: 60; --minute: calc(var(--size-control) * 20 / 3 / var(--step)); --names: calc(3 * var(--size-control)); --high: calc(var(--outer-card, var(--size-card)) / 2); position: relative; display: grid; gap: var(--space-gap); width: calc(var(--names) + var(--long) * var(--minute)); }
  .hours { position: relative; height: var(--size-icon); }
  .hour { --begins: 0; position: absolute; left: calc(var(--names) + var(--begins) * var(--minute)); }
  .now { left: calc(var(--names) + var(--now) * var(--minute)); translate: calc(-100% / 2); }
  .channel { position: relative; height: calc(var(--high) + var(--space-nest) + var(--size-control)); }
  .name { position: absolute; inset: 0 auto auto 0; display: flex; align-items: center; width: calc(var(--names) - var(--space-gap)); height: var(--high); }
  .one { --begins: 0; --minutes: 1; --outer-card: var(--high); position: absolute; left: calc(var(--names) + var(--begins) * var(--minute)); display: grid; gap: var(--space-nest); }
  .picture { --corner: var(--radius); --side: var(--high); position: relative; display: block; width: calc(var(--minutes) * var(--minute) - var(--space-nest)); height: var(--high); background: var(--fill-quiet); overflow: hidden; }
  .says { justify-self: start; max-width: calc(var(--minutes) * var(--minute) - var(--space-nest)); }
  /* by hand: what is long is a low strip of its picture, so it takes it from where faces are */
  .whole .picture img { object-position: center calc(100% / 4); }
  /* The name of what began a while ago goes along, so it is always there to read. */
  .whole .says { position: sticky; left: var(--names); }
  .line { position: absolute; top: calc(-1 * var(--space-tight)); left: calc(var(--names) + var(--now) * var(--minute)); height: calc(var(--high) + 2 * var(--space-tight)); width: var(--size-line); background: var(--ink); pointer-events: none; }
  /* What floats at the top and at the foot of the app lies over it, so the hours stand under that and the last line can come up over it. */
  .view { --head: calc(var(--space-edge) + var(--size-control) + var(--space-gap)); --foot: calc(var(--space-edge) + var(--size-control) + var(--space-gap)); height: 100svh; overflow: auto; overscroll-behavior: none; scrollbar-width: none; outline: none; }
  /* by hand: the same width for a name, and the edge of the screen before it */
  .whole { --names: calc(3 * var(--size-control) + var(--space-edge)); padding-block: calc(var(--head) + var(--size-icon) + var(--space-edge)) var(--foot); }
  .stays { position: sticky; left: 0; width: var(--names); height: 100%; pointer-events: none; }
  .stays .name { left: var(--space-edge); width: calc(var(--names) - var(--space-edge) - var(--space-gap)); pointer-events: auto; }
  .floats { position: absolute; inset: 0; pointer-events: none; }
  .head { position: sticky; top: 0; height: calc(var(--head) + var(--size-icon)); }
  .head .hours { position: absolute; inset: var(--head) 0 auto; }
  /* It goes on a little further than what stands on it, so that is always on the dark of it. */
  .stays .dark { position: absolute; inset: calc(-1 * var(--space-gap)) calc(-1 * var(--space-edge)) 0 0; }
  /* What scrolls up goes on under the header, out of focus, and the hours stand on that. */
  .strip { position: sticky; top: 0; left: 0; width: 100vw; height: 0; }
  .hour > :global(.coastal-plane), .tops .name > :global(.coastal-plane) { position: relative; }

  /* by hand: two thirds of a card high, so half an hour is one whole wide picture and three lines and a bit are on the screen */
  .uncut { --full: calc(var(--outer-card, var(--size-card)) * 0.67); --high: var(--full); --minute: calc((var(--high) * var(--shape-wide) + var(--space-nest)) / 30); --stays: var(--names); }
  .uncut.whole:not(.upright) { padding-top: calc(var(--head) + var(--size-icon) + var(--space-section)); }
  .uncut .channel { height: var(--high); }
  .uncut .picture { display: grid; overflow: clip; }
  .uncut .picture > :global(*), .uncut .one > :global(*) { grid-area: 1 / 1; }
  .along { position: sticky; left: var(--stays); justify-self: start; display: block; height: 100%; aspect-ratio: var(--shape-wide); max-width: 100%; }
  .uncut .along img { object-position: center; }
  /* by hand: it runs out over a third of itself, past what it is mostly of */
  .goes .along { mask-image: linear-gradient(to left, transparent, var(--canvas) calc(100% / 3)); }
  .deep, .foot { position: absolute; inset: 0; }
  .comes { opacity: 0; visibility: hidden; }
  /* They lie over the glass of a card, so they are no part of its picture. As wide as what is there whole, so they can go along with it. */
  .words { --in: var(--space-gap); --wide: calc(var(--full) * var(--shape-wide) - 2 * var(--space-gap)); position: sticky; left: calc(var(--stays) + var(--past, 0px) + var(--in)); place-self: end start; max-width: min(var(--wide), calc(var(--minutes) * var(--minute) - var(--space-nest) - var(--in) - var(--space-gap))); margin: 0 var(--space-gap) var(--space-gap) var(--in); pointer-events: none; }
  .words > :global(.coastal-plane) { position: relative; }
  .said { display: block; }
  .free { width: calc(var(--minutes) * var(--minute) - var(--space-nest)); height: var(--high); pointer-events: none; }
  /* Beside the names all is dark, and only past them it runs out. */
  .uncut .stays { background: var(--canvas); outline: var(--size-line) solid var(--canvas); }
  .uncut .stays .dark { inset: 0 calc(-1 * var(--space-edge)) 0 100%; }
  .beside.whole, .open.whole { --names: calc(4 * var(--size-control) + var(--space-edge)); --past: var(--space-gap); } /* by hand: the longest name of two words on one line */

  /* The name stands over its line, so all of the screen is for what is on. */
  .over.whole { --names: var(--space-edge); --past: 0px; --above: calc(var(--size-icon-large) + var(--space-nest)); --stays: 0px; }
  .over .channel { height: calc(var(--above) + var(--high)); }
  .over .one, .over .line { top: var(--above); }
  .over .stays { background: none; outline: none; }
  .over .stays .name { width: max-content; height: var(--size-icon-large); }

  /* A low line has its picture small and its words beside that. */
  .open .channel { --open: 0; --low: var(--height-row); --high: calc(var(--low) + var(--open) * (var(--full) - var(--low))); }
  .open:not(.over) { gap: var(--space-nest); }
  .open .words { --in: calc((1 - var(--open)) * (var(--high) * var(--shape-wide) + var(--space-nest)) + var(--space-gap) * var(--open)); margin-bottom: calc(var(--space-gap) - (1 - var(--open)) * var(--space-tight)); }

  /* The time goes down, so a day is as easy to go along as any page. The first column is for the hours. */
  .upright.whole { --names: calc(var(--head) + var(--size-icon-large) + var(--space-nest)); --beside: calc(var(--size-control) + var(--space-edge) + var(--space-gap)); --column: calc(var(--full) * var(--shape-wide)); grid-template: 100% / var(--beside); grid-auto-flow: column; grid-auto-columns: var(--column); gap: var(--space-nest); width: max-content; height: calc(var(--names) + var(--long) * var(--minute)); padding: 0; }
  /* by hand: half an hour is as high as a wide picture */
  .upright.whole { --minute: calc((var(--full) + var(--space-nest)) / 30); }
  .upright .channel { height: 100%; }
  .upright .one { left: 0; top: calc(var(--names) + var(--begins) * var(--minute)); }
  .upright .picture { width: var(--column); height: calc(var(--minutes) * var(--minute) - var(--space-nest)); }
  .upright .along { left: auto; top: var(--names); width: 100%; height: var(--full); }
  .upright .goes .along { height: calc(var(--full) + var(--size-control) + var(--space-gap)); max-height: 100%; mask-image: none; }
  /* by hand: it runs out over a third of itself, downwards here */
  .upright .goes .along img { height: var(--full); mask-image: linear-gradient(to top, transparent, var(--canvas) calc(100% / 3)); }
  .upright .words { left: auto; max-width: calc(var(--column) - 2 * var(--space-gap)); }
  .upright .words.goes { top: calc(var(--names) + var(--full)); align-self: start; margin-top: var(--full); }
  .upright .line { left: calc(-1 * var(--space-tight)); top: calc(var(--names) + var(--now) * var(--minute)); width: calc(var(--column) + 2 * var(--space-tight)); height: var(--size-line); }
  .upright .floats { display: grid; }
  .upright .floats > * { grid-area: 1 / 1; }
  .upright .head { top: auto; left: 0; width: var(--beside); height: 100%; }
  .upright .head .hours { inset: 0; height: auto; }
  .upright .head .dark { position: absolute; inset: 0 calc(-1 * var(--space-edge)) 0 100%; }
  .upright .hour { left: var(--space-edge); top: calc(var(--names) + var(--begins) * var(--minute)); }
  .upright .now { top: calc(var(--names) + var(--now) * var(--minute)); translate: 0 calc(-100% / 2); }
  .tops { position: sticky; top: 0; display: grid; grid-auto-flow: column; grid-auto-columns: var(--column); gap: var(--space-nest); align-items: end; height: calc(var(--names) - var(--space-nest)); margin-inline-start: calc(var(--beside) + var(--space-nest)); }
  .tops .name { position: static; width: auto; height: var(--size-icon-large); pointer-events: auto; }
</style>
