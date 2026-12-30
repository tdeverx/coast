<!-- On or off, at once. Hold it and clear glass comes up over the thumb and slides along with the hand. Stands in a `Cell`, which names it. -->
<script lang="ts">
  import GlassSwitch from '../materials/liquid-glass/GlassSwitch.svelte';
  import { lifted } from '../materials/materials';
  import { useTheme } from '../materials/theme';
  import { useLine } from './line';
  let { on = $bindable(false), label, disabled = false, name, value = 'on', onchange }: {
    on?: boolean;
    /** For a screen reader, when it does not stand in a `Cell`. */
    label?: string;
    disabled?: boolean;
    /** Sends `value` along with a form under this name while it is on. */
    name?: string;
    value?: string;
    onchange?: (on: boolean) => void;
  } = $props();
  const here = useTheme(), line = useLine();
  const off = $derived(disabled || !!line?.disabled || !!line?.busy);
  const put = (next: boolean) => { on = next; onchange?.(next); };
  $effect(() => line?.holds(() => put(!on)));
</script>

<span class="switch"><GlassSwitch {...lifted(here())} checked={on} onCheckedChange={put} disabled={off} {name} {value} aria-label={label} aria-labelledby={label ? undefined : line?.id} /></span>

<style>
  .switch {
    --lg-switch-height: var(--size-control-small);
    --lg-switch-width: calc(2 * var(--lg-switch-height) + var(--space-nest));
    --lg-switch-thumb-width: calc(var(--lg-switch-height) + var(--space-nest));
    --lg-switch-inset: var(--size-line);
    --lg-switch-off: var(--fill-quiet);
    --lg-switch-on: color-mix(in srgb, var(--success) var(--opacity-shade), transparent);
    --lg-switch-thumb: var(--ink);
    --lg-thumb-shadow: none;
    --lg-disabled-opacity: var(--opacity-off);
    display: flex;
    pointer-events: auto;
  }
  /* By day the ink is dark, and so would the round one be on its green. */
  :global(:root[data-scheme='light']) .switch { --lg-switch-thumb: var(--canvas); }
</style>
