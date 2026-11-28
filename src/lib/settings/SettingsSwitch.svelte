<script lang="ts">
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
  import Toggle from '#lib/ui/components/Toggle.svelte';
  import Icon, { type IconName } from '#lib/ui/components/Icon.svelte';
  import './settings-surface.css';

  let { label, description, descriptionBelow = false, name, icon, checked = $bindable(), disabled, onchange }: {
    label: string;
    description?: string;
    descriptionBelow?: boolean;
    name?: string;
    icon?: IconName;
    checked?: boolean;
    disabled?: boolean;
    onchange?: (checked: boolean) => void;
  } = $props();
  const descriptionId = $props.id();
</script>

{#snippet control()}
  <Toggle class="menu-row settings-switch" {label} {name} checked={checked ?? false} {disabled}
    describedBy={description ? descriptionId : undefined}
    onchange={next => { checked = next; onchange?.(next); }}>
    {#if icon}<Icon name={icon} size={16} />{/if}
    <span class="menu-row-copy" class:single-line={descriptionBelow}>
      <span>{label}</span>
      {#if description && !descriptionBelow}<small id={descriptionId}>{description}</small>{/if}
    </span>
  </Toggle>
{/snippet}

{#if descriptionBelow}
  <div class="settings-control switch-field">
    <AuthSurface>{@render control()}</AuthSurface>
    {#if description}<p id={descriptionId} class="settings-field-help">{description}</p>{/if}
  </div>
{:else}
  {@render control()}
{/if}

<style>
  :global(.settings-switch.menu-row) {
    justify-content: space-between;
    min-block-size: var(--editor-row-height, var(--control-height));
    padding-block: calc(var(--menu-item-inset, var(--auth-action-gap)) - var(--menu-inset, 0px));
  }
  :global(.settings-switch.menu-row:has(:focus-visible)) { background: var(--control-hover-fill); color: var(--ink); }
  .switch-field :global(.settings-switch.menu-row) {
    --toggle-off-fill: var(--inset-control-fill);
    --toggle-on-tint: color-mix(in srgb, var(--toggle-off-fill), var(--white) 24%);
    --toggle-thumb-fill: var(--white);
  }
  :global(.settings-switch.menu-row.disabled:hover) { background: transparent; color: var(--menu-row-ink); }
  .switch-field :global(.settings-switch.menu-row:not(.disabled):is(:hover, :has(:focus-visible))) {
    --toggle-off-fill: var(--inset-control-hover-fill);
  }
  .menu-row-copy { flex: 1; min-inline-size: 0; overflow-wrap: anywhere; }
  .single-line > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  small { line-height: var(--leading-normal); }
</style>
