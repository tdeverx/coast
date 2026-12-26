<!-- One theme as a square, drawn the way one of the twenty ideas says. The glass in it is real and made of that theme. It answers a pointer like the kit's own theme sample does. -->
<script lang="ts">
  import { Icon, Surface, Text, Themed, type Finish, type Slot, type Theme } from '../../../coastal';
  import { inkOf, useAnswer } from '../../../coastal/materials/answer.svelte';
  import Shade from '../../../coastal/materials/Shade.svelte';
  import type { CardIdea, Piece } from './cards';
  let { idea, name, theme, art, on = false, onpick }: { idea: CardIdea; name: string; theme: Theme; art: string; on?: boolean; onpick: () => void } = $props();
  const answer = useAnswer(() => true, () => false);
  const only = (finish: Finish): Theme => ({ primary: finish, secondary: finish, controls: finish });
  type Box = { x: number; y: number; w: number; h: number };
  const pieces = $derived(idea.pieces(on, name));
  /** The glass that stands on the picture itself: its outline is the card's when the picture is cut to it. */
  const outer = $derived(pieces.filter((p): p is Extract<Piece, { is: Slot }> => p.is === 'primary' || p.is === 'secondary' || p.is === 'controls'));
  const box = $derived.by((): Box => { if (!idea.clip) return { x: 0, y: 0, w: 100, h: 100 }; const x = Math.min(...outer.map((p) => p.x)), y = Math.min(...outer.map((p) => p.y)); return { x, y, w: Math.max(...outer.map((p) => p.x + p.w)) - x, h: Math.max(...outer.map((p) => p.y + p.h)) - y }; });
  /** The whole picture, seen through a hole the size of one piece. */
  const through = (p: Box, o: Box) => `left:${(-(p.x - o.x) / p.w) * 100}%;top:${(-(p.y - o.y) / p.h) * 100}%;width:${(o.w / p.w) * 100}%;height:${(o.h / p.h) * 100}%`;
  const at = (p: { x: number; y: number; w?: number; h?: number }, o: { x: number; y: number; w: number; h: number }) => `left:${((p.x - o.x) / o.w) * 100}%;top:${((p.y - o.y) / o.h) * 100}%;${p.w ? `width:${(p.w / o.w) * 100}%;` : ''}${p.h ? `height:${(p.h / o.h) * 100}%;` : ''}`;
</script>

{#snippet called(role: 'hero' | 'title' | 'body' | 'small' = 'body')}<span class="called" data-ink={inkOf(Math.max(answer.steps, Number(on)))}><Text {role} lines={1}>{name}</Text>{#if on}<Icon name="check" size="small" />{/if}</span>{/snippet}

{#snippet draw(pieces: Piece[], o: { x: number; y: number; w: number; h: number })}
  {#each pieces as p, i (i)}
    {#if p.is === 'shade'}<span class="fill"><Shade edge="bottom" /></span>
    {:else if p.is === 'line'}<span class="line" style="{at(p, o)}height:{((p.h ?? 3) / o.h) * 100}%"></span>
    {:else if p.is === 'icon'}<span class="at" style={at(p, o)}><Icon name={p.icon} size="small" /></span>
    {:else if p.is === 'picture'}<img class="inset" style={at(p, o)} src={art} alt="" draggable="false" />
    {:else if p.is === 'text'}<span class="at" style={at(p, o)}>{#if p.name}{@render called(p.role)}{:else}<Text role={p.role} lines={1}>{p.says}</Text>{/if}</span>
    {:else}
      <span class="at glass" class:holds={!!p.holds} style={at(p, o)}><Themed theme={only(theme[p.is])}><Surface material={p.is === 'secondary' ? 'glass' : 'clear'} shape={p.shape ?? 'round'} size="panel">
        {#if p.holds}<span class="held">{@render draw(p.holds, { x: p.x, y: p.y, w: p.w, h: p.h })}</span>
        {:else if p.name}{@render called(p.role)}{:else}<span class="says">{#if p.icon}<Icon name={p.icon} size="small" />{/if}{#if p.says}<Text role={p.role} lines={1}>{p.says}</Text>{/if}</span>{/if}
      </Surface></Themed></span>
    {/if}
  {/each}
{/snippet}

<div class="cell">
  <div class="card" style:aspect-ratio={idea.clip ? `${box.w} / ${box.h}` : undefined} data-answer={idea.clip ? answer.steps || undefined : undefined}>
    {#if idea.art && idea.clip}{#each outer as p, i (i)}<span class="hole" data-shape={p.shape ?? 'round'} data-corner={p.shape === 'corner' ? '' : undefined} style={at(p, box)}><img style={through(p, box)} src={art} alt="" draggable="false" /><span class="fill" data-tint></span></span>{/each}
    {:else if idea.art}<img src={art} alt="" draggable="false" />{/if}
    <button class="hit" data-tint={idea.clip ? undefined : ''} data-corner data-answer={answer.steps || undefined} type="button" role="radio" aria-checked={on} aria-label={name} onclick={onpick} {@attach answer.watch}></button>
    <div class="pieces" aria-hidden="true">
      {@render draw(pieces, box)}
    </div>
  </div>
  {#if idea.under}<span class="under">{@render called()}</span>{/if}
</div>

<style>
  .cell { display: grid; gap: var(--space-nest); min-width: 0; }
  .card { --outer-corner: var(--radius); --corner: var(--radius); --side: var(--width-half); position: relative; aspect-ratio: var(--shape-square); }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; border-radius: var(--radius); pointer-events: none; }
  .hole { position: absolute; overflow: hidden; border-radius: var(--radius-round); pointer-events: none; }
  .hole[data-shape='corner'] { border-radius: var(--radius); }
  .hole img { border-radius: 0; inset: auto; }
  .hole .fill { border-radius: 0; }
  .inset { inset: auto; border-radius: calc(var(--radius) - var(--space-nest)); }
  .hit { position: absolute; inset: 0; padding: 0; border: 0; background: none; cursor: pointer; pointer-events: auto; }
  .hit[data-tint] { background: color-mix(in srgb, var(--ink) calc(var(--steps, 0) * var(--opacity-hover)), transparent); }
  .pieces, .fill { position: absolute; inset: 0; pointer-events: none; border-radius: var(--radius); overflow: hidden; }
  .pieces :global(*) { pointer-events: none; }
  .at { position: absolute; display: flex; align-items: center; min-width: 0; }
  .glass :global(.coastal-surface) { width: 100%; height: 100%; box-sizing: border-box; min-height: 0; }
  .glass :global(.coastal-surface > .inside) { display: flex; align-items: center; justify-content: center; width: 100%; height: 100%; box-sizing: border-box; padding: 0 var(--space-nest); min-width: 0; }
  .holds :global(.coastal-surface > .inside) { padding: 0; }
  .held { position: relative; display: block; width: 100%; height: 100%; }
  .line { position: absolute; border-radius: var(--radius-round); background: currentColor; opacity: var(--opacity-shade); }
  .called { display: flex; align-items: center; gap: var(--space-tight); min-width: 0; width: 100%; }
  .under { padding-inline: var(--space-tight); }
  .says { display: flex; align-items: center; gap: var(--space-tight); min-width: 0; }
</style>
