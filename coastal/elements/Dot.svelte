<!-- A small sign of how something is, beside the word that says it. The word does the telling, the colour only helps. -->
<script lang="ts">
  let { tone }: {
    /** Well or there, wants a look or away, wrong or busy, good to know or open to company. Without one it is only an outline. */
    tone?: 'success' | 'warning' | 'danger' | 'info';
  } = $props();
</script>

<span class="dot" data-tone={tone} aria-hidden="true"></span>

<style>
  .dot { box-sizing: border-box; flex: none; width: var(--space-nest); height: var(--space-nest); border: var(--size-line) solid currentColor; border-radius: var(--radius-round); transition: background var(--motion); }
  [data-tone] { border: 0; }
  [data-tone='success'] { background: var(--success); }
  [data-tone='warning'] { background: var(--warning); }
  [data-tone='danger'] { background: var(--danger); }
  [data-tone='info'] { background: var(--info); }
</style>
