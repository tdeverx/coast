<!-- One or several out of a list, in one line: what is chosen stands at its end, the choices come up next to it. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Cell from './Cell.svelte';
  import type { IconName } from './Icon.svelte';
  type Choice = { value: string; label: string; icon?: IconName; line?: string; art?: string; disabled?: boolean; group?: string };
  let { label, icon, line, long = false, options, value = $bindable(), empty = 'Choose', all, disabled = false, busy = false, name, more, onreset, onchange }: {
    label: string;
    /** Without one, the line shows the picture of what is chosen, if that can only be one. */
    icon?: IconName;
    /** One line under the label. */
    line?: string;
    /** The label and the line go on over more lines instead of being cut off, like in a `Cell`. */
    long?: boolean;
    /** Choices with the same `group` stand together under its name, so keep them next to each other. */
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
    /** Brings back what was chosen at first. Hand it over only while something else is: the first line of the choices then does it. */
    onreset?: () => void;
    onchange?: (value: string | string[]) => void;
  } = $props();
  const chosen = $derived(Array.isArray(value) ? value : value === undefined || value === '' ? [] : [value]);
  // Something typed in is not one of the choices, and says itself.
  const counted = $derived(all && Array.isArray(value) && chosen.length > 1 ? (chosen.length === options.length ? all : `${chosen.length} of ${options.length}`) : undefined);
  const says = $derived(counted ?? (chosen.map((one) => options.find((option) => option.value === one)?.label ?? one).join(', ') || empty));
  const one = $derived(!Array.isArray(value) && chosen.length === 1 ? options.find(({ value }) => value === chosen[0]) : undefined);
  function pick(one: string) {
    value = !Array.isArray(value) ? one : value.includes(one) ? value.filter((other) => other !== one) : [...value, one];
    onchange?.(value);
  }
</script>

{#snippet choices()}
  {#each options as option, i (option.value)}{#if option.group && option.group !== options[i - 1]?.group}<Cell heading label={option.group} />{/if}<Cell label={option.label} icon={option.icon} art={option.art} line={option.line} disabled={option.disabled} pressed={chosen.includes(option.value)} keeps={Array.isArray(value)} onclick={() => pick(option.value)} />{/each}
  {@render more?.()}
{/snippet}

<Cell {label} icon={icon ?? one?.icon} art={icon ? undefined : one?.art} {line} {long} {onreset} {disabled} {busy} value={says} menu={choices} />
{#if name}{#each chosen as one (one)}<input type="hidden" {name} value={one} {disabled} />{/each}{/if}
