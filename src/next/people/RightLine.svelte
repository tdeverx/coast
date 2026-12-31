<!-- One thing someone can or cannot do, the same line for a group and for one person. -->
<script lang="ts">
  import { Cell, Picker, Switch } from 'coastal';
  import { says, type Right, type RightValue } from '#lib/auth/rights.js';
  import { choices, iconOf, picked, valueOf, type Library } from './access';
  let { right, value, server = false, libraries, names = {}, line, disabled = false, onreset, onchange }: {
    right: Right; value: RightValue;
    /** Whether it can be left to the server. */
    server?: boolean;
    /** The ones there are to choose from, once they are known. */
    libraries?: Library[];
    names?: Record<string, string>;
    /** Why it is that, when it is not simply what the group says. */
    line?: string;
    disabled?: boolean;
    onreset?: () => void;
    onchange: (value: RightValue) => void;
  } = $props();
  const icon = $derived(iconOf(right)), { label, kind, needs } = $derived(right);
  const some = $derived(Array.isArray(value) ? value : []), shelves = $derived((libraries ?? []).map(({ ItemId, Name }) => ({ value: ItemId, label: Name ?? 'A library' })));
  /** In the order of the server, so the same ones are always the same. */
  const those = (ids: string[]) => [...shelves.map(({ value }) => value).filter((id) => ids.includes(id)), ...ids.filter((id) => !shelves.some(({ value }) => value === id))];
</script>

{#snippet whole()}<Cell label="All, also new ones" pressed={value === 'all'} keeps onclick={() => onchange(value === 'all' ? shelves.map(({ value }) => value) : 'all')} />{/snippet}

{#if kind === 'switch'}<Cell {icon} {label} {line} long {onreset} {disabled}><Switch bind:on={() => value === true, (on) => onchange(on)} /></Cell>
{:else if kind === 'libraries' && libraries && !disabled}
  <Picker {icon} {label} {line} long {onreset} options={shelves} all="Every one now" empty={says(right, value === 'all' ? 'all' : [])} more={whole} bind:value={() => some, (ids) => onchange(those(ids as string[]))} />
{:else if kind === 'hours' || kind === 'libraries'}<Cell {icon} {label} {line} long {onreset} {disabled} value={says(right, value, names)} />
{:else}<Picker {icon} {label} line={line ?? needs} long {onreset} {disabled} options={choices(right, value, server)} bind:value={() => picked(value), (to) => onchange(valueOf(right, to as string))} />{/if}
