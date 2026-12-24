<!-- For You, with the way in to Pick for me: one suggestion on the page, another on a tap, and all of them when you press the picture. -->
<script lang="ts">
  import Stand from '../../system/hero/Stand.svelte'; import Button from '../../components/Button.svelte'; import Face from '../../system/Face.svelte'; import Icon from '../../components/internal/Icon.svelte'; import Shelf from '../demo/pages/Shelf.svelte'; import { useMoves } from '../../system/feel'; import { next, people, titles } from '../shared/data'; import { useCoast } from '../demo/coast.svelte'; import { large, titleHero } from '../demo/heroes'; import { picks } from './data'; import { useBrowse } from './browse.svelte';
  let { phone }: { phone: boolean } = $props(); const coast = useCoast(), browse = useBrowse(), moves = useMoves(), hero = titleHero('saltglass'), pick = $derived(picks.find(p => p.id === browse.first) ?? picks[0]);
  const another = () => { const l = picks.filter(p => !browse.no.includes(p.id)); browse.first = l[(l.indexOf(pick) + 1) % l.length].id; };
  const slide = (_n: Element, { from }: { from: number }) => ({ duration: moves.duration, css: (t: number) => `transform:translate3d(0,${(1 - moves.ease(t)) * from}%,0)` });
</script>
<Stand hero={{ ...hero, actions: [{ icon: 'info', label: 'Details' }, ...hero.actions] }} {phone} onprimary={() => browse.start('saltglass', 'Saltglass')} onaction={l => { if (l === 'Details') coast.app.go({ kind: 'title', id: 'saltglass' }, undefined, 'carry'); }} />
<div class="rest">
  <section aria-label="Pick for me" in:moves.arrive|global={{ i: 3 }}><h2>Pick for me</h2><div class="tile" data-art-host>
    {#key pick.id}<div class="shot" in:slide={{ from: 100 }} out:slide={{ from: -30 }}><img data-art src={large(pick.id)} alt="" style:object-position={pick.focus} /></div>{/key}<i></i>
    <button class="hit" type="button" aria-label={`${titles[pick.id].name}, ${pick.why}`} onclick={e => coast.app.go({ kind: 'place', medium: 'watch', name: 'Pick for me' }, e, 'carry')}></button>
    {#key pick.id}<div class="say" in:moves.arrive={{ i: 1 }}><p>{#if pick.who}<Face person={people[pick.who]} size={28} dot={false} />{:else if pick.icon}<Icon name={pick.icon} />{/if}{pick.why}</p><strong>{titles[pick.id].name}</strong></div>{/key}
    <span class="go"><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'shuffle', label: 'Something else' }} onclick={another} /></span></div></section>
  <Shelf title="Carry on" shape="wide" items={next.filter(n => n.title !== 'saltglass').map(n => ({ id: n.title, line: n.line, progress: n.progress }))} />
  <Shelf title="New here" items={['winterkeep', 'amber-route', 'understory', 'parallax-motel', 'low-sun', 'kestrel-station', 'night-ferry', 'glasshouse-nine', 'saltglass']} i={1} />
</div>
<style>
  .rest { display: grid; gap: 40px; padding: 24px 0 120px; min-width: 0; } section { display: grid; gap: 12px; margin-left: calc(var(--page) + var(--slide)); width: var(--room); } h2 { font: 800 20px/28px var(--font-sans); letter-spacing: -.02em; }
  .tile { position: relative; height: 264px; border-radius: 28px; overflow: hidden; isolation: isolate; background: #0b0e15; } .tile::after { content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; box-shadow: inset 0 0 0 1px rgb(255 255 255 / .16), inset 0 1.5px 1px -.5px rgb(255 255 255 / .5); } .shot { position: absolute; inset: 0; } img { width: 100%; height: 100%; object-fit: cover; display: block; transition: scale var(--move); } .tile:hover img { scale: 1.03; }
  .tile > i { position: absolute; inset: 0; background: linear-gradient(to top right, rgb(0 0 0 / .75), transparent 62%); } .hit { position: absolute; inset: 0; border: 0; background: none; cursor: pointer; border-radius: inherit; } .hit:focus-visible { outline-offset: -4px; }
  .say { position: absolute; left: 24px; right: 88px; bottom: 22px; display: grid; gap: 8px; pointer-events: none; } p { display: flex; align-items: center; gap: 8px; font: 650 14px/20px var(--font-sans); text-shadow: 0 1px 8px rgb(0 0 0 / .6); } p > :global(svg) { width: 18px; height: 18px; } strong { font: 800 34px/38px var(--font-sans); letter-spacing: -.028em; text-shadow: 0 2px 16px rgb(0 0 0 / .5); } .go { position: absolute; right: 20px; bottom: 20px; }
  @media (max-width: 767px) { .rest { gap: 32px; } .tile { height: 300px; } }
</style>
