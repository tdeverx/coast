<script lang="ts">
  import Toggle from '#lib/ui/components/Toggle.svelte';

  let { label, description, name, checked = $bindable(), disabled, onchange }: {
    label: string;
    description?: string;
    name?: string;
    checked?: boolean;
    disabled?: boolean;
    onchange?: (checked: boolean) => void;
  } = $props();
  const descriptionId = $props.id();
</script>

<Toggle class="menu-row settings-switch" {label} {name} checked={checked ?? false} {disabled}
  describedBy={description ? descriptionId : undefined}
  onchange={next => { checked = next; onchange?.(next); }}>
  <span class="menu-row-copy">
    <span>{label}</span>
    {#if description}<small id={descriptionId}>{description}</small>{/if}
  </span>
</Toggle>

<style>
  :global(.settings-switch.menu-row) {
    justify-content: space-between;
    min-block-size: var(--editor-row-height, var(--control-height));
    padding-block: calc(var(--menu-item-inset, var(--auth-action-gap)) - var(--menu-inset, 0px));
  }
  :global(.settings-switch.menu-row:has(:focus-visible)) { background: var(--control-hover-fill); color: var(--ink); }
  .menu-row-copy { flex: 1; overflow-wrap: anywhere; }
  small { line-height: var(--leading-normal); }
</style>
