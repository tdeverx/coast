<!--
  One line in `Cells`: what it is on the left, what it says or does on the right.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Shimmer from '../materials/Shimmer.svelte';
  import Icon, { type IconName } from './Icon.svelte';
  import Stack from '../layout/Stack.svelte';
  import Surface from './Surface.svelte';
  import Text from './Text.svelte';
  let { label, icon, line, value, opens = false, pressed, disabled, busy, onclick, children }: {
    label: string;
    icon?: IconName;
    /** One line under the label. */
    line?: string;
    /** What it is set to, quietly on the right. */
    value?: string;
    /** Leads to more, and says so with an arrow. */
    opens?: boolean;
    /** The one chosen in a list. It gets a tick. */
    pressed?: boolean;
    disabled?: boolean;
    busy?: boolean;
    /** Makes the whole line one button. Leave it out when the line holds a control of its own. */
    onclick?: (event: MouseEvent) => void;
    /** A control of its own, at the end. */
    children?: Snippet;
  } = $props();
</script>

{#snippet name()}<Stack across gap="nest">{#if icon}<Icon name={icon} />{/if}<span><Text>{label}</Text>{#if line}<Text role="small" quiet>{line}</Text>{/if}</span></Stack>{/snippet}

<Surface material="none" nest="tight" {pressed} {disabled} {busy} {onclick}>
  <span class="cell" data-ends>
    <span class="name">{#if onclick}<Shimmer>{@render name()}</Shimmer>{:else}{@render name()}{/if}</span>
    {#if value}<Text quiet>{value}</Text>{/if}
    {@render children?.()}
    {#if pressed}<Icon name="check" />{:else if opens}<Icon name="right" />{/if}
  </span>
</Surface>

<style>
  /* What it holds stays one control high, and the cell grows round it. */
  .cell { --outer-height: var(--size-control); display: flex; align-items: center; gap: var(--space-nest); width: 100%; min-width: 0; }
  .name { flex: 1; min-width: 0; }
</style>
