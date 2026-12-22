<script lang="ts" module>
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';
  export type GlassTabProps = Omit<HTMLButtonAttributes, 'children' | 'value'> & {
    value: string;
    icon: Snippet;
    label: string | Snippet;
  };
</script>
<script lang="ts">
  import { useTabBar } from './tab-context';
  let { value, icon, label, disabled, type = 'button', onclick, ...attrs }: GlassTabProps = $props();
  const bar = useTabBar();
  const selected = $derived(bar?.value() === value);
</script>
<button {...attrs} {type} role="tab" tabindex={bar?.focusValue() === value ? 0 : -1}
  aria-selected={selected} disabled={disabled || bar?.disabled()}
  data-lg-segment data-lg-tab data-value={value} data-selected={selected ? '' : undefined}
  onclick={(event) => {
    if (event.detail > 0 && bar?.consumeClick()) return;
    onclick?.(event);
    if (!event.defaultPrevented) bar?.activate(value);
  }}>
  <span data-lg-tab-icon aria-hidden="true">{@render icon()}</span>
  <span data-lg-tab-label>{#if typeof label === 'string'}{label}{:else}{@render label()}{/if}</span>
</button>
