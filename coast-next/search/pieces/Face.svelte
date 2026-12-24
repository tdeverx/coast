<!-- A person. The dot says whether they are there. -->
<script lang="ts">
  let { name, on }: { name: string; on: string } = $props();
</script>

<span class="face"><b>{name[0]}</b><i data-on={on}></i></span>

<style>
  .face { position: relative; display: grid; place-items: center; flex: none; width: calc(var(--size-control) - var(--space-nest)); aspect-ratio: var(--shape-square); border-radius: var(--radius-round); background: var(--fill-quiet); }
  b { font: var(--text-title); }
  i { position: absolute; inset: auto 0 0 auto; width: var(--space-nest); height: var(--space-nest); border-radius: var(--radius-round); background: color-mix(in srgb, var(--ink) var(--opacity-shade), transparent); }
  [data-on='Online'] { background: var(--success); }
  [data-on='Away'] { background: var(--warning); }
  [data-on='Busy'] { background: var(--danger); }
</style>
