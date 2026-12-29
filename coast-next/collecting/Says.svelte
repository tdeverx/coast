<!-- What is said over something in 3D: in the middle of its foot, words first, then what to do. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Stack, Swap, Text } from '../../coastal';
  let { title, line, art, children }: { title?: string; line?: string; art?: string; children?: Snippet } = $props();
</script>

<div class="says">
  <Stack center>
    <Swap id={`${title} ${line}`} what={{ title, line, art }}>{#snippet children(now)}<Stack center gap="tight">
      {#if now.art}<img src={now.art} alt="" />{/if}
      {#if now.title}<Text as="h2" role="title">{now.title}</Text>{/if}
      {#if now.line}<Text role="read" quiet>{now.line}</Text>{/if}
    </Stack>{/snippet}</Swap>
    {#if children}<div class="does"><Stack across>{@render children()}</Stack></div>{/if}
  </Stack>
</div>

<style>
  .says { position: absolute; left: 0; right: 0; bottom: var(--space-edge); pointer-events: none; }
  .does { pointer-events: auto; justify-self: center; align-self: center; }
  img { width: var(--size-dial); height: var(--size-dial); }
</style>
