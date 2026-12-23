<!-- NEW. One badge for every count, in the approved badge label size. -->
<script lang="ts">
  let { value, tone = 'plain' }: { value: number | string; tone?: 'plain' | 'gold' | 'live' } = $props();
</script>
<span class="count nums" data-tone={tone}>{value}</span>
<style>
  .count { display: inline-grid; place-items: center; min-width: 20px; height: 20px; padding-inline: 6px; border-radius: 99px; font: 750 11px/1 var(--font-sans); background: rgb(255 255 255 / .16); color: #fff; }
  [data-tone=gold] { background: linear-gradient(105deg, #e8921c, var(--invite-gold)); color: #241300; } [data-tone=live] { background: var(--live); color: #00210f; }
</style>
