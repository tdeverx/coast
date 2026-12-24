<!-- One title, opened beside the page: its picture fades into where it sits in the universe. The full page is a press away. -->
<script lang="ts">
  import ProgressiveBlur from '#lib/ui/components/ProgressiveBlur.svelte'; import Button from '../../../components/Button.svelte'; import Face from '../../../system/Face.svelte'; import { people } from '../../shared/data'; import { reduced, useMoves } from '../../../system/feel'; import Place from './Place.svelte'; import { day, kindWord, useVerse, wide } from '../verse.svelte';
  let { phone }: { phone: boolean } = $props(); const v = useVerse(), moves = useMoves(), hit = $derived(v.open && !v.app.deep ? v.all.get(v.open) : undefined);
  const slide = (_n: Element) => ({ duration: reduced() ? 0 : moves.duration, css: (t: number) => `transform:translate3d(${(1 - moves.ease(t)) * 106}%,0,0)` });
  const focus = (_n: Element) => ({ duration: reduced() ? 0 : 420, css: (t: number) => { const k = moves.ease(t); return `opacity:${Math.min(1, t * 2)};filter:blur(${Math.max(0, 1 - k) * 10}px)`; } });
</script>
<svelte:window onkeydown={e => { if (e.key === 'Escape' && v.open) v.open = null; }} />
{#if hit}<aside aria-label={hit.t.name} transition:slide class:phone>
  <div class="veil"><ProgressiveBlur edge="right" size="100%" radius={16} steps={5} trimBands /></div><div class="shade"></div>
  {#key hit.t.id}{@const t = hit.t}{@const verb = v.verb(t)}{@const with_ = v.friends.filter(f => f.t === t)}
    <div class="in scroller" in:focus><div class="art"><img src={wide(t)} alt="" /></div>
      <div class="body"><h2>{t.name}</h2><p>{kindWord[t.kind]}, {day(t.out)}</p>
        <div class="acts"><Button actionSize="regular" contentSpec={verb} onclick={() => v.play(t)} />{#if v.state(t) !== 'soon'}<Button actionSize="regular" iconShape="circle" active={v.seen.has(t.id)} activeMode="action" activeLabel="Seen" contentSpec={{ icon: 'check', label: 'Mark as seen' }} onclick={() => v.toggle(t)} />{/if}<Button actionSize="regular" contentSpec={{ text: 'Open page', icon: 'right' }} onclick={() => v.app.go({ kind: 'title', id: t.id })} /></div>
        {#if with_.length}<div class="with">{#each with_ as f}<Face person={people[f.who]} size={32} /><span>{people[f.who].name} is here</span>{/each}</div>{/if}
        <Place {t} u={hit.u} /></div></div>{/key}
  <div class="x"><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'close', label: 'Close' }} onclick={() => v.open = null} /></div>
</aside>{/if}
<style>
  aside { position: fixed; z-index: 30; inset: 0 0 0 auto; width: 408px; } .phone { width: 100%; background: #000; z-index: 45; } .veil { position: absolute; inset: 0 0 0 -120px; pointer-events: none; } .shade { position: absolute; inset: 0 0 0 -160px; background: linear-gradient(to left, rgb(0 0 0 / .92) 62%, transparent); pointer-events: none; }
  .in { position: absolute; inset: 0; } .art { height: 320px; margin-left: -60px; mask-image: linear-gradient(#000 40%, transparent), linear-gradient(90deg, transparent, #000 90px); mask-composite: intersect; } .phone .art { margin-left: 0; mask-image: linear-gradient(#000 40%, transparent); } .art img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .body { position: relative; margin-top: -84px; padding: 0 24px 104px; display: grid; gap: 16px; } h2 { font: 800 28px/1.12 var(--font-sans); letter-spacing: -.028em; text-wrap: balance; overflow-wrap: anywhere; } .body > p { font: 650 14px/20px var(--font-sans); color: var(--soft-ink); margin-top: -8px !important; } .acts { display: flex; gap: 8px; flex-wrap: wrap; } .with { display: flex; align-items: center; gap: 10px; font: var(--title); } .x { position: absolute; top: 24px; right: 20px; }
</style>
