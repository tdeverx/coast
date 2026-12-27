<!-- What everyone mentions: the more people, the larger the word. The artwork shows through the one that is pointed at, and whoever said it is under it. -->
<script lang="ts">
  import { Heads, Swap, Text } from './kit';
  import type { Mention } from '../rows/said';
  let { all, art }: { all: Mention[]; art: string } = $props();
  let on = $state(0);
  const now = $derived(all[on]!), most = $derived(Math.max(...all.map(({ many }) => many)));
</script>
<div class="mentions">
  <div class="cloud">{#each all as one, i (one.word)}<button class:on={i === on} style:--much={(one.many / most) ** 0.75} style:--art="url('{one.art ?? art}')" onpointerenter={() => (on = i)} onfocus={() => (on = i)} onclick={() => (on = i)}>{one.word}</button>{/each}</div>
  <div class="says"><Swap id={now.word} what={now}>{#snippet children(one)}<div class="one"><Heads faces={one.faces} /><span><Text>“{one.says}”</Text><Text role="small" quiet>{one.many} mention it</Text></span></div>{/snippet}</Swap></div>
</div>
<style>
  .mentions { display: grid; gap: var(--space-gap); width: calc(100vw - var(--space-edge) - max(var(--space-edge), var(--end, 0px))); }
  .cloud { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 var(--space-edge); }
  button { padding: 0.06em 0; border: 0; font: 800 calc(18px + var(--much) * clamp(50px, 7.4vw, 118px))/1.02 var(--font); letter-spacing: -0.04em; color: color-mix(in srgb, var(--ink) var(--opacity-off), transparent); background: var(--art) center / cover no-repeat; -webkit-background-clip: text; background-clip: text; cursor: pointer; transition: color var(--motion); }
  .cloud button { color: color-mix(in srgb, var(--ink) 32%, var(--canvas)); }
  .cloud button.on { color: rgb(255 255 255 / .22); }
  .one { display: flex; align-items: center; gap: var(--space-nest); }
  .says { min-height: var(--size-control); }
</style>
