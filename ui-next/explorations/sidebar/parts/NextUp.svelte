<!-- NEW. The thing you are in the middle of, one press away. -->
<script lang="ts">
  import Plate from '../../shared/Plate.svelte'; import Bar from '../../../system/Bar.svelte'; import Button from '../../../components/Button.svelte'; import { titles, next } from '../../shared/data'; import { useNav } from '../system/hub.svelte';
  let { height = 200, item = next[0] }: { height?: number; item?: (typeof next)[number] } = $props(); const nav = useNav(); const t = $derived(titles[item.title]);
</script>
<div style:height={`${height}px`}><Plate art={item.title} fade="none" label={`${t.name}, ${item.line}`} onclick={e => nav.go({ kind: 'title', id: item.title }, e)}>
  <div class="in"><div class="foot"><span class="two"><strong>{t.name}</strong><span>{item.line}</span></span><Button actionSize="large" contentSpec={{ icon: 'play', label: `Resume ${t.name}` }} /></div>{#if item.progress}<Bar value={item.progress} />{/if}</div></Plate></div>
<style>.in { height: 100%; display: flex; flex-direction: column; justify-content: flex-end; gap: 10px; padding: 14px; border-radius: inherit; background: linear-gradient(transparent 30%, rgb(0 0 0 / .62)); border-radius: var(--glass-surface-radius); } .foot { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; } strong { font: 850 20px/24px var(--font-sans) !important; letter-spacing: -.02em; } .two span { color: rgb(255 255 255 / .85); }</style>
