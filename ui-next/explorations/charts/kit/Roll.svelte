<!-- A number that rolls to its next value, digit by digit, like the wheels of a timer. -->
<script lang="ts">
  let { value }: { value: string } = $props();
  // Digits keep their place from the right, so 9 to 10 grows a wheel and moves none.
  const parts = $derived([...value].map((c, i) => ({ c, key: `${value.length - i}${/\d/.test(c) ? 'd' : c}` })));
</script>
<span class="roll"><span class="said">{value}</span><span class="wheels" aria-hidden="true">{#each parts as p (p.key)}{#if /\d/.test(p.c)}<span class="cell"><i>{p.c}</i><span style:--d={+p.c}>{#each '0123456789' as n}<b>{n}</b>{/each}</span></span>{:else}<span class="mark" class:gap={p.c === ' '}>{p.c}</span>{/if}{/each}</span></span>
<style>
  .roll { position: relative; display: inline-block; white-space: pre; font-variant-numeric: proportional-nums; }
  .gap { display: inline-block; width: .24em; }
  .said { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .cell { position: relative; display: inline-block; overflow: hidden; padding-inline: .12em; margin-inline: -.12em; mask-image: linear-gradient(transparent 7%, #000 16%, #000 84%, transparent 93%); vertical-align: top; height: 1lh; }
  .cell > i { visibility: hidden; font-style: normal; }
  .cell > span { position: absolute; top: 0; left: 50%; margin-left: -1em; width: 2em; text-align: center; display: grid; transform: translateY(calc(var(--d) * -1lh)); transition: transform var(--move); }
  .cell b { font: inherit; height: 1lh; }
</style>
