<!-- One setting, the same line wherever it is shown. It counts at once. The few that open something up to others ask first. -->
<script lang="ts">
  import { Cell, Field, Picker, Slider, Switch } from '../../coastal';
  import type { Setting, Values } from './list.svelte';
  import { asker } from './ask.svelte';
  import type { Value } from './kinds';
  let { setting, settings, disabled = false, back = false }: {
    setting: Setting; settings: Values; disabled?: boolean;
    /** Shows the way back to how it started, once it is something else. */
    back?: boolean;
  } = $props();
  const { id, label, icon, line } = $derived(setting);
  const off = $derived(disabled || settings.off(setting));
  const share = (value: number) => `${value}%`;
  const put = (value: Value) => { Object.assign(settings.now, { [id]: value }, setting.fills?.(value as string)); };
  const set = (value: Value) => { if (setting.ask?.to === value) asker.now = { ...setting.ask, run: () => put(value) }; else put(value); };
  const onreset = $derived(back && !off && settings.changed(setting) ? () => put(setting.start) : undefined);
</script>

{#if setting.kind === 'switch'}
  <Cell {icon} {label} {line} disabled={off} {onreset}><Switch bind:on={() => settings.now[id] as boolean, set} /></Cell>
{:else if setting.kind === 'slider'}
  <Cell {icon} {label} {line} disabled={off} {onreset} value={setting.tells ? share(settings.now[id] as number) : undefined}><Slider says={share} max={setting.max} step={setting.step} bind:value={() => settings.now[id] as number, set} /></Cell>
{:else if setting.kind === 'number'}{@const { min, max, unit } = setting}
  <Cell {icon} {label} {line} disabled={off} {onreset}><Field kind="number" {min} {max} note={unit} value={String(settings.now[id])} ondone={(text) => { const value = Number(text); if (text && value >= min && value <= max) set(value); }} /></Cell>
{:else if setting.kind === 'words'}
  <Cell {icon} {label} {line} disabled={off} {onreset}><Field placeholder={setting.hint} bind:value={() => settings.now[id] as string, set} /></Cell>
{:else}
  <Picker {icon} {label} {line} disabled={off} {onreset} options={setting.options} all={setting.kind === 'several' ? setting.all : undefined} empty={setting.kind === 'several' ? setting.none : undefined}
    bind:value={() => settings.now[id] as string | string[], (value) => set(value!)} />
{/if}
