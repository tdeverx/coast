<!-- No box at all. The foot of the screen softens, the artwork seeps in, and Coast says it like a subtitle. One at a time. -->
<script lang="ts">
  import ProgressiveBlur from '#lib/ui/components/ProgressiveBlur.svelte'; import { makeMoves, reduced } from '../../system/feel'; import { feels } from '../../system/trail.svelte'; import { wide } from '../shared/data'; import { large } from '../demo/heroes'; import Row from './Row.svelte'; import Swipe from './Swipe.svelte'; import { useTalk } from './talk.svelte';
  let { phone }: { phone: boolean } = $props(); const talk = useTalk(), move = makeMoves(feels.focus), n = $derived(talk.up[0]), behind = $derived(talk.up.length - 1);
  const focus = (_: Element, { out = false }: { out?: boolean } = {}) => ({ duration: reduced() ? 0 : move.duration * (out ? .5 : 1), css: (t: number) => { const k = 1 - move.ease(t); return `opacity:${Math.min(1, t * 1.8)};filter:blur(${Math.max(0, k) * 14}px);transform:scale(${1 + k * .05})`; } });
  const seep = (_: Element) => ({ duration: reduced() ? 0 : move.duration, css: (t: number) => `opacity:${t}` });
</script>
{#if n}<div class="caption" class:phone style:right={talk.right && !phone ? '384px' : 0}>
  <div class="haze" transition:seep><ProgressiveBlur edge="bottom" size="100%" radius={22} steps={5} tint="black" tintOpacity={.86} />{#key n.art}{#if n.art}<img src={phone ? wide(n.art) : large(n.art)} alt="" transition:seep />{/if}{/key}</div>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="place" onpointerenter={e => { if (e.pointerType === 'mouse') talk.paused = true; }} onpointerleave={() => talk.paused = false}>
    {#key n}<div class="words" in:focus out:focus={{ out: true }}><Swipe asks={!!n.answer} ongo={right => n.answer ? n.reply(right) : talk.lower(n)}><button class="hit" type="button" aria-label={[n.text, n.line].filter(Boolean).join(', ')} onclick={e => talk.press(n, e)}></button><div class="on"><Row note={n} live loud={!phone} />{#if behind}<span class="behind nums" aria-label={`${behind} more`}>+{behind}</span>{/if}</div></Swipe></div>{/key}</div>
</div>{/if}
<style>
  .caption { position: fixed; z-index: 21; inset: auto 0 0; height: 260px; pointer-events: none; transition: right var(--move); } .haze { position: absolute; inset: 0; } img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 60%; opacity: .5; filter: blur(3px) saturate(1.2); mask-image: radial-gradient(70% 100% at 50% 100%, #000 10%, rgb(0 0 0 / .4) 50%, transparent); }
  .place { position: absolute; inset: auto 0 calc(40px + env(safe-area-inset-bottom)); display: grid; justify-items: center; } .words { grid-area: 1 / 1; pointer-events: auto; max-width: min(720px, calc(100vw - 32px)); min-width: 0; } .hit { position: absolute; inset: 0; border: 0; background: none; cursor: pointer; border-radius: var(--glass-surface-radius); }
  .on { position: relative; pointer-events: none; display: flex; align-items: center; gap: 8px; } .on :global(.button), .on :global(button) { pointer-events: auto; } .on > :global(.row) { flex: 1; min-width: 0; } .on :global(.work) { inset: auto 8px 0; border-radius: 9px; } .behind { font: 650 12px/16px var(--font-sans); color: var(--quiet-ink); }
  .phone { height: 300px; } .phone .place { bottom: calc(84px + env(safe-area-inset-bottom)); } .phone .words { width: calc(100vw - 32px); }
</style>
