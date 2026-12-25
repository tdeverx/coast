<!-- How much there was of something, bar by bar, and each is made of the pictures of what it was. Or all are cut from one picture. A bar that has no picture is in the ink. -->
<script lang="ts">
  import Text from '../elements/Text.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import type { Bar } from './data';
  let { bars, on, art, most }: {
    bars: Bar[];
    /** The one that is chosen. The others step back. */
    on?: number;
    /** The one picture they are cut from, in place of their own. */
    art?: string;
    /** What the highest there could be stands for, so it stays put while they change. */
    most?: number;
  } = $props();
  const { follow } = useMotion();
  // by hand: more bars than two weeks are too thin for a gap between them
  const top = $derived(most ?? Math.max(1, ...bars.map(({ value }) => value))), fine = $derived(bars.length > 14), some = $derived(bars.some(({ at }) => at === on));
</script>

<span class="bars" class:fine class:one={!!art} style:--many={bars.length}>{#each bars as bar, i (i)}
  <span class="bar" data-i={bar.at} style:--i={i}>
    <span class="body" data-corner class:none={!bar.value} class:ink={!art && !bar.parts?.length && !!bar.value} class:back={some ? bar.at !== on : bar.ahead} {@attach follow('--share', () => Math.min(1, bar.value / top), 'push', '')}>
      {#if art}{#if bar.value}<img src={art} alt="" draggable="false" />{/if}{:else}{#each bar.parts ?? [] as part, i (i)}<span class="part" style:--of={part.value}><img src={part.art} alt="" draggable="false" /></span>{/each}{/if}
    </span>
    {#if bar.label}<Text role="small" quiet={bar.at !== on}>{bar.label}</Text>{/if}
  </span>
{/each}</span>

<style>
  .bars { --many: 1; --between: var(--space-tight); position: absolute; inset: 0; display: flex; }
  .fine { --between: var(--size-line); }
  /* The gap is part of what is pointed at, so nothing flickers on the way from one to the next. */
  .bar { --i: 0; position: relative; display: flex; flex: 1 1 0; flex-direction: column; justify-content: flex-end; gap: var(--space-tight); min-width: 0; padding-inline: calc(var(--between) / 2); text-align: center; }
  .bar:first-child { padding-inline-start: 0; }
  .bar:last-child { padding-inline-end: 0; }
  .body { --share: 0; --corner: var(--outer-corner, var(--radius)); --side: var(--size-control); position: relative; display: flex; flex-direction: column; gap: var(--space-tight); flex: 0 1 calc(var(--share) * 100%); min-height: var(--space-nest); overflow: clip; }
  .fine .body { --corner: var(--space-tight); min-height: var(--space-tight); }
  /* A day with nothing on is still a day. */
  .none { min-height: var(--size-line); background: var(--fill-quiet); }
  .ink { background: var(--ink); }
  .part { --of: 1; position: relative; flex: var(--of) 1 0; min-height: 0; overflow: clip; }
  img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }
  .one img { inset: auto auto 0 calc(-100cqw * var(--i) / var(--many)); width: 100cqw; height: 100cqh; max-width: none; }
  .body::after { content: ''; position: absolute; inset: 0; background: transparent; transition: background var(--motion); }
  .back::after { background: var(--fill-shade); }
</style>
