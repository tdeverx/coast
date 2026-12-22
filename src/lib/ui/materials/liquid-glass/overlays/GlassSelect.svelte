<script lang="ts">
  import { SvelteMap } from 'svelte/reactivity';
  import { untrack } from 'svelte';
  import OverlayRoot from './OverlayRoot.svelte';
  import { provideSelect, type SelectState, type GlassSelectProps } from './state';
  let { value, defaultValue = null, onValueChange, open, defaultOpen, onOpenChange,
    placeholder, disabled = false, invalid = false, required = false,
    name, autoComplete, form, children }: GlassSelectProps = $props();
  let local = $state<string | null>(untrack(() => defaultValue));
  const options = new SvelteMap<string, { label: NonNullable<SelectState['option']>['label']; icon?: NonNullable<SelectState['option']>['icon'] }>();
  const select: SelectState = {
    get value() { return value === undefined ? local : value; },
    get option() { return options.get(select.value ?? ''); },
    get disabled() { return disabled; },
    get invalid() { return invalid; },
    get required() { return required; },
    get placeholder() { return placeholder; },
    register(key, option) {
      options.set(key, option);
      // Popup parts unmount; retain label/icon for the trigger while it is closed.
      return () => {};
    },
    choose(next) {
      if (next === select.value) return;
      if (value === undefined) local = next;
      onValueChange?.(next);
    },
  };
  provideSelect(select);
</script>

<OverlayRoot {open} {defaultOpen} {onOpenChange}>
  {@render children?.()}
</OverlayRoot>
{#if name}<input type="hidden" {name} {form} autocomplete={autoComplete} value={select.value ?? ''} {disabled} {required} />{/if}
