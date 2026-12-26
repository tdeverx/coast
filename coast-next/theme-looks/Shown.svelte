<!-- A line of subtitles the way they are set, as large as over a film, on a picture to pick. -->
<script lang="ts">
  import { Cells, Picker, Words, type Wording } from '../../coastal';
  import { grounds } from '../materials/grounds';
  let { look }: { look: Wording } = $props();
  let ground = $state('warm');
</script>

<div class="shown" data-corner><img src={grounds.find(({ value }) => value === ground)!.art} alt="" draggable="false" /><div class="said"><Words {...look}>Then someone is.</Words></div></div>
<Cells label="Shown on"><Picker icon="image" label="Shown on" options={grounds.map(({ value, label }) => ({ value, label }))} bind:value={() => ground, (to) => { ground = to as string; }} /></Cells>

<style>
  .shown { --corner: var(--radius); --side: var(--size-panel); position: relative; display: grid; align-items: end; grid-template-columns: minmax(0, 1fr); aspect-ratio: 4 / 3; padding: var(--space-gap); overflow: hidden; pointer-events: none; }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .said { position: relative; }
</style>
