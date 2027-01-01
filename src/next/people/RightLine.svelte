<!-- One thing someone can or cannot do, the same line for Everyone, a group and one person. -->
<script lang="ts">
  import { Cell, Picker, Switch } from 'coastal';
  import { says, type Right, type RightValue } from '#lib/auth/rights.js';
  import Setting from '../settings/Setting.svelte';
  import type { Value } from '../settings/kinds';
  import type { Sets } from '../settings/sets';
  import { choices, iconOf, picked, valueOf, type Library } from './access';
  let { right, value, server = false, everyone, libraries, names = {}, line, disabled = false, onreset, onchange }: {
    right: Right; value: RightValue;
    /** Whether a feature can be left to Everyone. */
    server?: boolean;
    /** For what Jellyfin keeps, in a group: whether the group leaves it to Everyone, and how it does. `value` is what it comes to. */
    everyone?: { on: boolean; onleave: () => void };
    /** The ones there are to choose from, once they are known. */
    libraries?: Library[];
    names?: Record<string, string>;
    /** Why it is that, when it is not simply what the group says. */
    line?: string;
    disabled?: boolean;
    onreset?: () => void;
    onchange: (value: RightValue) => void;
  } = $props();
  const icon = $derived(iconOf(right)), { label, kind, needs, setting } = $derived(right);
  const some = $derived(Array.isArray(value) ? value : []), shelves = $derived((libraries ?? []).map(({ ItemId, Name }) => ({ value: ItemId, label: Name ?? 'A library' })));
  /** In the order of the server, so the same ones are always the same. */
  const those = (ids: string[]) => [...shelves.map(({ value }) => value).filter((id) => ids.includes(id)), ...ids.filter((id) => !shelves.some(({ value }) => value === id))];

  // Where there is something to pick, As everyone is one of the choices, and the line says what that comes to.
  const same = 'everyone', as = { value: same, label: 'As everyone' };
  const pair = [{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }], isSwitch = $derived(kind === 'switch' || setting?.kind === 'switch');
  const picks = $derived(everyone && (isSwitch ? pair : setting?.kind === 'choice' ? setting.options : kind === 'age' || kind === 'bitrate' ? choices(right, value) : undefined));
  const pick = (to: string) => (to === same ? everyone!.onleave() : onchange(isSwitch ? to === 'on' : setting ? to : valueOf(right, to)));
  /** One of Jellyfin's own settings, for the line every page of settings draws. Its libraries are those of the server. */
  const drawn = $derived(setting && { ...setting, line: line ?? ([everyone?.on && 'As everyone', setting.line].filter(Boolean).join(', ') || undefined) });
  const sets: Sets = {
    value: () => value as Value, set: (_, to) => onchange(to), off: () => false, changed: () => !!onreset, back: () => onreset?.(), of: (all) => all,
    options: ({ id }) => (id === 'EnableContentDeletionFromFolders' ? [...shelves, ...some.filter((id) => !shelves.some(({ value }) => value === id)).map((id) => ({ value: id, label: names[id] ?? 'A library' }))] : undefined),
  };
</script>

{#snippet whole()}<Cell label="All, also new ones" pressed={value === 'all'} keeps onclick={() => onchange(value === 'all' ? shelves.map(({ value }) => value) : 'all')} />{#if everyone}<Cell label={as.label} pressed={everyone.on} onclick={everyone.onleave} />{/if}{/snippet}

{#if picks}<Picker {icon} {label} line={line ?? (everyone!.on ? `${says(right, value, names)} for everyone` : setting?.line)} long {onreset} {disabled} options={[as, ...picks]} bind:value={() => (everyone!.on ? same : setting && !isSwitch ? (value as string) : picked(value)), (to) => pick(to as string)} />
{:else if drawn}<Setting setting={drawn} settings={sets} {disabled} back />
{:else if kind === 'switch'}<Cell {icon} {label} {line} long {onreset} {disabled}><Switch bind:on={() => value === true, (on) => onchange(on)} /></Cell>
{:else if kind === 'libraries' && libraries && !disabled}
  <Picker {icon} {label} line={line ?? (everyone?.on ? as.label : undefined)} long {onreset} options={shelves} all="Every one now" empty={says(right, value === 'all' ? 'all' : [])} more={whole} bind:value={() => some, (ids) => onchange(those(ids as string[]))} />
{:else if kind === 'hours' || kind === 'libraries'}<Cell {icon} {label} line={line ?? (everyone?.on ? as.label : undefined)} long {onreset} {disabled} value={says(right, value, names)} />
{:else}<Picker {icon} {label} line={line ?? needs} long {onreset} {disabled} options={choices(right, value, server)} bind:value={() => picked(value), (to) => onchange(valueOf(right, to as string))} />{/if}
