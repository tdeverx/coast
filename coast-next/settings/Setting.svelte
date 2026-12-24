<!-- One setting, the same line wherever it is shown. -->
<script lang="ts">
  import { Cell, Picker, Slider, Switch } from '../../coastal';
  import type { Setting, Settings } from './list.svelte';
  let { setting, settings }: { setting: Setting; settings: Settings } = $props();
  const { id, label, icon } = $derived(setting);
  const off = $derived(settings.off(setting));
  const share = (value: number) => `${value}%`;
</script>

{#if setting.kind === 'switch'}
  <Cell {icon} {label} disabled={off}><Switch bind:on={() => settings.now[id] as boolean, (on) => (settings.now[id] = on)} /></Cell>
{:else if setting.kind === 'slider'}
  <Cell {icon} {label} disabled={off}><Slider says={share} bind:value={() => settings.now[id] as number, (value) => (settings.now[id] = value)} /></Cell>
{:else}
  <Picker {icon} {label} disabled={off} options={setting.options} all={setting.kind === 'several' ? setting.all : undefined} empty={setting.kind === 'several' ? setting.none : undefined}
    bind:value={() => settings.now[id] as string | string[], (value) => (settings.now[id] = value)} />
{/if}
