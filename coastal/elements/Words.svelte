<!--
  A few words that change where they stand, like how much is left. Only for something short: a badge, a number, a state.
  What it stands in takes the next size along with it, the way glass does.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { outOfFocus, springClock, useLink, useMotion } from '../materials/linked.svelte';
  import { resized } from '../materials/resized';
  import { together } from '../materials/together';
  import { motions, type MotionName } from '../tokens/motion';
  import Text from './Text.svelte';
  import { counting, ends, falls, shared, type Stays, type WordsBy } from './words';
  let { text, by = 'mix', role = 'body' }: {
    text: string;
    /** How they give way. See `elements/words.ts`. */
    by?: WordsBy;
    role?: 'title' | 'body' | 'small';
  } = $props();
  const link = useLink(), motion = useMotion();
  /** What stands there, and on the way also what stood there before. Letters are only apart while they move. */
  let now = $state(untrack(() => text)), before = $state<string>(), size = $state.raw<{ wide: number; high: number }>();
  let old = $state<HTMLElement>(), next = $state<HTMLElement>();
  const apart = $derived(before !== undefined);

  const measure: Attachment<HTMLElement> = (node) => {
    // To the part of a px, or the last letter would touch the end. Not the box on the screen, which a press stretches.
    const read = () => { const box = getComputedStyle(node.querySelector('.text')!), wide = parseFloat(box.width) || 0, high = parseFloat(box.height) || 0; if (wide !== size?.wide || high !== size.high) size = { wide, high }; };
    const leave = together(node, read), stop = resized(read, node);
    return () => { leave(); stop(); };
  };

  // One change at a time. Whatever comes in between waits for its turn, and only the last one gets it.
  $effect.pre(() => {
    if (text === now || before !== undefined) return;
    if (!link.still) before = now;
    now = text;
  });

  type Part = { on: MotionName; wait: number; write: (share: number) => void };
  const within = (share: number) => Math.min(1, Math.max(0, share));
  $effect(() => {
    if (before === undefined || !old || !next) return;
    const from = before, to = now, left = old, came = next;
    return untrack(() => {
      const parts = plan(from, to, left, came), clocks = parts.map(({ on }) => { const clock = springClock(on); clock.to(1, came); return clock; });
      parts.forEach(({ write }) => write(0));
      let passed = 0;
      return link.run((dt) => {
        passed += dt;
        let on = false;
        parts.forEach(({ wait, write }, i) => {
          if (passed < wait) { on = true; return; }
          if (clocks[i]!.step(Math.min(dt, passed - wait))) on = true;
          write(clocks[i]!.value);
        });
        if (!on) before = undefined;
        return on;
      });
    });
  });

  function plan(from: string, to: string, left: HTMLElement, came: HTMLElement): Part[] {
    const line = size!.high, way = falls(from, to) ? -1 : 1;
    const olds = [...left.querySelectorAll<HTMLElement>('.letter')], news = [...came.querySelectorAll<HTMLElement>('.letter')];
    const blur = (node: HTMLElement, comes: boolean) => (share: number) => { const here = comes ? share : 1 - share; node.style.opacity = within(here).toFixed(3); node.style.filter = outOfFocus(here); };
    const moves = (node: HTMLElement, comes: boolean) => (share: number) => { node.style.translate = `0 ${((comes ? 1 - share : -share) * way * line).toFixed(2)}px`; node.style.opacity = within(comes ? share : 1 - share).toFixed(3); };
    const whole = (write: typeof blur, on: MotionName): Part[] => [{ on, wait: 0, write: write(left.querySelector<HTMLElement>('.text')!, false) }, { on, wait: 0, write: write(came.querySelector<HTMLElement>('.text')!, true) }];

    // However many there are, the last one sets off soon after the first. by hand: six steps later
    const step = (all: number) => Math.min(1, 6 / all) * motions.carry.step / 1000;
    /** What rolls by fades out above and below its line. */
    const rolling = () => { for (const node of [left, came]) node.dataset.rolls = ''; };
    const says = by === 'count' ? counting(from, to) : undefined;
    if (says) {
      left.style.opacity = '0';
      // The letters step out for one text that says every number on the way.
      const line = document.createTextNode(from), box = came.querySelector('.text')!;
      news.forEach((node) => (node.style.display = 'none'));
      box.append(line);
      return [{ on: 'refocus', wait: 0, write: (share) => { line.data = says(share); if (share === 1) { line.remove(); news.forEach((node) => node.style.removeProperty('display')); } } }];
    }
    if (by === 'slide') { rolling(); return whole(moves, 'push'); }
    if (by === 'wipe') return whole((node, comes) => (share) => { node.style.setProperty('--past', within(share).toFixed(4)); node.dataset.wipe = comes ? 'comes' : 'goes'; }, 'push');
    if (by === 'focus' || by === 'count') return whole(blur, 'push');

    // The rest goes letter by letter.
    if (by === 'crisp') {
      // Sharp letters over each other cannot be read, so one is gone before the other is there.
      const each = step(Math.max(olds.length, news.length)), shown = (node: HTMLElement, of: (share: number) => number) => (share: number) => { node.style.opacity = within(of(share)).toFixed(3); };
      return [...olds.map((node, i): Part => ({ on: 'push', wait: each * i, write: shown(node, (share) => 1 - 2 * share) })), ...news.map((node, i): Part => ({ on: 'push', wait: each * i, write: shown(node, (share) => 2 * share - 1) }))];
    }
    const alike = ends(from, to), rolls = by === 'roll' || (by === 'mix' && digits(from, to, alike));
    const stays: Stays = by === 'letters' ? [] : by === 'keep' ? shared(from, to) : by === 'mix' && !rolls && alike.length < 2 ? [] : alike;
    if (rolls) rolling();
    const at = (node: HTMLElement) => node.getBoundingClientRect().left - node.parentElement!.getBoundingClientRect().left;
    const parts: Part[] = [];
    const kept = new Map(stays.map(([a, b]) => [b, a])), gone = new Set(stays.map(([a]) => a));
    for (const [b, a] of kept) {
      const far = at(olds[a]!) - at(news[b]!), node = news[b]!;
      olds[a]!.style.opacity = '0';
      parts.push({ on: 'push', wait: 0, write: (share) => { node.style.translate = `${(far * (1 - share)).toFixed(2)}px 0`; } });
    }
    const write = rolls ? moves : blur, on = rolls ? 'push' : 'refocus';
    // What leaves goes at once, so nothing is left behind outside of glass that gets shorter.
    olds.filter((_, i) => !gone.has(i)).forEach((node, i, { length }) => parts.push({ on: 'push', wait: by === 'letters' ? step(length) * i : 0, write: write(node, false) }));
    news.filter((_, i) => !kept.has(i)).forEach((node, i, { length }) => parts.push({ on, wait: step(length) * i, write: write(node, true) }));
    return parts;
  }
  /** Only a number is different. */
  const digits = (from: string, to: string, stays: Stays) => { const a = new Set(stays.map(([at]) => at)), b = new Set(stays.map(([, at]) => at)); return [...from].every((one, i) => a.has(i) || /[\d.]/.test(one)) && [...to].every((one, i) => b.has(i) || /[\d.]/.test(one)); };
