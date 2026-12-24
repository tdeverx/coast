<script lang="ts">
  import Plate from '../../../system/Plate.svelte'; import Face from '../../../system/Face.svelte'; import { people } from '../../shared/data'; import { useVerse, wide, type Title } from '../verse.svelte'; let { who, t }: { who: string; t: Title } = $props(); const v = useVerse();
</script>
<div class="f"><Plate src={wide(t)} label={`${people[who].name}, ${t.name}`} onclick={() => v.look(t)}><div class="in"><Face person={people[who]} size={36} /><span class="two"><strong>{people[who].name}</strong><span>{t.name}</span></span></div></Plate></div>
<style>.f { height: 60px; } .in { display: flex; align-items: center; gap: 12px; height: 100%; padding: 0 12px; }</style>
