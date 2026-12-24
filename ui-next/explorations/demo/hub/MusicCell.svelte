<!-- What is playing while you look around. -->
<script lang="ts">
  import Plate from '../../shared/Plate.svelte'; import Button from '../../../components/Button.svelte'; import Bar from '../../../system/Bar.svelte'; import { titles, wide } from '../../shared/data'; import { useNav } from '../../sidebar/system/hub.svelte'; import { useCoast } from '../coast.svelte';
  const coast = useCoast(), nav = useNav();
</script>
{#if coast.music}{@const m = coast.music}<Plate art={m.id} strength={.9} label={`${m.track}, ${titles[m.id].meta}`} onclick={e => nav.go({ kind: 'title', id: m.id }, e)}><div class="row"><img src={wide(m.id)} alt="" /><span class="two"><strong>{m.track}</strong><span>{titles[m.id].meta}</span></span>
  <span class="acts"><Button actionSize="small" iconShape="circle" contentSpec={{ icon: m.playing ? 'pause' : 'play', label: m.playing ? 'Pause' : 'Play' }} onclick={() => coast.play(m.id)} /><Button actionSize="small" iconShape="circle" contentSpec={{ icon: 'close', label: 'Stop the music' }} onclick={() => coast.music = null} /></span></div><div class="at"><Bar value={m.at / m.length} /></div></Plate>{/if}
<style>.row { display: flex; align-items: center; gap: 12px; padding: 10px 12px 8px 10px; } img { width: 40px; height: 40px; border-radius: 12px; object-fit: cover; } .two { flex: 1; text-shadow: 0 1px 6px rgb(0 0 0 / .5); } .acts { display: flex; gap: 4px; } .at { padding: 0 12px 10px; }</style>
