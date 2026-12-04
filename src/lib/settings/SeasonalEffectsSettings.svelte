<script lang="ts">
  import { MediaQuery } from 'svelte/reactivity';
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
  import Button from '#lib/ui/components/Button.svelte';
  import InlineField from '#lib/ui/components/InlineField.svelte';
  import {
    effectOptions, hasPalette, layerCatalogue, presetOptions, presets, themeGroups, themeIds,
    type LayerField, type PresetId,
  } from '#lib/seasonal/catalog.js';
  import { matchingPreset, mixForPreset, type SeasonalMix, type SeasonalPreferences } from '#lib/seasonal/preferences.js';
  import SettingsChoice from './SettingsChoice.svelte';
  import SettingsGroup from './SettingsGroup.svelte';
  import SettingsSwitch from './SettingsSwitch.svelte';

  let { value, onchange, onreset, disabled = false }: {
    value: SeasonalPreferences;
    onchange: (value: SeasonalPreferences) => void;
    disabled?: boolean;
    onreset?: () => void;
  } = $props();

  const reducedMotion = new MediaQuery('prefers-reduced-motion: reduce');
  const mix = $derived(value.mix);
  const preset = $derived(matchingPreset(mix));
  const recipeOptions = $derived(preset ? presetOptions : [{ id: 'custom', label: 'Custom mix' }, ...presetOptions]);
  const paletteField = { material: 'materialPalette', second: 'secondPalette', finish: 'finishPalette', header: 'headerPalette' } as const;
  let unavailableAtmosphere = $state<string>();

  $effect(() => {
    if (value.mode !== 'custom') return;
    function readAtmosphere() {
      unavailableAtmosphere = document.querySelector<HTMLElement>('.coast-seasonal-atmosphere')?.dataset.unsupportedLook;
    }
    readAtmosphere();
    window.addEventListener('coast:seasonal-atmosphere-capability', readAtmosphere);
    return () => window.removeEventListener('coast:seasonal-atmosphere-capability', readAtmosphere);
  });

  function setMix(patch: Partial<SeasonalMix>) {
    onchange({ ...value, mix: { ...mix, ...patch } });
  }

  function changeTheme(id: string, enabled: boolean) {
    const excluded = new Set(value.disabledThemes);
    if (enabled) excluded.delete(id);
    else excluded.add(id);
    onchange({ ...value, disabledThemes: themeIds.filter(theme => excluded.has(theme)) });
  }

  function updateLayer(field: LayerField, id: string) {
    const palette = Object.hasOwn(paletteField, field) ? paletteField[field as keyof typeof paletteField] : undefined;
    setMix(palette ? { [field]: id, [palette]: 'auto' } : { [field]: id });
  }

  function choosePreset(id: string) {
    if (Object.hasOwn(presets, id)) onchange({ ...value, mix: mixForPreset(id as PresetId, mix) });
  }
</script>

