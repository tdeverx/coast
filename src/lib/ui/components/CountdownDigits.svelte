<script lang="ts">
  let { value }: { value: number | string } = $props();
</script>
  <span class="digit" aria-hidden="true">{#each [...String(value)].reverse() as character,index(index)}<span class="digit-place">{#key character}<span class="glyph">{character}</span>{/key}</span>{/each}</span>

<style>
  .digit{display:flex;flex-direction:row-reverse;align-items:center;justify-content:center;position:relative;overflow:hidden;min-width:calc(2ch + 12px);padding-inline:6px;height:1.2em;font-size:var(--text-playback-countdown);line-height:var(--leading-solid);font-weight:var(--weight-strong);font-variant-numeric:tabular-nums;}
  .digit-place{display:grid;place-items:center;width:1ch;}
  .glyph{grid-area:1/1;display:block;}

  @media(prefers-reduced-motion:no-preference){.glyph{animation:resolve 440ms ease-out both;}}
  @keyframes resolve{from{filter:blur(5px);opacity:0;transform:translateY(15%);}to{filter:none;opacity:1;transform:translateY(0);}}
</style>
