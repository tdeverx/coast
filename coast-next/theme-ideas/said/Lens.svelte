<!-- 7. Lens. The picture is seen through a lens, and the ring round it is the size: turn it like the ring of a camera. Everything else is round too: the fonts, the colours, what stands behind. -->
<script lang="ts">
  import { Stack, Text, Words } from '../../../coastal';
  import type { Values } from '../../settings/list.svelte';
  import Dots from '../Dots.svelte';
  import { hand, within } from '../hand';
  import { behinds, fonts, lookOf, put, spoken, wording } from '../said';
  import { pictures } from '../shared';
  import Still from '../Still.svelte';
  let { settings }: { settings: Values } = $props();
  const look = $derived(lookOf(settings));
  // by hand: the ring runs three quarters round, from the lower left over the top to the lower right, with a mark every ten percent.
  const sweep = 270, marks = Array.from({ length: (wording.most - wording.least) / 10 + 1 }, (_, i) => wording.least + i * 10);
  const angle = (size: number) => -sweep / 2 + ((size - wording.least) / (wording.most - wording.least)) * sweep;
  const turn = hand(({ x, y }) => { const at = (Math.atan2(x - 0.5, 0.5 - y) * 180) / Math.PI; put(settings, { size: wording.least + ((within(at, -sweep / 2, sweep / 2) + sweep / 2) / sweep) * (wording.most - wording.least) }); });
  const key = (event: KeyboardEvent) => { const by = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5 }[event.key]; if (by) { event.preventDefault(); put(settings, { size: within(look.size + by, wording.least, wording.most) }); } };
</script>

<Stack>
  <div class="lens">
    <div class="ring" role="slider" tabindex="0" aria-label="Size" aria-valuemin={wording.least} aria-valuemax={wording.most} aria-valuenow={look.size} onkeydown={key} {@attach turn}>
      {#each marks as size (size)}<span class="mark" class:long={size % 50 === 0} class:past={size <= look.size} style:--turn="{angle(size)}deg">{#if size % 50 === 0}<span class="number" style:--turn="{angle(size)}deg"><Text role="small" counts>{size}</Text></span>{/if}</span>{/each}
      <span class="grip" style:--turn="{angle(look.size)}deg"></span>
    </div>
    <div class="glass"><Still {look} art={pictures[8]!.tall} words={spoken[2]!} shape="round" at="middle" /></div>
  </div>
  <div class="round">
    {#each fonts as { value, label, proposed } (value)}<button type="button" aria-pressed={look.face === value} onclick={() => put(settings, { face: value })}><span class="disc"><Words face={value} size={75}>Ag</Words></span><Text role="small" quiet={look.face !== value}>{label}</Text>{#if proposed}<Text role="small" quiet>Proposed</Text>{/if}</button>{/each}
  </div>
  <Dots lay="row" size="small" value={look.tint} onpick={(tint) => put(settings, { tint })} />
  <div class="round five">
    {#each behinds as { value, label } (value)}<button type="button" aria-pressed={look.on === value} onclick={() => put(settings, { on: value })}><Still look={{ ...look, on: value, size: 100 }} art={pictures[8]!.tall} words="Aa" shape="round" at="middle" /><Text role="small" quiet={look.on !== value} lines={1}>{label.replace(' material', '')}</Text></button>{/each}
  </div>
  <Text role="small" quiet>Subtitles that are part of the picture stay as they are.</Text>
</Stack>

<style>
  .lens { position: relative; container-type: inline-size; aspect-ratio: var(--shape-square); display: grid; place-items: center; }
  .ring { position: absolute; inset: 0; border-radius: var(--radius-round); touch-action: none; cursor: grab; pointer-events: auto; }
  .ring:focus-visible { outline: var(--size-line) solid var(--accent); }
  .mark { position: absolute; left: 50%; top: 50%; width: var(--size-line); height: var(--space-nest); margin-inline-start: calc(var(--size-line) / -2); background: color-mix(in srgb, var(--ink) var(--opacity-off), transparent); border-radius: var(--radius-round); transform: rotate(var(--turn)) translateY(-41cqw); }
  .mark.long { height: var(--space-gap); }
  .mark.past { background: var(--ink); }
  .number { position: absolute; left: 50%; bottom: calc(100% + var(--space-tight)); translate: -50% 0; rotate: calc(-1 * var(--turn)); }
  .grip { position: absolute; left: 50%; top: 50%; width: var(--size-icon); height: var(--size-icon); margin: calc(var(--size-icon) / -2); border-radius: var(--radius-round); background: var(--ink); transform: rotate(var(--turn)) translateY(-36cqw); }
  .glass { position: relative; width: 66%; }
  .round { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--space-nest); align-items: start; }
  .five { grid-template-columns: repeat(5, 1fr); }
  button { display: grid; justify-items: center; gap: var(--space-tight); padding: 0; border: 0; background: none; color: inherit; cursor: pointer; pointer-events: auto; min-width: 0; }
  .disc { width: calc(var(--size-control) + var(--space-gap)); aspect-ratio: var(--shape-square); border-radius: var(--radius-round); display: grid; place-items: center; background: var(--fill-quiet); }
  button[aria-pressed='true'] .disc, button[aria-pressed='true'] :global(.still) { outline: var(--size-line) solid var(--ink); outline-offset: var(--size-line); }
</style>
