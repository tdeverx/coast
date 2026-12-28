<!-- What is on tonight, as a guide: a line for each network, everything as long as it takes, and now as a line through each.
  Or `whole`: the same from edge to edge of the screen, and it scrolls both ways by itself. The channels then stay at the left and the hours at the top. -->
<script module lang="ts">
  /** Things on at the same time need a line each, and those may have the same name. `at` and `minutes` in minutes, `at` since midnight. */
  export type Shown = { id: string; name: string; line?: string; art: string; at: number; minutes: number };
  /** With `art` its name is cut out of that, and with `href` it leads there. */
  export type Channel = { name: string; art?: string; href?: string; all: Shown[] };
</script>
<script lang="ts">
  import { onMount, tick, type Snippet } from 'svelte';
  import Blurred from '../materials/Blurred.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Shade from '../materials/Shade.svelte';
  import Cutout from './Cutout.svelte';
  import { gone } from './gone';
  import Text from './Text.svelte';
  import Named from './Named.svelte';
  let { channels, start, now, says, step = 60, whole = false, uncut = false, onat, onopen, children }: {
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
    /** Every picture is there whole, as wide as any wide card, and that is half an hour. What is on for longer begins with it, and goes on in its colours after that. Its name stands in the foot of its `Card`, so that takes `caption="inside"` and `tells`, and the name of a line stands over it, as over any row. */
    uncut?: boolean;
    /** With `whole`: hears which minute stands beside the channels, and which at the other end. */
    onat?: (from: number, to: number) => void;
    /** Goes where the name of a line leads, in place of the browser. */
    onopen?: (href: string) => void;
    /** The `Card` for one of them. It takes this as its `picture`. */
    children: Snippet<[one: Shown, picture: Snippet]>;
  } = $props();
  const { follow, scroll } = useMotion();
  const put = (values: Record<string, number>) => (node: HTMLElement) => { for (const [name, much] of Object.entries(values)) node.style.setProperty(name, String(much)); };
  /** by hand: half an hour, the shortest there is on most channels, is as wide as a wide card when no picture is cut */
  const HALF = 30;
  const since = (minutes: number) => minutes - start;
  const long = $derived(Math.max(...channels.flatMap(({ all }) => all.map((one) => one.at + one.minutes))) - start), times = $derived(Array.from({ length: Math.ceil(long / step) }, (_, i) => start + i * step));
  let view = $state<HTMLElement>(), plane = $state<HTMLElement>(), names = $state<HTMLElement>();
  /** With `whole`: the part that is drawn, as far on as the screen and half of it on either side. The rest only has its place. */
  let from = $state(0), to = $state(0);
  const drawn = (at: number, minutes: number) => !whole || (at < to && at + minutes > from);
  /** by hand: nearer to now than a sixth of a step, the two times would stand on each other */
  const clear = (time: number) => now === undefined || Math.abs(time - now) > step / 6;
  const lead = () => names?.offsetWidth ?? 0, minute = () => (plane ? (plane.offsetWidth - lead()) / long : 1);
  const look = () => {
    if (!view) return;
    const px = minute(), at = start + view.scrollLeft / px, wide = view.clientWidth / px;
    from = Math.floor((at - wide / 2) / step) * step; to = Math.ceil((at + wide + wide / 2) / step) * step;
    onat?.(at, at + wide - lead() / px);
  };
  let stop = () => {};
  /** With `whole`: goes to a minute, so that it stands beside the channels. It glides there, or is there at once. */
  export function show(at: number, glides = true) {
    if (!view) return;
    const left = Math.max(0, since(at) * minute());
    stop();
    if (glides) stop = scroll(view, left - view.scrollLeft, () => {}); else { view.scrollTo({ left, behavior: 'instant' }); look(); }
  }
  // Its lengths are in its CSS a moment after it is there.
  onMount(() => void (whole && tick().then(() => { if (now !== undefined) show(now - step / 2, false); look(); })));
</script>

