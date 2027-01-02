<!-- What a page says right now: one number or name, and one line under it. It changes in its place, along with what is pointed at. -->
<script lang="ts">
  import { Stack, Swap, Text, screen } from '../../../coastal';
  let { big, line, narrow = false }: { big: string; line: string; /** Leaves the middle of the page free, on a wide screen. */ narrow?: boolean } = $props();
</script>

<div class="says" class:narrow={narrow && !screen.phone} aria-live="polite"><Swap id="{big} {line}" what={{ big, line }}>{#snippet children(now)}<Stack gap="nest"><Text as="h1" role="hero" counts>{now.big}</Text><Text as="p" lines={2}>{now.line}</Text></Stack>{/snippet}</Swap></div>

<style>
  .says { position: absolute; z-index: 1; top: calc(2 * var(--space-edge) + var(--size-control)); inset-inline: var(--space-edge); pointer-events: none; }
  .narrow { max-width: 27vw; } /* by hand: up to where the picture begins */
</style>
