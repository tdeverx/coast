<script lang="ts">
  import type { Snippet } from 'svelte';
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';

  let { label, id, description, disabled, hidden, children }: {
    label: string;
    id?: string;
    description?: string;
    disabled?: boolean;
    hidden?: boolean;
    children: Snippet;
  } = $props();
</script>

<fieldset class="settings-group" {id} {disabled} {hidden} data-settings-panel={hidden === undefined ? undefined : ''}>
  <legend>{label}</legend>
  {#if description}<p>{description}</p>{/if}
  <AuthSurface>{@render children()}</AuthSurface>
</fieldset>

<style>
  .settings-group { display: grid; gap: var(--auth-action-gap); min-inline-size: 0; margin: 0; padding: 0; border: 0; }
  legend, p { padding-inline: var(--auth-gap); color: var(--muted); font-size: var(--text-sm); }
  legend { margin-block-end: var(--auth-action-gap); font-weight: var(--weight-semibold); line-height: var(--leading-menu); }
  .settings-group > :global(.credential-group .menu-content) { max-block-size: none; overflow: visible; }
</style>
