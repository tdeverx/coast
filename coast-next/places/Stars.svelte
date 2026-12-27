<!-- What someone gave, in one star and a number, or a cross-section of five. -->
<script lang="ts">
  import { Icon, Text } from '../../coastal';
  let { value }: { value: number } = $props();
</script>
<span class="stars"><Icon name="star" size="small" tone="warning" on /><Text counts>{value}</Text></span>
<style>.stars { display: inline-flex; align-items: center; gap: var(--space-tight); }</style>
