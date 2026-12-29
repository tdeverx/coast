<!-- Concept piece, not in the kit: 7 with a lot of people. A bar for each part of the episode, as high as much was said there, so it never gets wider or fuller. Only friends have a face on it. Pointed at, a part shows one of its comments, and a press opens all of that part. -->
<script lang="ts">
  import { Avatar, Bubble, Group, Heads, Swap, Text } from '../../../coastal';
  import { pointed } from '../../../coastal/materials/pointed';
  import { line, MINUTES, type Comment } from '../said';
  let { friends, others, many, onclick }: { friends: Comment[]; /** One to show for a part no friend said anything in. */ others: Comment[]; /** How much was said in each part. */ many: number[]; onclick: (part: Comment[]) => void } = $props();
  const long = $derived(MINUTES / many.length), top = $derived(Math.max(...many));
  const parts = $derived(many.map((count, i) => {
    const near = friends.filter(({ at }) => Math.floor(at / long) === i);
    return { i, count, near, from: Math.round(i * long), first: near[0] ?? { ...others[i % others.length]!, id: `o${i}`, at: i * long } };
  }));
  /** What opens beside it. Here it is only a few of them. */
  const near = (i: number) => [parts[i]!.first, ...[1, 2, 3].map((n) => ({ ...others[(i + n) % others.length]!, id: `m${i}-${n}` }))];
  let at = $state(19);
  const one = $derived(parts[at]!);
</script>

<div class="all">
  <div class="over" style:--at={(at + 0.5) / many.length}><Swap id={one.first.id} what={one}>{#snippet children(now)}<Group down><Bubble line={line(now.first)} lines={2} onclick={() => onclick(near(now.i))} /></Group>{/snippet}</Swap></div>
  <div class="parts">{#each parts as part (part.i)}
    <button type="button" aria-label={`Minute ${part.from}, ${part.count} comments`} aria-pressed={part.i === at} onclick={() => { at = part.i; onclick(near(part.i)); }} {@attach (node) => pointed(node, (is) => { if (is) at = part.i; })}>
      {#if part.near.length}<span class="who">{#if part.near.length > 1}<Heads faces={part.near.map(({ from }) => from)} small />{:else}<Avatar {...part.near[0]!.from} />{/if}</span>{/if}
      <span class="bar" style:--much={part.count / top}></span>
    </button>
  {/each}</div>
</div>
<div class="under"><Text quiet counts>Minute {one.from}, {one.count} {one.count === 1 ? 'comment' : 'comments'}</Text></div>

<style>
  .all { --high: calc(1.5 * var(--size-control)); position: relative; width: 100%; padding-top: var(--height-row); }
  .over { position: absolute; bottom: calc(100% - var(--height-row)); left: calc(var(--at) * (100% - var(--size-panel))); width: var(--size-panel); container-type: inline-size; }
  .parts { display: flex; align-items: end; gap: var(--space-tight); }
  button { --outer-height: var(--size-control-small); flex: 1; min-width: 0; display: grid; justify-items: center; align-content: end; gap: var(--space-tight); height: calc(var(--high) + var(--size-control)); padding: 0; border: 0; background: none; cursor: pointer; }
  .who { display: grid; width: 0; justify-content: center; }
  .bar { width: 100%; height: calc(var(--space-tight) + var(--much) * var(--high)); border-radius: var(--radius-round); background: var(--fill-ahead); transition: background var(--motion); }
  button[aria-pressed='true'] .bar { background: var(--ink); }
  .under { padding-top: var(--space-nest); }
</style>
