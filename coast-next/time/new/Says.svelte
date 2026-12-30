<!-- What a page says right now: one number or name, and one line under it. It changes in its place, along with what is pointed at. -->
<script lang="ts">
  import { Cutout, Stack, Swap, Text } from '../../../coastal';
  let { big, line, art, id = big, middle = false }: { big: string; line?: string; /** Shows through the number. */ art?: string; id?: string; /** In the middle of the page. */ middle?: boolean } = $props();
</script>

<div class="says" class:middle><Swap {id} what={{ big, line, art }}>{#snippet children(now)}<Stack gap="nest">{#if now.art}<Cutout large text={now.big} art={now.art} />{:else}<Text as="h1" role="hero">{now.big}</Text>{/if}{#if now.line}<Text as="p" lines={2}>{now.line}</Text>{/if}</Stack>{/snippet}</Swap></div>

<style>
  .says { position: absolute; z-index: 102; top: calc(2 * var(--space-edge) + var(--size-control)); inset-inline: var(--space-edge); pointer-events: none; }
  .middle { text-align: center; }
</style>
