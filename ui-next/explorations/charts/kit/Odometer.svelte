<!-- A lifetime total on wheels. The last wheel is the tenth, and it is the one you see moving. -->
<script lang="ts">
  let { value, places = 4, label }: { value: number; places?: number; label: string } = $props();
  const wheels = $derived([...String(Math.round(value * 10)).padStart(places + 1, '0')]);
</script>
<span class="odo" role="img" aria-label={label}>{#each wheels as d, i (wheels.length - i)}<span class="w" class:tenth={i === wheels.length - 1}><span style:--d={+d}>{#each '0123456789' as n}<b>{n}</b>{/each}</span></span>{/each}</span>
<style>
  .odo { display: inline-flex; gap: 1px; padding: 3px; border-radius: 6px; background: #000; box-shadow: inset 0 2px 4px #000, 0 1px 0 rgb(255 255 255 / .14); } .w { position: relative; width: 15px; height: 21px; overflow: hidden; border-radius: 2.5px; background: linear-gradient(#0c0d11, #343843 48%, #0c0d11); color: #fff; font: 700 14px/21px var(--chart-family); text-align: center; } .w > span { display: grid; transform: translateY(calc(var(--d) * -21px)); transition: transform var(--move); } b { font: inherit; } .tenth { background: linear-gradient(#8c8f98, #f7f8fb 48%, #8c8f98); color: #14161d; } .w::after { content: ''; position: absolute; inset: 0; background: linear-gradient(rgb(0 0 0 / .6), transparent 30% 70%, rgb(0 0 0 / .6)); }
</style>
