<!-- 16. It knows what time it is. Everything you could put on now is a bar as long as it takes, on the clock of tonight, so you see when each would end. And one of them is going to bed. -->
<script module lang="ts">
  export const idea = { group: 'What comes next', name: 'What fits tonight', says: 'Everything you could put on now as a bar on tonight’s clock, as long as it takes. One of them is bed.' };
</script>
<script lang="ts">
  import { Button, Icon, Rating, Stack, Text } from '../../../coastal';
  import { Back, progress, range, type Now } from '../lib';
  let { now }: { now: Now } = $props();
  const it = $derived(now.it), START = 22 * 60 + 40, SPAN = 180;
  const hour = (minutes: number) => `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  const ways = $derived([
    { name: it.kind === 'episode' ? it.next.name : it.next.title.name, line: it.next.why, art: it.next.title.wide, minutes: it.next.minutes },
    ...[progress[1]!, progress[2]!, progress[0]!].map((one) => ({ name: one.name, line: one.line, art: one.wide, minutes: one.left })),
  ]);
</script>

<Back art={it.still} soft dark foot={false} />
<div class="page">
  <div class="head"><Stack gap="nest"><Text quiet>It is {hour(START)}</Text><Text as="h2" role="hero">What fits tonight?</Text></Stack><Stack across gap="nest"><Text quiet>{it.name}</Text><Rating label="Your rating" bind:value={now.stars} /></Stack></div>
  <div class="clock">
    <div class="hours">{#each range(SPAN / 30) as i (i)}<div class="tick" style:left="{(i * 30 / SPAN) * 100}%"><Text role="small" quiet counts>{i ? hour(START + i * 30) : 'Now'}</Text></div>{/each}</div>
    {#each ways as { name, line, art, minutes }, i (name)}
      <div class="way"><button type="button" class="bar" data-corner style:width="{(minutes / SPAN) * 100}%" onclick={now.again}><img src={art} alt="" /><span class="on"><Icon name="play" /></span></button><Stack gap="tight"><Text lines={1}>{name}</Text><Text role="small" quiet counts>{line}. Over at {hour(START + minutes)}{i ? '' : `. ${now.starts}`}</Text></Stack></div>
    {/each}
    <div class="way"><button type="button" class="bar bed" data-corner onclick={now.again}><span class="on"><Icon name="moon" /></span></button><Stack gap="tight"><Text>Call it a night</Text><Text role="small" quiet>The screen dims, and tomorrow starts where this ends</Text></Stack></div>
    <div class="lines" aria-hidden="true">{#each range(SPAN / 30 + 1) as i (i)}<i style:left="{(i * 30 / SPAN) * 100}%"></i>{/each}</div>
  </div>
</div>

<style>
  .page { position: absolute; inset: var(--top) var(--space-edge) var(--space-edge); display: grid; grid-template-rows: auto minmax(0, 1fr); gap: var(--space-section); }
  .head { display: flex; align-items: end; justify-content: space-between; gap: var(--space-gap); padding-inline-end: calc(var(--mini) + var(--space-edge)); }
  .clock { position: relative; display: grid; grid-auto-rows: minmax(0, 1fr); grid-template-rows: auto; gap: var(--space-gap); }
  .hours { position: relative; height: var(--space-gap); }
  .tick { position: absolute; top: 0; }
  .lines i { position: absolute; inset-block: var(--space-edge) 0; width: var(--size-line); background: var(--fill-quiet); }
  .lines { pointer-events: none; }
  .way { position: relative; display: flex; align-items: center; gap: var(--space-gap); min-height: 0; }
  .bar { --corner: var(--radius); --side: var(--size-control); position: relative; flex: none; height: 100%; min-width: var(--size-control); padding: 0; border: 0; overflow: hidden; background: var(--fill-quiet); color: inherit; cursor: pointer; }
  .bar img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .bed { width: var(--size-control); }
  .on { position: absolute; inset: 0; display: grid; place-content: center; }
</style>
