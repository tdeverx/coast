<script lang="ts">
  import {commitFieldPointer,fieldPointerExit} from '/docs/audits/2026-12-14-ui/field-pointer-exit.ts';
  import {liquidGlass} from '#lib/ui/materials/glass.js';
  import Label from '/docs/audits/2026-12-14-ui/Label.svelte';
  import Button from '#lib/ui/components/Button.svelte';
  import type { FieldCaptionShimmer } from '/docs/audits/2026-12-14-ui/FieldItem.svelte';
  import type { IconName } from '#lib/ui/components/Icon.svelte';
  import '#lib/settings/settings-surface.css';
  import type { Snippet } from 'svelte';

  const descriptionId = $props.id();

  let { label, row, onreset, icon, description, busy, captionShimmer, name, submitValue, describedBy, checked = $bindable(false), disabled = false, class: className, children, onchange }: {
    label: string; row?: boolean; onreset?: () => void; icon?: IconName; description?: string; submitValue?: string; busy?: boolean; captionShimmer?: FieldCaptionShimmer;
    name?: string;
    describedBy?: string;
    checked?: boolean;
    disabled?: boolean;
    class?: string;
    children?: Snippet;
    onchange?: (checked: boolean) => void;
  } = $props();
</script>

{#snippet control()}
<label class={['toggle',className,(row || icon) && 'menu-row settings-switch']} class:disabled use:fieldPointerExit title={label} data-field-toggle data-field-row data-field-busy={busy || undefined}>
  {#if row || icon}
    <span class="menu-row-copy"><Label scale="small" spacing="field" text={label} {icon} shimmer={captionShimmer}/>
      {#if description}<small id={descriptionId}>{description}</small>{/if}
    </span>
  {/if}
  {@render children?.()}
  <span class="switch">
    <input type="checkbox" role="switch" aria-label={label} aria-describedby={description ? descriptionId : describedBy} aria-busy={busy || undefined} {name} value={submitValue ?? "on"} {disabled} bind:checked
      onchange={event => {onchange?.(event.currentTarget.checked);commitFieldPointer(event.currentTarget);}} />
    <span class="toggle-visual" data-badge-motion-surface aria-hidden="true">
      <span class="toggle-fill"></span>
      <span class="track glass" data-badge-glass use:liquidGlass={{variant:'clear',renderer:'css'}}>
        <span class="toggle-tint"></span><span class="toggle-thumb"></span>
      </span>
    </span>
  </span>
</label>
{/snippet}
{#if onreset}
  <div class="toggle-control">
    {@render control()}
    <Button actionSize="small" finish="clear" icon="retry" danger label={'Reset '+label+' to default'}
      onclick={event=>{event.currentTarget.parentElement?.querySelector('input')?.focus({preventScroll:true});onreset?.()}}/>
  </div>
{:else}
  {@render control()}
{/if}

<style>
  .toggle { cursor: pointer; }
  .toggle:not(:global(.menu-row)) { display: inline-grid; flex: none; }
  .switch {
    --toggle-inset:var(--space-inset);
    --toggle-thumb-size:calc(var(--field-track-height) - 2 * var(--toggle-inset));
    position: relative;
    display: inline-grid;
    flex: none;
    inline-size:calc(var(--action-small-width) + var(--space-action));
    block-size:var(--field-track-height);
  }
  .toggle.disabled { cursor: default; opacity: var(--control-disabled-opacity); }
  input {
    position: absolute;
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
    margin: 0;
    opacity: 0;
    cursor: inherit;
  }
  .toggle-visual{position:absolute;inset:0;pointer-events:none}
  .track {display:block;inline-size:100%;block-size:100%;
    position:relative;
    border-radius: 999px;
    overflow:hidden;

    pointer-events: none;
  }
  .track .toggle-thumb {

    position: absolute;
    inset-block-start: var(--toggle-inset);
    inset-inline-start: var(--toggle-inset);
    inline-size: var(--toggle-thumb-size);
    block-size: var(--toggle-thumb-size);
    border-radius: 50%;
    background: var(--toggle-thumb-fill, var(--ink));
    transition: inset-inline-start var(--motion) var(--ease);
  }
  .toggle-fill,.toggle-tint{
    position:absolute;inset:0;border-radius:999px;background:transparent;pointer-events:none;
    transition:background-color var(--action-feedback);
  }
  .switch:has(input:checked) .toggle-fill{background:color-mix(in srgb,var(--success) 50%,transparent)}
  .toggle:not(.disabled) .switch:is(:hover,:has(input:focus-visible)) .toggle-tint,
  :global([data-field-preview-state=hover]) .toggle:not(.disabled) .toggle-tint{
    background:var(--control-hover-fill)
  }
  .toggle:not(.disabled) .switch:is(:active,:has(input:active)) .toggle-tint{
    background:var(--control-pressed-fill)
  }
  .switch:has(input:checked) .track .toggle-thumb { inset-inline-start: calc(100% - var(--toggle-thumb-size) - var(--toggle-inset)); }
  .switch:has(input:focus-visible) .track { outline: 2px solid var(--accent); outline-offset: 2px; }
  @media (prefers-reduced-motion: reduce) {
    .track, .toggle-fill, .toggle-tint, .track .toggle-thumb { transition:none; }
  }
  @media (forced-colors: active) {
    .track { border: 1px solid ButtonText; }
    .track .toggle-thumb { background: ButtonText; forced-color-adjust: none; }
    .switch:has(input:checked) .track { background:Highlight; forced-color-adjust:none; } .toggle-fill,.toggle-tint{display:none}
    .switch:has(input:checked) .track .toggle-thumb { background: HighlightText; }
    .switch:has(input:focus-visible) .track { outline-color: Highlight; }
  }

  :global(.settings-switch.menu-row) {

    justify-content: space-between;
    min-block-size: var(--editor-row-height, var(--control-height));
    padding-block: calc(var(--menu-item-inset, var(--auth-action-gap)) - var(--menu-inset, 0px));
  }
</style>
