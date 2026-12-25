<!-- A run of parts, like the episodes of a series, cut out of one picture. It comes to light part by part as you get on, and is whole at the end. -->
<script lang="ts">
  let { groups, art, done, on }: {
    /** How many parts each row has, like the seasons. */
    groups: number[];
    art: string;
    /** How many are behind you. The next one has a line round it. */
    done: number;
    on?: number;
  } = $props();
  const rows = $derived(groups.map((many, row) => ({ many, from: groups.slice(0, row).reduce((sum, one) => sum + one, 0) })));
</script>

<span class="reveal" style:--rows={groups.length}>{#each rows as { many, from }, row (row)}<span class="row" style:--many={many} style:--row={row}>{#each { length: many } as _, i (i)}{@const at = from + i}
  <span class="part" class:back={at >= done && at !== on} class:next={at === done} class:on={at === on} data-i={at} data-corner style:--i={i}><span class="art"><img src={art} alt="" draggable="false" /></span></span>
{/each}</span>{/each}</span>

<style>
  .reveal { --rows: 1; position: absolute; inset: 0; display: grid; grid-auto-rows: minmax(0, 1fr); gap: var(--space-tight); }
  .row { --row: 0; --many: 1; display: grid; grid-template-columns: repeat(var(--many), minmax(0, 1fr)); gap: var(--space-tight); min-width: 0; }
  .part { --i: 0; --corner: calc(var(--outer-corner, var(--radius)) / 2); --side: var(--size-control); position: relative; min-width: 0; }
  .art { position: absolute; inset: 0; border-radius: inherit; corner-shape: inherit; overflow: clip; }
  /* Each shows its own piece of the one picture. */
  img { position: absolute; left: calc(-100cqw * var(--i) / var(--many)); top: calc(-1 * 100cqh * var(--row) / var(--rows)); width: 100cqw; height: 100cqh; max-width: none; object-fit: cover; }
  .art::after { content: ''; position: absolute; inset: 0; background: transparent; transition: background var(--motion); }
  .back > .art::after { background: var(--fill-shade); }
  .next, .on { outline: var(--size-line) solid var(--ink); }
</style>
