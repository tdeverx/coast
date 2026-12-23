<script lang="ts">
  import type { Snippet } from 'svelte';
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
  import InlineField from '#lib/ui/components/InlineField.svelte';
  import type { IconName } from '#lib/ui/components/Icon.svelte';
  import './settings-surface.css';

  let { label, icon, hint, stacked = false, children }: {
    label: string;
    icon?: IconName;
    hint?: string;
    stacked?: boolean;
    children: Snippet<[string | undefined]>;
  } = $props();
  const id = $props.id();
</script>

<div class="settings-control settings-field" class:stacked>
  <AuthSurface>
    <InlineField {label} {icon}>
      <span class="input-label" class:with-icon={!!icon} aria-hidden="true">{label}</span>
      {@render children(hint ? id : undefined)}
    </InlineField>
  </AuthSurface>
  {#if hint}<p {id} class="settings-field-help">{hint}</p>{/if}
</div>

<style>
  .settings-field :global(label.menu-row) {
    min-block-size: var(--editor-row-height, var(--control-height));
    padding-inline-start: var(--menu-item-inset);
  }
  .input-label {
    flex: 1 1 55%;
    padding-block: var(--menu-inset);
    overflow-wrap: anywhere;
  }
  .input-label.with-icon { padding-inline-start: calc(var(--menu-icon-size) + var(--menu-item-inset)); }
  .settings-field :global(label.menu-row > input) {
    flex: 1 1 45%;
    padding-inline-start: var(--menu-item-inset);
    border-start-start-radius: 0;
    border-end-start-radius: 0;
    text-align: end;
  }
  .settings-field.stacked :global(label.menu-row) {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--menu-inset);
    padding: var(--menu-item-inset);
  }
  .stacked .input-label { padding: 0; }
  .settings-field.stacked :global(label.menu-row > :is(input, textarea)) {
    width: 100%;
    min-block-size: var(--leading-menu);
    padding: 0;
    text-align: start;
  }
  .stacked :global(textarea) { resize: vertical; }
</style>