</script>

<!-- `beside`: the glass that takes the next size does not stretch them, or letters that stay would not meet. -->
{#snippet letters(all: string)}{#each all as one, i (i)}<span class="letter">{one}</span>{/each}{/snippet}

<span class="words" class:apart {@attach motion.size(() => size)}>
  {#if before !== undefined}{#key before}<span class="line" data-stands="beside" aria-hidden="true" bind:this={old}><span class="window"><Text {role} counts>{@render letters(before)}</Text></span></span>{/key}{/if}
  {#key apart}<span class="line" data-stands="beside" bind:this={next} {@attach measure}><span class="window"><Text {role} counts>{#if apart}{@render letters(now)}{:else}{now}{/if}</Text></span></span>{/key}
</span>

<style>
  .words { --wide: 0px; --high: 0px; position: relative; display: block; width: var(--wide); height: var(--high); }
  /* Glass that gets shorter leaves nothing standing outside of it. */
  .apart { clip-path: inset(calc(-1 * var(--space-gap)) calc(-1 * var(--space-nest))); }
  /* Letters are measured one by one on the way, so they stand no closer to each other when they are still. */
  .line { position: absolute; inset: 0 auto auto 0; display: block; width: max-content; white-space: pre; transform-origin: 0 0; }
  .window > :global(.text) { font-kerning: none; font-variant-ligatures: none; }
  .letter { display: inline-block; white-space: pre; }
  .window { display: block; }
  .line:global([data-rolls]) > .window { --soft: var(--space-tight); margin-block: calc(-1 * var(--soft)); padding-block: var(--soft); mask-image: linear-gradient(transparent, var(--canvas) var(--soft), var(--canvas) calc(100% - var(--soft)), transparent); mask-repeat: repeat-x; mask-clip: no-clip; }
  .line :global([data-wipe]) { --past: 0; --soft: var(--space-gap); --edge: calc(var(--past) * (100% + var(--soft))); }
  .line :global([data-wipe='comes']) { mask-image: linear-gradient(to right, var(--canvas) calc(var(--edge) - var(--soft)), transparent var(--edge)); }
  .line :global([data-wipe='goes']) { mask-image: linear-gradient(to right, transparent calc(var(--edge) - var(--soft)), var(--canvas) var(--edge)); }
</style>
