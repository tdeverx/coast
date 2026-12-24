<script lang="ts">let { value = 0, colour = '#fff' }: { value?: number; colour?: string } = $props();</script>
<span class="bar" style:--v={value} style:--c={colour}></span>
<style>.bar { display: block; height: 3px; border-radius: 9px; background: rgb(255 255 255 / .2); overflow: hidden; } .bar::after { content: ''; display: block; height: 100%; border-radius: inherit; background: var(--c); transform-origin: left; width: calc(var(--v) * 100%); transition: width var(--move); }</style>
