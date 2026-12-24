<!-- NEW size of the media card: every shape Shelf supports, small enough for a sidebar. -->
<script lang="ts">
  import { tall, wide, titles } from '../../shared/data';
  import { useNav } from '../system/hub.svelte';
  import Icon, { type IconName } from '../../../components/internal/Icon.svelte';
  let { id, shape = 'poster', name = shape !== 'poster' && shape !== 'banner', line, progress, badge, icon, width }: { id: string; shape?: 'poster' | 'wide' | 'square' | 'circle' | 'banner'; name?: boolean; line?: string; progress?: number; badge?: string; icon?: IconName; width?: string } = $props();
  const nav = useNav();
</script>
<button type="button" class="card" data-shape={shape} style:--w={width} onclick={e => nav.go({ kind: 'title', id }, e)} aria-label={line ? `${titles[id].name}, ${line}` : titles[id].name}>
  <span class="art" data-art-host><img data-art src={shape === 'poster' ? tall(id) : wide(id)} alt="" draggable="false" />
    {#if shape === 'poster' || shape === 'banner'}<b class="mark">{titles[id].name}</b>{/if}
    {#if badge || icon}<em>{#if icon}<Icon name={icon} />{/if}{badge ?? ''}</em>{/if}
    {#if progress}<i style:--v={progress}></i>{/if}</span>
  {#if name}<span class="two"><strong>{titles[id].name}</strong>{#if line}<span>{line}</span>{/if}</span>{/if}
</button>
<style>
  .card { display: grid; gap: 8px; align-content: start; flex: none; width: var(--w, var(--d)); padding: 0; border: 0; background: none; cursor: pointer; scroll-snap-align: start; --d: 104px; }
  [data-shape=wide] { --d: 184px; } [data-shape=square], [data-shape=circle] { --d: 112px; } [data-shape=banner] { --d: 100%; }
  .art { position: relative; display: block; aspect-ratio: 2/3; border-radius: 16px; overflow: hidden; isolation: isolate; transition: scale var(--move); }
  .art::after { content: ''; position: absolute; inset: 0; border-radius: inherit; box-shadow: var(--art-edge), inset 0 1px 0 rgb(255 255 255 / .2); transition: box-shadow var(--action-feedback); }
  [data-shape=wide] .art { aspect-ratio: 16/9; } [data-shape=square] .art { aspect-ratio: 1; } [data-shape=circle] .art { aspect-ratio: 1; border-radius: 50%; } [data-shape=banner] .art { aspect-ratio: 3.4; }
  [data-shape=circle] { text-align: center; } [data-shape=circle] .two { text-align: center; }
  img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .mark { position: absolute; inset: auto 10px 10px; font: 850 14px/1.05 var(--font-sans); letter-spacing: -.02em; text-align: start; text-wrap: balance; text-shadow: 0 1px 10px rgb(0 0 0 / .7); }
  .art:has(.mark)::before { content: ''; position: absolute; inset: 45% 0 0; background: linear-gradient(transparent, rgb(0 0 0 / .55)); }
  [data-shape=banner] .mark { font-size: 20px; inset: auto auto 12px 14px; }
  em { position: absolute; top: 6px; left: 6px; display: flex; align-items: center; gap: 4px; height: 24px; padding-inline: 8px; border-radius: 99px; font: 700 11px/1 var(--font-sans); background: rgb(10 12 18 / .5); backdrop-filter: blur(6px) saturate(1.3); box-shadow: inset 0 .5px 0 rgb(255 255 255 / .3); } em :global(svg) { width: 12px; height: 12px; }
  i { position: absolute; inset: auto 8px 8px; height: 3px; border-radius: 9px; background: rgb(255 255 255 / .3); overflow: hidden; } i::after { content: ''; position: absolute; inset: 0; width: calc(var(--v) * 100%); background: #fff; border-radius: inherit; } .art:has(i) .mark { bottom: 18px; }
  .two { padding-inline: 2px; } .two strong { font-size: 13px; line-height: 18px; }
  @media (hover: hover) { .card:hover .art { scale: 1.03; } .card:hover .art::after { box-shadow: inset 0 0 0 2px rgb(255 255 255 / .55); } } .card:active .art { scale: .98; }
</style>
