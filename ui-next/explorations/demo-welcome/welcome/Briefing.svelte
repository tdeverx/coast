<!-- The morning, in a few sentences. Whichever one you are reading has its picture behind the page. -->
<script lang="ts">
  import ProgressiveBlur from '#lib/ui/components/ProgressiveBlur.svelte'; import Button from '../../../components/Button.svelte'; import { useMoves } from '../../../system/feel'; import { large } from '../../demo/heroes'; import { tall } from '../../shared/data'; import { since } from '../stories'; import { useStage } from '../stage.svelte'; import Says from './Says.svelte'; import Do from './Do.svelte';
  let { phone }: { phone: boolean } = $props(); const stage = useStage(), moves = useMoves(), list = $derived(stage.stories); let box: HTMLElement, near = $state(0), over = $state<number | null>(null), down = $state(false);
  const at = $derived(over ?? near), art = $derived(list[at]?.art ?? 'saltglass');
  // The reading line starts near the top and ends near the bottom, so the first and last sentence both get a turn.
  function read() { const b = box.getBoundingClientRect(), far = box.scrollHeight - box.clientHeight, y = b.top + b.height * (.36 + (far > 4 ? box.scrollTop / far : 0) * .4); let best = 0, gap = Infinity; box.querySelectorAll('[data-line]').forEach((n, i) => { const r = n.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - y); if (d < gap) { gap = d; best = i; } }); near = best; down = box.scrollTop > 24; }
</script>
<div class="behind" aria-hidden="true">{#key art}<img src={phone ? tall(art) : large(art)} alt="" in:moves.pop={{ from: 1.05 }} out:moves.pop={{ from: 1 }} />{/key}</div>
<div class="page scroller" bind:this={box} onscroll={read}><div class="col">
  <h1 in:moves.arrive|global>Morning,<br />{stage.me.name}.</h1>
  <p class="since" in:moves.arrive|global={{ i: 1 }}>{since[stage.away]}</p>
  <div class="says" role="presentation" onpointerleave={() => over = null}>{#each list as s, i (s.id)}<div class="say" class:on={at === i} data-line role="presentation" onpointerenter={e => { if (e.pointerType === 'mouse') over = i; }} onfocusin={() => over = i} in:moves.arrive|global={{ i: i + 2 }}><p><Says story={s} /></p><Do story={s} /></div>{/each}</div>
  <div class="end" in:moves.arrive|global={{ i: list.length + 2 }}><p>That’s everything.</p><div class="do"><Button actionSize="regular" contentSpec={{ text: 'Go to Coast', icon: 'check' }} onclick={() => stage.skip(true)} /><Button actionSize="regular" contentSpec={{ text: 'All activity', icon: 'bell' }} onclick={e => stage.open({ kind: 'activity' }, e)} /></div></div>
</div></div>
{#if down}<div class="haze"><ProgressiveBlur edge="top" size="100%" radius={12} steps={3} tint="black" tintOpacity={.6} /></div>{/if}
<style>
  .behind { position: absolute; inset: 0; overflow: hidden; mask-image: linear-gradient(to right, rgb(0 0 0 / .1), rgb(0 0 0 / .14) 26%, rgb(0 0 0 / .6) 62%, #000); } .behind img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; } .behind::after { content: ''; position: absolute; inset: 0; background: linear-gradient(transparent 60%, rgb(0 0 0 / .7)); }
  .haze { position: absolute; inset: 0 0 auto; height: 104px; pointer-events: none; }
  .page { position: absolute; inset: 0; } .col { width: min(680px, 100% - 2 * var(--page)); margin-left: var(--page); padding: 128px 0 160px; display: grid; gap: 32px; }
  h1 { font: 850 58px/60px var(--font-sans); letter-spacing: -.04em; } .since { font: 650 20px/28px var(--font-sans); color: var(--soft-ink); margin-top: -16px !important; }
  .says { display: grid; gap: 36px; padding-top: 16px; } .say { display: grid; gap: 14px; } .say p, .end p { font: 650 28px/40px var(--font-sans); letter-spacing: -.02em; color: rgb(255 255 255 / .82); text-wrap: pretty; text-shadow: 0 1px 16px rgb(0 0 0 / .5); } .say { transition: opacity var(--move); } .say:not(.on) { opacity: .62; }
  .end { display: grid; gap: 16px; padding-top: 24px; } .do { display: flex; gap: 8px; }
  @media (max-width: 767px) { .behind { mask-image: linear-gradient(#000, rgb(0 0 0 / .5) 70%); filter: brightness(.42) saturate(1.1); } .col { padding: 96px 0 200px; gap: 24px; } h1 { font-size: 34px; line-height: 36px; } .since { font-size: 14px; line-height: 20px; margin-top: -12px !important; } .says { gap: 28px; padding-top: 8px; } .say p, .end p { font-size: 20px; line-height: 32px; letter-spacing: -.015em; } }
</style>
