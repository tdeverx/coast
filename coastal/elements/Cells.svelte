<!--
  Lines that belong together, on one piece of glass. Every `Cell` in it is as round as the glass allows.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Stack from '../layout/Stack.svelte';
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
    /** Each one a `Cell`. */
    children: Snippet;
  } = $props();
  const id = $props.id(), outer = useLines();
  provideLines({ get disabled() { return disabled || !!outer?.disabled; } });
</script>

<div data-arrives>
  <!-- One way to draw it: when a message comes, the lines are still the same ones, with what was typed and the keyboard in them. -->
  <div class="named">
    {#if title}<div class="beside" data-ends="all" id="{id}-title"><Text as="h3">{title}</Text></div>{/if}
    <Surface {material} size="panel" nest="tight"><div class="cells" role={label || title ? 'group' : undefined} aria-label={label} aria-labelledby={title && !label ? `${id}-title` : undefined} aria-describedby={message ? `${id}-says` : undefined}>{@render children()}</div></Surface>
    {#if message}<div class="beside" data-ends="all" id="{id}-says" role={how ? 'alert' : undefined}><Stack across gap="nest">{#if how}<Icon name="closeCircle" size="small" tone="danger" />{/if}<Text role="small" quiet>{message}</Text></Stack></div>{/if}
  </div>
</div>

<style>
  .named { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-nest); }
  /* It starts where the icons in the glass do. */
  .beside { --outer-ink: var(--space-gap); }
  .cells { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-tight); }
</style>
