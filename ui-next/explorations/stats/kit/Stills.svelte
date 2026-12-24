<!-- A run of parts, each with its own picture. What you have seen is lit, what is left waits in the dark. -->
<script lang="ts">
  let { groups, on = null, next }: { groups: { art: string; focus: string; zoom: number; done: boolean; look?: string }[][]; on?: number | null; next: number } = $props();
  const flat = $derived.by(() => { let n = 0; return groups.map(g => g.map(p => ({ ...p, n: n++ }))); });
</script>
<div class="stills">{#each flat as g}<div class="line">{#each g as p (p.n)}<span data-i={p.n} class:done={p.done} class:next={p.n === next} class:on={on === p.n}><img src={p.art} alt="" draggable="false" style:object-position={p.focus} style:filter={p.look} style:scale={p.zoom} style:transform-origin={p.focus} /></span>{/each}</div>{/each}</div>
<style>.stills { position: absolute; inset: 0; display: grid; grid-auto-rows: minmax(0, 1fr); gap: 3px; } .line { display: flex; gap: 3px; min-width: 0; } span { position: relative; flex: 1 1 0; min-width: 0; border-radius: 8px; overflow: hidden; opacity: .26; transition: opacity .2s, flex-grow var(--move); } span img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; } .done { opacity: 1; } .next { opacity: .6; box-shadow: 0 0 0 2px #fff; } .stills .on { opacity: 1; flex-grow: 2.4; }</style>