{#snippet layer(field: LayerField, label: string, exclude?: string)}
  {@const options = effectOptions[layerCatalogue[field]]}
  <SettingsChoice {label} {disabled} value={mix[field]}
    hint={field === 'look' && unavailableAtmosphere === mix.look ? 'This atmosphere is unavailable on this device.' : undefined}
    options={exclude && exclude !== 'off' && exclude !== 'none' ? options.filter(option => option.id !== exclude) : options}
    onchange={id => updateLayer(field, id)} />
{/snippet}

{#snippet palette(field: keyof typeof paletteField, label: string)}
  {#if hasPalette(field === 'second' ? 'material' : field, mix[field])}
    {@render layer(paletteField[field], label)}
  {/if}
{/snippet}

{#snippet amount(field: 'intensity' | 'precipitation' | 'particles', label: string, max: number, step: number)}
  <div class="settings-control">
    <AuthSurface>
      <InlineField {label}>
        <span class="range-label" aria-hidden="true">{label}</span>
        <input type="range" aria-label={label} aria-valuetext={mix[field] + '%'} min="0" {max} {step} {disabled}
          value={mix[field]} oninput={event => setMix({ [field]: event.currentTarget.valueAsNumber })} />
        <span class="range-value" aria-hidden="true">{mix[field]}%</span>
      </InlineField>
    </AuthSurface>
  </div>
{/snippet}

<SettingsSwitch label="Seasonal effects" icon="calendar" descriptionBelow {disabled} checked={value.mode === 'automatic'}
  description="Choose themes for seasons and holidays. Automatic scheduling is coming later."
  onchange={enabled => onchange({ ...value, mode: enabled ? 'automatic' : 'off' })} />
<SettingsSwitch label="Keep effects behind sidebars" icon="layers" descriptionBelow {disabled} checked={mix.behindSidebar !== false}
  onchange={behindSidebar => setMix({ behindSidebar })} />

<SettingsGroup inline label="Customise seasonal effects" {disabled}>
  {#each themeGroups as group (group.label)}
    <SettingsGroup label={group.label} icon={group.label === 'Seasons' ? 'calendar' : 'sparkle'} {disabled}>
      {#each group.themes as theme (theme.id)}
        <SettingsSwitch label={theme.label} descriptionBelow {disabled} checked={!value.disabledThemes.includes(theme.id)}
          onchange={enabled => changeTheme(theme.id, enabled)} />
      {/each}
    </SettingsGroup>
  {/each}
</SettingsGroup>

<SettingsGroup inline label="Custom effects" {disabled}>
  <SettingsSwitch label="Custom mix" icon="sliders" descriptionBelow {disabled} checked={value.mode === 'custom'}
    description="Apply your own effects across Coast. This turns off automatic seasonal themes."
    onchange={enabled => onchange({ ...value, mode: enabled ? 'custom' : 'off' })} />
  {#if value.mode === 'custom'}
    <SettingsChoice label="Preset" icon="layers" {disabled} value={preset ?? 'custom'} options={recipeOptions} onchange={choosePreset} />
    {@render amount('intensity', 'Overall intensity', 100, 1)}
  {/if}
</SettingsGroup>

{#if value.mode === 'custom'}
  <SettingsGroup label="Weather & sky" {disabled}>
    {@render layer('rain', 'Precipitation', mix.rain2)}
    {@render layer('rain2', 'Second precipitation layer', mix.rain)}
    {#if mix.rain !== 'off' || mix.rain2 !== 'off'}
      {@render amount('precipitation', 'Precipitation amount', 300, 5)}
    {/if}
    {@render layer('look', 'Atmosphere')}
  </SettingsGroup>
  <SettingsGroup label="Wind" {disabled}>
    {@render layer('direction', 'Direction')}
    {@render layer('strength', 'Strength')}
    {@render layer('gusts', 'Gusts')}
  </SettingsGroup>
  <SettingsGroup label="Particles" {disabled}>
    {@render layer('material', 'Particle material', mix.second)}
    {@render palette('material', 'Particle palette')}
    {@render layer('second', 'Second particle layer', mix.material)}
    {@render palette('second', 'Second particle palette')}
    {#if mix.material !== 'none' || mix.second !== 'none'}
      {@render amount('particles', 'Particle amount', 200, 5)}
    {/if}
  </SettingsGroup>
  <SettingsGroup label="Glass & decorations" {disabled}>
    {@render layer('finish', 'Surface finish')}
    {@render palette('finish', 'Surface finish palette')}
    {@render layer('header', 'Header & row decoration')}
    {@render palette('header', 'Decoration palette')}
    {@render layer('surface', 'Surface water')}
  </SettingsGroup>
  <SettingsGroup label="Motion & interaction" {disabled}>
    <SettingsSwitch label="Snow & particle buildup" descriptionBelow {disabled} checked={mix.accumulate} onchange={accumulate => setMix({ accumulate })} />
    <SettingsSwitch label="Brush with pointer" descriptionBelow disabled={disabled || reducedMotion.current} checked={mix.pointer && !reducedMotion.current} onchange={pointer => setMix({ pointer })} />
    <SettingsSwitch label="Pause motion" descriptionBelow disabled={disabled || reducedMotion.current} checked={mix.paused || reducedMotion.current} onchange={paused => setMix({ paused })} />
    {#if reducedMotion.current}<p class="settings-field-help">Reduced motion is enabled on this device.</p>{/if}
    <Button icon="refresh" text="Reset buildup" {disabled}
      onclick={onreset} />
  </SettingsGroup>
{/if}

<style>
  .range-label { flex: 1; min-inline-size: 0; overflow-wrap: anywhere; }
  .range-value { min-inline-size: 4ch; color: var(--muted); text-align: end; font-variant-numeric: tabular-nums; }
  .settings-control :global(label.menu-row:has(input[type="range"])) {
    min-block-size: var(--editor-row-height);
    padding-inline: var(--menu-item-inset);
    gap: var(--auth-action-gap);
  }
  .settings-control :global(label.menu-row > input[type="range"]) {
    flex: 1;
    min-inline-size: 0;
    width: 0;
    padding: 0;
    accent-color: var(--accent);
  }
</style>
