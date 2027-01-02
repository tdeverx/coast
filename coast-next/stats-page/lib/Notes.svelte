<!-- About the idea, not part of it: what it needs, and what of it could be a widget later. -->
<script lang="ts">
  import { Text, screen } from '../../../coastal';
  let { needs, widget, flows = false }: { needs: string; widget: string; /** At the end of a page that scrolls. */ flows?: boolean } = $props();
</script>

<div class="notes" class:phone={screen.phone} class:flows><Text as="p" role="small">{needs}</Text><Text as="p" role="small">{widget}</Text></div>

<style>
  .notes { position: absolute; z-index: 1; inset: auto var(--space-edge) var(--space-edge); display: flex; align-items: end; justify-content: space-between; opacity: var(--opacity-rest); pointer-events: none; }
  .notes > :global(*) { max-width: calc(var(--size-panel) * 0.8); }
  .notes > :global(:last-child) { text-align: end; }
  .phone { bottom: calc(2 * var(--space-edge) + var(--size-control)); gap: var(--space-gap); }
  .flows { position: static; margin-top: var(--space-gap); }
</style>
