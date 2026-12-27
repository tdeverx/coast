<!-- What someone said, large, on the artwork out of focus. Pressed, it opens and has all of it. One that gives something away stays out of focus until it is pressed. -->
<script lang="ts">
  import { Avatar, Blurred, Text } from './kit';
  import Stars from './Stars.svelte';
  import type { Review } from '../rows/said';
  let { one, open = false, onclick }: { one: Review; open?: boolean; onclick?: () => void } = $props();
  let told = $state(false);
  const shut = $derived(!!one.spoils && !told);
</script>
<button class="quote" class:open class:shut data-corner onclick={() => { if (shut) told = true; else onclick?.(); }}>
  <Blurred art={one.art} />
  <span class="shade"></span>
  <span class="words"><span class="line"><Text role="title">{one.best}</Text></span><span class="all" aria-hidden={!open}><span><Text role="read">{one.text}</Text></span></span></span>
  {#if one.spoils}<span class="warns"><Text>{one.spoils}</Text></span>{/if}
  <span class="by"><Avatar name={one.name} art={one.face} /><span class="who"><Text lines={1}>{one.name}</Text><Text role="small" quiet lines={1}>{one.when}</Text></span><Stars value={one.value} /></span>
</button>
<style>
  .quote { --corner: var(--radius); --side: var(--size-card); position: relative; isolation: isolate; flex: none; display: flex; flex-direction: column; justify-content: space-between; gap: var(--space-gap); width: calc(var(--size-card) * 1.45); height: calc(var(--size-card) * 1.2); padding: var(--space-gap); border: 0; background: none; color: var(--ink); text-align: start; overflow: hidden; cursor: pointer; transition: width var(--motion), scale var(--motion); }
  .quote.open { width: var(--width-name); }
  .quote:active { scale: 0.98; }
  .shade { position: absolute; inset: 0; background: var(--canvas); opacity: 0.45; transition: opacity var(--motion); }
  .quote:hover .shade { opacity: 0.3; }
  .words, .by, .warns { position: relative; }
  .words { min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; transition: filter var(--motion), opacity var(--motion); }
  .line { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 5; line-clamp: 5; overflow: hidden; }
  .open .line { -webkit-line-clamp: 2; line-clamp: 2; }
  .all { display: grid; grid-template-rows: 0fr; opacity: 0; transition: grid-template-rows var(--motion), opacity var(--motion), margin var(--motion); }
  .all > span { min-height: 0; overflow: hidden; width: calc(var(--width-name) - 2 * var(--space-gap)); }
  .open .all { grid-template-rows: 1fr; opacity: 1; margin-top: var(--space-nest); }
  .shut .words { filter: blur(9px); opacity: 0.7; }
  .warns { position: absolute; inset: 0 0 calc(var(--size-control) + var(--space-gap)); display: grid; place-items: center; opacity: 0; transition: opacity var(--motion); pointer-events: none; }
  .shut .warns { opacity: 1; }
  .by { display: flex; align-items: center; gap: var(--space-nest); }
  .who { flex: 1; min-width: 0; }
</style>
