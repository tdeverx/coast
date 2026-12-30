<!--
  A few words that change where they stand, like how much is left. Only for something short: a badge, a number, a state.
  A number turns like a counter, past every one between. Anything else goes out of focus, like all that stands in glass.
  What it stands in takes the next size along with it, the way glass does.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { blurring } from '../materials/blurring';
  import { outOfFocus, springClock, useLink, useMotion } from '../materials/linked.svelte';
  import { resized } from '../materials/resized';
  import { together } from '../materials/together';
  import type { MotionName } from '../tokens/motion';
  import Text from './Text.svelte';
  import { falls, slots } from './changing';
  let { text, role = 'body' }: {
    text: string;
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
    const [old, next] = [left, came].map((line) => line.querySelector<HTMLElement>('.text')!) as [HTMLElement, HTMLElement], places = slots(from, to);
    if (!places) {
      const blur = (node: HTMLElement, comes: boolean): Part => ({ on: 'push', wait: 0, write: (share) => { const here = comes ? share : 1 - share; node.style.opacity = within(here).toFixed(3); blurring(node, outOfFocus(here)); } });
      return [blur(old, false), blur(next, true)];
    }
    // The letters step out for a reel in each place, until everything stands where it should.
    const high = size!.high, widths = (node: HTMLElement) => [...node.querySelectorAll<HTMLElement>('.letter')].map((letter) => parseFloat(getComputedStyle(letter).width) || 0);
    const olds = widths(old), news = widths(next), all = document.createElement('span');
    left.style.opacity = '0';
    came.dataset.counts = '';
    all.dataset.reels = '';
    const reels = places.map(({ from, to, reel }) => {
      const node = document.createElement('span');
      for (const one of reel) { const letter = document.createElement('span'); letter.textContent = one || ' '; letter.style.height = `${high}px`; node.append(letter); }
      all.append(node);
      return { node, steps: reel.length - 1, had: from === undefined ? 0 : olds[from]!, has: to === undefined ? 0 : news[to]! };
    });
    next.append(all);
    // Down for less: what comes then follows from above.
    const less = falls(from, to) ? -1 : 1;
    if (less < 0) for (const { node } of reels) { node.append(...[...node.children].reverse()); }
    return [{ on: 'refocus', wait: 0, write: (share) => {
      const here = within(share);
      let along = 0;
      for (const { node, steps, had, has } of reels) {
        // A place that is new makes room for itself first, one that leaves gives it up last, so no two digits ever meet.
        const there = !had ? within(2 * here) : !has ? within(2 * here - 1) : here;
        node.style.transform = `translate(${along.toFixed(2)}px, ${(-high * (less < 0 ? steps * (1 - here) : steps * here)).toFixed(2)}px)`;
        node.style.opacity = (!had ? there : !has ? 1 - there : 1).toFixed(3);
        along += had + (has - had) * there;
      }
      if (share === 1) { all.remove(); delete came.dataset.counts; }
    } }];
  }
</script>

<!-- `beside`: the glass that takes the next size does not stretch them, or letters that stay would not meet. -->
{#snippet letters(all: string)}{#each all as one, i (i)}<span class="letter">{one}</span>{/each}{/snippet}

<span class="changing" class:apart {@attach motion.size(() => size)}>
  {#if before !== undefined}{#key before}<span class="line" data-stands="beside" aria-hidden="true" bind:this={old}><span class="window"><Text {role} counts>{@render letters(before)}</Text></span></span>{/key}{/if}
  {#key apart}<span class="line" data-stands="beside" bind:this={next} {@attach measure}><span class="window"><Text {role} counts>{#if apart}{@render letters(now)}{:else}{now}{/if}</Text></span></span>{/key}
</span>

<style>
  .changing { --own-wide: 0px; --own-high: 0px; position: relative; display: block; width: var(--own-wide); height: var(--own-high); }
  /* Glass that gets shorter leaves nothing standing outside of it. */
  .apart { clip-path: inset(calc(-1 * var(--space-gap)) calc(-1 * var(--space-nest))); }
  /* Letters are measured one by one on the way, so they stand no closer to each other when they are still. */
  .line { position: absolute; inset: 0 auto auto 0; display: block; width: max-content; white-space: pre; transform-origin: 0 0; }
  .window > :global(.text) { font-kerning: none; font-variant-ligatures: none; }
  .letter { display: inline-block; white-space: pre; }
  .window { display: block; }
  /* What turns fades out above and below its line. */
  .line:global([data-counts]) > .window { clip-path: inset(0 calc(-1 * var(--space-gap))); --soft: var(--space-tight); margin-block: calc(-1 * var(--soft)); padding-block: var(--soft); mask-image: linear-gradient(transparent, var(--canvas) var(--soft), var(--canvas) calc(100% - var(--soft)), transparent); mask-repeat: repeat-x; mask-clip: no-clip; }
  .line:global([data-counts]) .letter { visibility: hidden; }
  .window > :global(.text) { position: relative; }
  .line :global([data-reels] > span) { position: absolute; inset: 0 auto auto 0; will-change: transform; }
  .line :global([data-reels] > span > span) { display: block; white-space: pre; }
</style>
