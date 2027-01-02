<!-- 15. A road with a stop for every episode, or every movie of the collection. You just moved one stop on, and the next one is lit. The stars go on the stop you left. -->
<script module lang="ts">
  export const idea = { group: 'What comes next', name: 'The road', says: 'A stop for every episode or movie. You just moved one on, the next is lit, your stars go on the one you left.' };
</script>
<script lang="ts">
  import { Button, Rating, Stack, Text } from '../../../coastal';
  import { Back, SEEN, episodes, range, saga, type Now } from '../lib';
  let { now }: { now: Now } = $props();
  const it = $derived(now.it);
  const stops = $derived(it.kind === 'episode' ? episodes.map(({ name, season, number, art }) => ({ name, line: `S${season} E${number}`, art })) : saga.map(({ name, year, wide }) => ({ name: name.replace('Avengers: ', ''), line: String(year), art: wide })));
  const at = $derived(it.kind === 'episode' ? SEEN - 1 : 1), n = $derived(stops.length);
  let w = $state(0), h = $state(0);
  const size = (i: number) => (i === at + 1 ? 150 : i === at ? 96 : i < at ? 64 : 20);
  /** The stops take the room they need, so the large ones do not meet. */
  const spot = $derived.by(() => { const all = stops.map((_, i) => size(i) + 40), total = all.reduce((a, b) => a + b, 0), room = w - 160; let x = 80; return all.map((one, i) => { const here = x + (one / total) * room / 2; x += (one / total) * room; return { x: here, y: h * 0.52 + Math.sin(i * 1.15 + 0.4) * h * 0.13 }; }); });
  const line = (from: number, to: number) => range(to - from + 1).map((k) => { const { x, y } = spot[from + k]!; if (!k) return `M${x} ${y}`; const before = spot[from + k - 1]!, m = (before.x + x) / 2; return `C${m} ${before.y} ${m} ${y} ${x} ${y}`; }).join('');
</script>

<Back art={it.next.art} soft dark foot={false} />
<div class="page" bind:clientWidth={w} bind:clientHeight={h}>
  <div class="head"><Stack gap="nest"><Text quiet>{it.kind === 'episode' ? `${it.title.name}, both seasons` : 'The Avengers, in order'}</Text><Text as="h2" role="hero">Stop {at + 1} of {n}</Text></Stack></div>
  {#if w}
    <svg aria-hidden="true"><path class="ahead" d={line(at, n - 1)} /><path class="done" d={line(0, at)} /></svg>
    {#each stops as { name, line: says, art }, i (name + i)}
      {@const { x, y } = spot[i]!}{@const r = size(i)}
      <div class="stop" class:later={i > at + 1} style:left="{x - r / 2}px" style:top="{y - r / 2}px" style:width="{r}px" style:height="{r}px">{#if i <= at + 1}<img src={art} alt="" />{/if}</div>
      {#if i >= at - 1 && i <= at + 1}
        <div class="says" style:left="{x}px" style:top="{y + r / 2 + 12}px">
          <Stack center gap="tight"><Text role={i === at + 1 ? 'title' : 'body'} quiet={i < at}>{name}</Text><Text role="small" quiet>{says}</Text>
            {#if i === at}<Rating label="Your rating for {name}" bind:value={now.stars} />{:else if i === at + 1}<Button material="clear" icon="play" label="Play now" onclick={now.again} /><Text role="small" quiet counts>{now.starts}</Text>{/if}
          </Stack>
        </div>
      {/if}
    {/each}
  {/if}
</div>

<style>
  .page { position: absolute; inset: 0; }
  .head { position: absolute; inset: var(--top) auto auto var(--space-edge); }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  path { fill: none; stroke-width: var(--size-thread); stroke-linecap: round; }
  .ahead { stroke: var(--fill-ahead); stroke-dasharray: var(--space-tight) var(--space-nest); }
  .done { stroke: var(--ink); }
  .stop { position: absolute; border-radius: var(--radius-round); overflow: hidden; background: var(--ink); }
  .stop.later { background: var(--fill-ahead); }
  .stop img { width: 100%; height: 100%; object-fit: cover; }
  .says { position: absolute; width: var(--size-panel); margin-inline-start: calc(var(--size-panel) / -2); }
</style>
