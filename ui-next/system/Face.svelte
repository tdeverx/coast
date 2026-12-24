<!-- NEW. A person, how far through something they are, and whether they are around. -->
<script module lang="ts">
  export type FacePerson = { name: string; face: string; status: 'online' | 'away' | 'busy' | 'offline'; progress?: number; hue?: string };
</script>
<script lang="ts">
  let { person, size = 36, ring = false, dot = true, dim = false }: { person: FacePerson; size?: number; ring?: boolean; dot?: boolean; dim?: boolean } = $props();
  const p = $derived(ring ? person.progress ?? 0 : 0);
</script>
<span class="face" style:--s={`${size}px`} style:--p={p} style:--hue={person.hue} class:ring={ring && p > 0} class:dim>
  <img src={person.face} alt="" draggable="false" />
  {#if ring && p > 0}<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18.8" /><circle class="done" cx="20" cy="20" r="18.8" pathLength="1" /></svg>{/if}
  {#if dot && person.status !== 'offline'}<i data-s={person.status}></i>{/if}
</span>
<style>
  .face { position: relative; display: block; flex: none; width: var(--s); height: var(--s); border-radius: 50%; }
  img { width: 100%; height: 100%; border-radius: 50%; display: block; box-shadow: 0 0 0 .5px rgb(255 255 255 / .2); }
  .ring img { scale: .82; }
  .dim img { filter: saturate(.25) brightness(.72); }
  svg { position: absolute; inset: 0; rotate: -90deg; fill: none; stroke: rgb(255 255 255 / .2); stroke-width: 2.2; }
  .done { stroke: #fff; stroke-linecap: round; stroke-dasharray: var(--p) 1; transition: stroke-dasharray var(--move); }
  i { position: absolute; right: 0; bottom: 0; width: clamp(8px, calc(var(--s) * .24), 14px); aspect-ratio: 1; border-radius: 50%; background: var(--live); box-shadow: 0 0 0 2px rgb(8 10 15 / .9); }
  i[data-s=away] { background: var(--rating); } i[data-s=busy] { background: var(--alert); }
</style>
