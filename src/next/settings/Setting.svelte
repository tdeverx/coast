<!-- One setting, the same line wherever it is shown. It counts at once. The few that open something up to others ask first. -->
<script lang="ts">
  import { Cell, Field, Picker, Slider, Switch } from 'coastal';
  import { asker } from '../ask.svelte';
  import type { Setting, Value } from './kinds';
  import type { Sets } from './sets';
  let { setting, settings, disabled = false, back = false }: {
    setting: Setting; settings: Sets; disabled?: boolean;
    /** Shows the way back to how it started, once it is something else. */
    back?: boolean;
  } = $props();
  const { label, icon, line } = $derived(setting);
  const off = $derived(disabled || settings.off(setting)), now = $derived(settings.value(setting));
  const share = (value: number) => `${value}%`;
  const set = (value: Value) => { if (setting.ask && setting.ask.to === value) { const { title, message, yes } = setting.ask; asker.now = { title, message, yes, run: () => settings.set(setting, value) }; } else settings.set(setting, value); };
  const onreset = $derived(back && !off && settings.changed(setting) ? () => settings.back(setting) : undefined);
  const options = $derived('options' in setting ? settings.options?.(setting) ?? setting.options : []);
</script>

{#if setting.kind === 'switch'}
  <Cell {icon} {label} {line} long disabled={off} {onreset}><Switch {label} bind:on={() => now as boolean, set} /></Cell>
{:else if setting.kind === 'slider'}
  <Cell {icon} {label} {line} long disabled={off} {onreset} value={setting.tells ? share(now as number) : undefined}><Slider says={share} max={setting.max} step={setting.step} bind:value={() => now as number, set} /></Cell>
{:else if setting.kind === 'number'}{@const { min, max, unit } = setting}
  <Cell {icon} {label} {line} long disabled={off} {onreset}><Field kind="number" {min} {max} note={unit} value={String(now)} ondone={(text) => { const value = Number(text); if (text && value >= min && value <= max && value !== now) set(value); }} /></Cell>
{:else if setting.kind === 'words'}
  <Cell {icon} {label} {line} long disabled={off} {onreset}><Field kind={setting.digits ? 'number' : undefined} placeholder={setting.hint} value={now as string} ondone={(text) => { if (text !== now) set(text); }} /></Cell>
{:else}
  <Picker {icon} {label} {line} long disabled={off} {onreset} {options} all={setting.kind === 'several' ? setting.all : undefined} empty={setting.kind === 'several' ? setting.none : undefined}
    bind:value={() => now as string | string[], (value) => set(value!)} />
{/if}
