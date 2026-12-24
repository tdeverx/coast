<!-- One or several out of a list, in one line: what is chosen stands at its end, the choices come up next to it. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Cell from './Cell.svelte';
  import type { IconName } from './Icon.svelte';
  type Choice = { value: string; label: string; icon?: IconName; line?: string; art?: string; disabled?: boolean };
  let { label, icon, line, options, value = $bindable(), empty = 'Choose', all, disabled = false, busy = false, name, more, onchange }: {
    label: string;
    icon?: IconName;
    /** One line under the label. */
    line?: string;
    options: Choice[];
    /** The one that is chosen. A list means several can be, and the choices stay open. */
    value: string | string[] | undefined;
    /** What it says while nothing is chosen. */
    empty?: string;
    /** For several that are too many to name: what it says when every one is chosen. Two or more of them are then counted. */
    all?: string;
    disabled?: boolean;
    busy?: boolean;
    /** Sends it along with a form under this name. */
    name?: string;
    /** More `Cell`s under the choices, like one to type something else in. */
    more?: Snippet;
    onchange?: (value: string | string[]) => void;
  } = $props();
  const chosen = $derived(Array.isArray(value) ? value : value === undefined || value === '' ? [] : [value]);
  // Something typed in is not one of the choices, and says itself.
  const counted = $derived(all && Array.isArray(value) && chosen.length > 1 ? (chosen.length === options.length ? all : `${chosen.length} of ${options.length}`) : undefined);
  const says = $derived(counted ?? (chosen.map((one) => options.find((option) => option.value === one)?.label ?? one).join(', ') || empty));
  function pick(one: string) {
    value = !Array.isArray(value) ? one : value.includes(one) ? value.filter((other) => other !== one) : [...value, one];
    onchange?.(value);
  }
</script>

{#snippet choices()}
  {#each options as option (option.value)}<Cell label={option.label} icon={option.icon} art={option.art} line={option.line} disabled={option.disabled} pressed={chosen.includes(option.value)} keeps={Array.isArray(value)} onclick={() => pick(option.value)} />{/each}
  {@render more?.()}
{/snippet}

<Cell {label} {icon} {line} {disabled} {busy} value={says} menu={choices} />
{#if name}{#each chosen as one (one)}<input type="hidden" {name} value={one} {disabled} />{/each}{/if}