{#snippet clock()}{#each times.filter((time) => drawn(time, step) && clear(time)) as time (time)}<span class="hour" {@attach put({ '--begins': since(time) })}><Text role="small" quiet counts>{says(time)}</Text></span>{/each}{#if now !== undefined}<span class="hour now"><Text role="small" counts>{says(now)}</Text></span>{/if}{/snippet}
{#snippet named(name: string, art?: string, href?: string)}{#if art}<span><Cutout text={name} {art} {href} onclick={onopen && href ? (event) => { if (event.metaKey || event.ctrlKey) return; event.preventDefault(); onopen(href); } : undefined} /></span>{:else}<Text role="title" lines={2}>{name}</Text>{/if}{/snippet}
{#snippet dark(edge: 'top' | 'left')}<span class="dark"><Shade {edge} solid /><Shade {edge} solid /><Shade {edge} solid /></span>{/snippet}
{#snippet guide()}<div class="guide" class:whole class:uncut bind:this={plane} {@attach put({ '--long': long, '--step': step })} {@attach follow('--now', () => (now ?? start) - start, 'push', '')}>
  {#if !whole}<div class="hours">{@render clock()}</div>{/if}
  {#each channels as { name, art, href, all }, line (line)}
    <div class="channel">{#if !whole}<span class="name">{@render named(name, art, href)}</span>{/if}{#each all.filter((one) => drawn(one.at, one.minutes)) as one (one.id)}<div class="one" {@attach put({ '--begins': since(one.at), '--minutes': one.minutes })}>{#snippet picture()}<span class="picture" class:long={uncut && one.minutes > HALF} data-corner>{#if uncut && one.minutes > HALF}<Blurred art={one.art} hides />{/if}<img data-cover="out" src={one.art} alt="" draggable="false" onerror={gone} /></span>{/snippet}{@render children(one, picture)}{#if !uncut}<span class="says"><Named name={one.name} line={one.line} /></span>{/if}</div>{/each}{#if now !== undefined}<span class="line"></span>{/if}{#if whole}<div class="stays" {@attach line ? undefined : (node) => { names = node; }}>{@render dark('left')}<span class="name">{@render named(name, art, href)}</span></div>{/if}</div>
  {/each}
  <!-- After the channels, so it lies over them. -->
  {#if whole}<div class="over"><div class="head">{@render dark('top')}<div class="hours">{@render clock()}</div></div></div>{/if}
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
  /* by hand: two thirds of a card high, so half an hour is as wide as it is anywhere in a guide, and exactly one wide picture. A shorter thing shows the middle of its own. */
  .uncut { --names: 0px; --high: calc(var(--outer-card, var(--size-card)) * 0.67); --minute: calc((var(--high) * var(--shape-wide) + var(--space-nest)) / 30); --over: calc(var(--size-icon-large) + var(--space-nest)); gap: var(--space-gap); }
  .uncut .channel { height: calc(var(--over) + var(--high)); }
  .uncut .name { position: sticky; left: 0; width: max-content; height: var(--size-icon-large); }
  .uncut .one { top: var(--over); }
  .long img { position: absolute; inset: 0 auto 0 0; width: auto; aspect-ratio: var(--shape-wide); mask-image: linear-gradient(to left, transparent, var(--canvas) calc(100% / 3)); } /* by hand: it runs out over a third of itself, past what it is mostly of */
  .line { position: absolute; top: calc(-1 * var(--space-tight)); left: calc(var(--names) + var(--now) * var(--minute)); height: calc(var(--high) + 2 * var(--space-tight)); width: var(--size-line); background: var(--ink); pointer-events: none; }
  .uncut .line { top: calc(var(--over) - var(--space-tight)); }
  /* What floats at the top and at the foot of the app lies over it, so the hours stand under that and the last line can come up over it. */
  .view { --head: calc(var(--space-edge) + var(--size-control) + var(--space-gap)); --foot: calc(var(--space-edge) + var(--size-control) + var(--space-gap)); height: 100svh; overflow: auto; overscroll-behavior: none; scrollbar-width: none; outline: none; }
  /* by hand: the same width for a name, and the edge of the screen before it */
  .whole { --names: calc(3 * var(--size-control) + var(--space-edge)); padding-block: calc(var(--head) + var(--size-icon) + var(--space-edge)) var(--foot); }
  .stays { position: sticky; left: 0; width: var(--names); height: 100%; pointer-events: none; }
  .stays .name { left: var(--space-edge); width: calc(var(--names) - var(--space-edge) - var(--space-gap)); pointer-events: auto; }
  .over { position: absolute; inset: 0; pointer-events: none; }
  .head { position: sticky; top: 0; height: calc(var(--head) + var(--size-icon)); }
  .head .hours { position: absolute; inset: var(--head) 0 auto; }
  /* It goes on a little further than what stands on it, so that is always on the dark of it. */
  .stays .dark { position: absolute; inset: calc(-1 * var(--space-gap)) calc(-1 * var(--space-edge)) 0 0; }
  /* The hours are small, so all behind them is dark, and only under them it runs out. */
  .head { background: var(--canvas); }
  .head .dark { position: absolute; inset: 100% 0 calc(-1 * var(--space-edge)); }
</style>
