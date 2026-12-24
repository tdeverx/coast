<!-- Choose how you look: your own, something out of the library, or a file. -->
<script lang="ts">
  import Icon from '../../../components/internal/Icon.svelte'; import { pictures, useArrival } from '../arrival.svelte'; const a = useArrival(); let file: HTMLInputElement;
  const on = $derived(a.face);
</script>
<div class="line" role="group" aria-label="Your picture">
  {#each pictures.filter(p => p.id !== 'own' || a.jellyfin === 'on') as p, i (p.id)}<button type="button" class:on={on === p.src} aria-pressed={on === p.src} aria-label={p.id === 'own' ? 'From Jellyfin' : `Picture ${i + 1}`} onclick={() => a.picture = p.src}><img src={p.src} alt="" /></button>{/each}
  <button type="button" aria-label="Upload a picture" onclick={() => file.click()}><span><Icon name="upload" size={18} /></span></button><input type="file" accept="image/*" hidden bind:this={file} onchange={() => { if (file.files?.[0]) a.picture = URL.createObjectURL(file.files[0]); }} />
</div>
<style>
  .line { display: flex; justify-content: space-between; max-width: 384px; margin-inline: auto; width: 100%; box-sizing: border-box; padding: 4px; } button { width: 44px; height: 44px; padding: 0; border: 0; border-radius: 50%; background: none; cursor: pointer; position: relative; flex: none; } img, span { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; display: grid; place-items: center; transition: scale var(--move); box-shadow: var(--art-edge); } span { background: rgb(255 255 255 / .12); }
  button::after { content: ''; position: absolute; inset: -3.5px; border-radius: 50%; border: 2.5px solid #fff; opacity: 0; scale: .88; transition: opacity var(--action-feedback), scale var(--move); } .on::after { opacity: 1; scale: 1; } .on img { scale: .92; } button:active img { scale: .9; }
</style>
