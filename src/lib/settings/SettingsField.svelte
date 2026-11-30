<script lang="ts">
  import type { Snippet } from 'svelte';
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
  import InlineField from '#lib/ui/components/InlineField.svelte';
  import './settings-surface.css';

  let { label, hint, stacked = false, children }: {
    label: string;
    hint?: string;
    stacked?: boolean;
    children: Snippet<[string | undefined]>;
  } = $props();
  const id = $props.id();
</script>

<div class="settings-control settings-field" class:stacked>
  <AuthSurface>
    {#if stacked}
      <label class="field">
        {label}
        {@render children(hint ? id : undefined)}
      </label>
    {:else}
      <InlineField {label}>
        <span class="input-label" aria-hidden="true">{label}</span>
        {@render children(hint ? id : undefined)}
      </InlineField>
    {/if}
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
  .settings-field :global(label.menu-row > input) {
    flex: 1 1 45%;
    border-start-start-radius: 0;
    border-end-start-radius: 0;
    text-align: end;
  }
  .stacked label {
    padding: var(--menu-item-inset);
    color: var(--menu-row-ink);
    font-weight: var(--weight-semibold);
    line-height: var(--leading-menu);
  }
  .stacked :global(:is(input, textarea, select)) {
    background: var(--inset-control-fill);
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
</style>
