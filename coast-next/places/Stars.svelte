<!-- What someone gave, as one star and a number. -->
<script lang="ts">
  import { Icon, Text } from './kit';
  let { value }: { value: number } = $props();
</script>
<span class="stars"><Icon name="star" size="small" tone="warning" on /><Text counts>{value}</Text></span>
<style>.stars { display: inline-flex; align-items: center; gap: var(--space-tight); }</style>
