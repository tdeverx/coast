<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import GlassMenuItem from './GlassMenuItem.svelte';
  import { readSelect, type Content } from './state';
  type Props = Omit<ComponentProps<typeof GlassMenuItem>, 'role' | 'selected' | 'trailing' | 'subtitle'> & {
    value: string; textValue?: string; description?: Content;
  };
  let { value, textValue, description, icon, onSelect, children, ...rest }: Props = $props();
  const state = readSelect();
  if (!state) throw new Error('Place this option inside GlassSelect.');
  const select = state;
  $effect(() => select.register(value, { label: textValue ?? children ?? value, icon }));
</script>

<GlassMenuItem {...rest} role="option" selected={select.value === value} icon={icon} label={textValue} subtitle={description}
  trailing={select.value === value ? 'check' : undefined} onSelect={(event) => {
    onSelect?.(event);
    if (!event.defaultPrevented) select.choose(value);
  }}>
  {#if children}{@render children()}{:else}{textValue ?? value}{/if}
</GlassMenuItem>
