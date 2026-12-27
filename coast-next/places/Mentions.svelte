<!-- What everyone mentions: the more people, the larger the word. Who said it stands under it. -->
<script lang="ts">
  import { Heads, Swap, Text } from './kit';
  import Word from './Word.svelte';
  import type { Mention } from '../rows/said';
  let { all }: { all: Mention[] } = $props();
  let on = $state(0);
  const now = $derived(all[on]!), most = $derived(Math.max(...all.map(({ many }) => many)));
</script>
<div class="mentions">
  <div class="cloud">{#each all as one, i (one.word)}<Word word={one.word} much={one.many / most} art={one.art} on={i === on} onpoint={() => (on = i)} />{/each}</div>
  <Swap id={now.word} what={now}>{#snippet children(one)}<div class="one"><Heads faces={one.faces} /><span class="said"><Text lines={2}>{one.says}</Text><Text role="small" quiet>{one.many} mention it</Text></span></div>{/snippet}</Swap>
</div>
<style>
  .mentions { display: grid; gap: var(--space-gap); width: calc(100vw - var(--space-edge) - max(var(--space-edge), var(--end, 0px))); }
  .cloud { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: var(--space-edge); row-gap: var(--space-nest); }
  .one { display: flex; align-items: center; gap: var(--space-nest); min-height: var(--size-control); }
  .said { display: grid; }
</style>
