<!-- A name and the line that belongs to it, one line each. The same under a picture, beside one, and in a row. -->
<script lang="ts">
  import Heads from './Heads.svelte';
  import Link from './Link.svelte';
  import type { By } from './note';
  import Text from './Text.svelte';
  let { name, line, by, under = false, center = false, as = 'span' }: {
    name: string;
    /** What belongs to it, quieter. */
    line?: string;
    /** Who it is about, on a line of their own: their face, their name, which leads to them, and what they did. */
    by?: By;
    /** Under a picture: as wide as that, however long the name is. */
    under?: boolean;
    /** In the middle, under something round. */
    center?: boolean;
    /** What the name means, which changes nothing about how it looks. */
    as?: 'span' | 'p' | 'h2' | 'h3';
  } = $props();
</script>

<span class="named" class:under class:center><Text {as} lines={1}>{name}</Text>{#if line}<Text role="small" quiet lines={1}>{line}</Text>{/if}{#if by}<span class="by"><Heads small faces={[by]} />{#if by.href}<Link role="small" label={by.name} href={by.href} />{:else}<Text role="small" lines={1}>{by.name}</Text>{/if}{#if by.did}<Text role="small" quiet lines={1}>{by.did}</Text>{/if}</span>{/if}</span>

<style>
  .named { display: block; min-width: 0; }
  .under { width: 0; min-width: 100%; }
  .center { text-align: center; }
  .by { display: flex; align-items: center; gap: var(--space-tight); min-width: 0; margin-top: var(--space-tight); }
  .center .by { justify-content: center; }
</style>
