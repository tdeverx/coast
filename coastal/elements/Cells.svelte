<!--
  Lines that belong together, on one piece of glass. Every `Cell` in it is as round as the glass allows.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Stack from '../layout/Stack.svelte';
  import Swap from '../materials/Swap.svelte';
  import Icon from './Icon.svelte';
  import { provideLines, useLines } from './line';
  import Surface from './Surface.svelte';
  import Text from './Text.svelte';
  let { label, title, message, state: how, material = 'glass', disabled = false, children }: {
    /** For a screen reader, when nothing on the page names them. */
    label?: string;
    /** Names them over the glass, where everyone reads it. */
    title?: string;
    /** A few words about all of them, under the glass. */
    message?: string;
    /** `wrong` puts a sign in front of the message, and a screen reader says it at once. */
    state?: 'wrong';
    /** A fill is for cells that already stand in glass. */
    material?: 'glass' | 'fill';
    /** None of them can be used now, like while a form is sent. */
    disabled?: boolean;
    /** Each one a `Cell`. Some that only stand there now and then go in a `Swap`, and the glass grows and shrinks for them. */
    children: Snippet;
  } = $props();
  const id = $props.id(), outer = useLines();
  provideLines({ get disabled() { return disabled || !!outer?.disabled; } });
</script>

<div data-arrives>
  <div class="named">
    {#if title}<div class="beside" data-ends="all" id="{id}-title"><Swap what={title} fit="high">{#snippet children(title)}<Text as="h3">{title}</Text>{/snippet}</Swap></div>{/if}
    <Surface {material} size="panel" nest="tight"><div class="cells" role={label || title ? 'group' : undefined} aria-label={label} aria-labelledby={title && !label ? `${id}-title` : undefined} aria-describedby={message ? `${id}-says` : undefined}>{@render children()}</div></Surface>
  </div>
  <Swap fit="high" id={message || undefined} what={message ? { message, how } : undefined}>{#snippet children({ message, how }, here)}<div class="beside says" data-ends="all" id={here ? `${id}-says` : undefined} role={how && here ? 'alert' : undefined}><Stack across gap="nest">{#if how}<Icon name="closeCircle" size="small" tone="danger" />{/if}<Text role="small" quiet>{message}</Text></Stack></div>{/snippet}</Swap>
</div>

<style>
  .named { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-nest); }
  /* It starts where the icons in the glass do. */
  .beside { --outer-ink: var(--space-gap); }
  .says { padding-block-start: var(--space-nest); }
  /* No grid: there a row is never less than nothing high, and what is closed would leave its gap behind. */
  .cells { display: flex; flex-direction: column; gap: var(--space-tight); }
  /* What comes and goes brings its gap along, and leaves none behind. */
  .cells > :global(.swap) { margin-block-start: calc(-1 * var(--space-tight)); }
  .cells > :global(.swap > .slot) { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-tight); padding-block-start: var(--space-tight); }
</style>
