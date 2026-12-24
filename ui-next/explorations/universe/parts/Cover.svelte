<!-- A title as its cover. Lit or not, seen or not, and a coloured foot that says which strand it belongs to and which it touches. -->
<script lang="ts">
  import Icon from '../../../components/internal/Icon.svelte'; import { tall, useVerse, type Title } from '../verse.svelte';
  let { t, width = 'var(--shelf-card)', name = true, foot = true, line, onclick }: { t: Title; width?: string; name?: boolean; foot?: boolean; line?: string; onclick?: () => void } = $props(); const v = useVerse(), state = $derived(v.state(t));
</script>
<button type="button" class="cover" class:dim={!v.calm && v.u === v.all.get(t.id)!.u && !v.lit.has(t.id)} style:width aria-label={`${t.name}${state === 'seen' ? ', seen' : ''}`} onclick={onclick ?? (() => v.look(t))}>
  <span class="art" data-art-host><img data-art src={tall(t)} alt="" loading="lazy" draggable="false" />{#if name}<b>{t.name}</b>{/if}{#if state !== 'ready'}<em><Icon name={state === 'seen' ? 'check' : state === 'soon' ? 'calendar' : 'request'} /></em>{/if}
    {#if foot}<i>{#each [t.strand, ...t.touches] as s}<u style:background={v.all.get(t.id)!.u.strands.find(x => x.id === s)!.hue}></u>{/each}</i>{/if}</span>
  {#if line}<span class="line">{line}</span>{/if}
</button>
<style>
  .cover { display: grid; gap: 8px; flex: none; padding: 0; border: 0; background: none; cursor: pointer; scroll-snap-align: start; transition: opacity var(--move); } .dim { opacity: .2; }
  .art { position: relative; display: block; aspect-ratio: 2/3; border-radius: 16px; overflow: hidden; transition: scale var(--move); } .art::after { content: ''; position: absolute; inset: 0; border-radius: inherit; box-shadow: var(--art-edge), inset 0 1px 0 rgb(255 255 255 / .2); background: linear-gradient(transparent 50%, rgb(0 0 0 / .62)); } img { width: 100%; height: 100%; object-fit: cover; display: block; }
  b { position: absolute; z-index: 1; inset: auto 10px 16px; text-align: start; font: 850 15px/1.08 var(--font-sans); letter-spacing: -.02em; text-wrap: balance; text-shadow: 0 1px 10px rgb(0 0 0 / .7); overflow-wrap: anywhere; }
  em { position: absolute; z-index: 1; top: 6px; right: 6px; width: 24px; height: 24px; display: grid; place-items: center; border-radius: 50%; background: rgb(10 12 18 / .5); backdrop-filter: blur(6px); box-shadow: inset 0 .5px 0 rgb(255 255 255 / .3); } em :global(svg) { width: 13px; height: 13px; }
  i { position: absolute; z-index: 1; inset: auto 10px 8px; display: flex; gap: 3px; height: 3px; } u { flex: 1; border-radius: 9px; } .line { font: var(--detail); color: var(--quiet-ink); text-align: start; padding-inline: 2px; }
  @media (max-width: 767px) { b { font-size: 13px; } }
  @media (hover: hover) { .cover:hover .art { scale: 1.03; } } .cover:active .art { scale: .98; }
</style>
