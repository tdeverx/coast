<!-- 2. Chart. Like the chart at an optician's: the film's lines run down a picture from the largest to the smallest. Press the one that reads well from where you sit, and that is your size. -->
<script lang="ts">
  import { Segmented, Stack, Text, Words } from '../../../coastal';
  import type { Values } from '../../settings/list.svelte';
  import Dots from '../Dots.svelte';
  import { behinds, fonts, lookOf, put, small } from '../said';
  import { pictures } from '../shared';
  let { settings }: { settings: Values } = $props();
  const look = $derived(lookOf(settings));
  const rows = [{ size: 200, words: 'You said' }, { size: 175, words: 'it only lit' }, { size: 150, words: 'when someone' }, { size: 125, words: 'was coming home.' }, { size: 100, words: 'So who did it light for' }, { size: 75, words: 'the night the ferry went down,' }, { size: 50, words: 'and why has nobody asked her?' }];
  const near = $derived(rows.reduce((best, row) => (Math.abs(row.size - look.size) < Math.abs(best.size - look.size) ? row : best)).size);
</script>

<Stack>
  <div class="chart" data-corner>
    <img src={pictures[1]!.tall} alt="" draggable="false" />
    {#each rows as { size, words } (size)}
      <button type="button" aria-pressed={near === size} onclick={() => put(settings, { size })}><span class="much"><Text role="small" counts quiet={near !== size}>{size}</Text></span><span class="words"><Words {...look} size={size * small}>{words}</Words></span></button>
    {/each}
  </div>
  <div class="faces">
    {#each fonts as { value, label, proposed } (value)}
      <button type="button" aria-pressed={look.face === value} onclick={() => put(settings, { face: value })}><Words face={value} size={150}>R</Words><Text role="small" quiet={look.face !== value}>{label}</Text>{#if proposed}<Text role="small" quiet>Proposed</Text>{/if}</button>
    {/each}
  </div>
  <Dots lay="row" size="small" value={look.tint} onpick={(tint) => put(settings, { tint })} />
  <Segmented label="Behind them" options={behinds.map(({ value, label }) => ({ value, label: label.replace(' material', '') }))} bind:value={() => look.on as string, (on) => put(settings, { on: on as typeof look.on })} />
  <Text role="small" quiet>Subtitles that are part of the picture stay as they are.</Text>
</Stack>

<style>
  .chart { position: relative; display: grid; gap: var(--space-tight); padding: var(--space-gap) var(--space-nest); --corner: var(--radius); --side: var(--size-panel); overflow: hidden; background: var(--fill-quiet); }
  .chart img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  button { position: relative; display: grid; padding: 0; border: 0; background: none; color: inherit; cursor: pointer; pointer-events: auto; min-width: 0; }
  .chart button { grid-template-columns: var(--size-icon-large) 1fr var(--size-icon-large); align-items: center; padding-block: var(--space-tight); }
  .chart button[aria-pressed='false'] .words { opacity: var(--opacity-off); }
  .chart button[aria-pressed='true']::before { content: ''; position: absolute; inset-inline-start: 0; inset-block: 0; width: var(--size-line); background: var(--ink); border-radius: var(--radius-round); }
  .much { text-align: end; }
  .faces { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--space-nest); align-items: start; }
  .faces button { justify-items: center; gap: var(--space-tight); }
  .faces button[aria-pressed='false'] :global(.words) { opacity: var(--opacity-off); }
</style>
