<!-- Names, each as large as its number. -->
<script lang="ts">
  import { useAside } from './aside.svelte';
  import { aside, LETTER } from './draw';
  import type { Drawn } from './forms';
  import { isMarked } from '../materials/grey';
  let { form, on }: Drawn<'names'> = $props();
  const back = useAside();
  const { h, box, phone, at } = $derived(on), { gap } = $derived(on.tokens);
  const least = $derived(phone ? 11 : 16);
  /** As large as all of them together have room for, and the longest on one line. */
  const most = $derived.by(() => {
    const sizes = (most: number) => form.parts.map(({ much, name }) => ({ size: least + most * Math.pow(much, 0.9), name }));
    for (let most = phone ? 90 : 190; most > 0; most -= 2) {
      let x = 0, line = 0, high = 0;
      for (const { size, name } of sizes(most)) { const w = size * name.length * LETTER + gap; if (w > box.w) { high = Infinity; break; } if (x + w > box.w) { high += line; x = 0; line = 0; } x += w; line = Math.max(line, size * 1.2); }
      if (high + line <= h) return most;
    }
    return 0;
  });
</script>

<div class="names" data-grey={(form.art && isMarked(form.art)) || undefined} style:left="{box.x}px" style:width="{box.w}px" style:height="{h}px" style:--art={form.art ? `url(${JSON.stringify(form.art)})` : undefined}>
  {#each form.parts as { name, much }, i (i)}<span class="comes" class:cut={form.art} {@attach back(() => aside(at, i))} data-at={i} style:--n={i / form.parts.length} style:font-size="{least + most * Math.pow(much, 0.9)}px">{name}</span>{/each}
</div>

<style>
  .names { --art: none; position: absolute; display: flex; flex-wrap: wrap; align-items: baseline; align-content: space-between; justify-content: space-between; column-gap: var(--space-gap); }
  span { font: var(--text-hero-long); letter-spacing: var(--tracking-tight); }
  .cut { color: transparent; background: var(--art) center / cover; background-clip: text; -webkit-background-clip: text; }
</style>
