<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';
  import { useSegments } from './segments';

  type Props = Omit<HTMLButtonAttributes, 'value' | 'role' | 'children'> & { value: string; children?: Snippet };
  let { value, disabled, onclick, children, ...attributes }: Props = $props();
  const context = useSegments();
  if (!context) throw new Error('GlassSegmentedItem must be inside a GlassSegmented.');
  const selected = $derived(context.value === value);
</script>

<button {...attributes} type="button"
  role={context.kind === 'tabs' ? 'tab' : 'radio'}
  aria-selected={context.kind === 'tabs' ? selected : undefined}
  aria-checked={context.kind === 'radio' ? selected : undefined}
  tabindex={context.roving === value ? 0 : -1} disabled={disabled || context.disabled}
  data-lg-segment="" data-value={value} data-selected={selected ? '' : undefined}
  onclick={(e) => { onclick?.(e); if (!e.defaultPrevented && !context.consumeClick()) context.select(value); }}
>
  {@render children?.()}
</button>
