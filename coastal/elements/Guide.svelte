<!-- What is on tonight, as a guide: a line for each network, everything as long as it takes, and now as a line through each. -->
<script module lang="ts">
  /** Things on at the same time need a line each, and those may have the same name. `at` and `minutes` in minutes, `at` since midnight. */
  export type Shown = { id: string; name: string; line?: string; art: string; at: number; minutes: number };
  /** With `art` its name is cut out of that, and with `href` it leads there. */
  export type Channel = { name: string; art?: string; href?: string; all: Shown[] };
</script>
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Cutout from './Cutout.svelte';
  import { gone } from './gone';
  import Text from './Text.svelte';
  let { channels, start, now, says, onopen, children }: {
    channels: Channel[];
    /** When it begins, in minutes since midnight. */
    start: number;
    now?: number;
    /** The time as the app writes it. */
    says: (minutes: number) => string;
    /** Goes where the name of a line leads, in place of the browser. */
    onopen?: (href: string) => void;
    /** The `Card` for one of them. It takes this as its `picture`. */
    children: Snippet<[one: Shown, picture: Snippet]>;
  } = $props();
  const { follow } = useMotion();
  const put = (values: Record<string, number>) => (node: HTMLElement) => { for (const [name, much] of Object.entries(values)) node.style.setProperty(name, String(much)); };
  const since = (minutes: number) => minutes - start;
  const long = $derived(Math.max(...channels.flatMap(({ all }) => all.map((one) => one.at + one.minutes))) - start), hours = $derived(Array.from({ length: Math.ceil(long / 60) }, (_, i) => start + i * 60)); // by hand: an hour
</script>

<div class="guide" {@attach put({ '--long': long })} {@attach follow('--now', () => (now ?? start) - start, 'push', '')}>
  <div class="hours">{#each hours as hour (hour)}<span class="hour" {@attach put({ '--begins': since(hour) })}><Text role="small" quiet counts>{says(hour)}</Text></span>{/each}{#if now !== undefined}<span class="hour now"><Text role="small" counts>{says(now)}</Text></span>{/if}</div>
  {#each channels as { name, art, href, all }, line (line)}
    <div class="channel"><span class="name">{#if art}<span><Cutout text={name} {art} {href} onclick={onopen && href ? (event) => { if (event.metaKey || event.ctrlKey) return; event.preventDefault(); onopen(href); } : undefined} /></span>{:else}<Text role="title" lines={2}>{name}</Text>{/if}</span>{#each all as one (one.id)}<div class="one" {@attach put({ '--begins': since(one.at), '--minutes': one.minutes })}>{#snippet picture()}<span class="picture" data-corner><img src={one.art} alt="" draggable="false" onerror={gone} /></span>{/snippet}{@render children(one, picture)}<span class="words"><Text lines={1}>{one.name}</Text>{#if one.line}<Text role="small" quiet lines={1}>{one.line}</Text>{/if}</span></div>{/each}{#if now !== undefined}<span class="line"></span>{/if}</div>
  {/each}
</div>

<style>
  /* by hand: how long a minute is, so that half an hour still has room for a name */
  .guide { --now: 0; --long: 60; --minute: calc(var(--size-control) / 9); --names: calc(3 * var(--size-control)); --high: calc(var(--outer-card, var(--size-card)) / 2); position: relative; display: grid; gap: var(--space-gap); width: calc(var(--names) + var(--long) * var(--minute)); }
  .hours { position: relative; height: var(--size-icon); }
  .hour { --begins: 0; position: absolute; left: calc(var(--names) + var(--begins) * var(--minute)); }
  .now { left: calc(var(--names) + var(--now) * var(--minute)); translate: calc(-100% / 2); }
  .channel { position: relative; height: calc(var(--high) + var(--space-nest) + var(--size-control)); }
  .name { position: absolute; inset: 0 auto auto 0; display: flex; align-items: center; width: calc(var(--names) - var(--space-gap)); height: var(--high); }
  .one { --begins: 0; --minutes: 1; --outer-card: var(--high); position: absolute; left: calc(var(--names) + var(--begins) * var(--minute)); display: grid; gap: var(--space-nest); }
  .picture { --corner: var(--radius); --side: var(--high); position: relative; display: block; width: calc(var(--minutes) * var(--minute) - var(--space-nest)); height: var(--high); background: var(--fill-quiet); overflow: hidden; }
  img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }
  .words { display: grid; width: 0; min-width: 100%; }
  .line { position: absolute; top: calc(-1 * var(--space-tight)); left: calc(var(--names) + var(--now) * var(--minute)); height: calc(var(--high) + 2 * var(--space-tight)); width: var(--size-line); background: var(--ink); pointer-events: none; }
</style>
