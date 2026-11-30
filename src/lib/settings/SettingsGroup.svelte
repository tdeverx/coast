<script lang="ts">
  import { tick, type Snippet } from 'svelte';
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
  import ServiceDisclosure from '#lib/auth/ui/ServiceDisclosure.svelte';
  import Icon, { type IconName } from '#lib/ui/components/Icon.svelte';
  import './settings-surface.css';

  let { label, id, description, disabled, reveal = false, inline = false, icon, children }: {
    label: string;
    id?: string;
    description?: string;
    disabled?: boolean;
    reveal?: boolean;
    inline?: boolean;
    icon?: IconName;
    children: Snippet;
  } = $props();
  let expanded = $state(false);
  let visited = $state(false);
  const disclosureId = $props.id();

  $effect(() => {
    if (reveal) expanded = true;
  });
  $effect(() => {
    if (expanded) visited = true;
  });

  async function revealInvalid(event: Event) {
    if (expanded) return;
    const field = event.target;
    if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)) return;
    event.preventDefault();
    if (field.form?.querySelector('input:invalid, textarea:invalid, select:invalid') !== field) return;
    expanded = true;
    await tick();
    if (!field.isConnected || field.validity.valid) return;
    field.scrollIntoView({ block: 'nearest' });
    field.focus();
    field.reportValidity();
  }
</script>

{#snippet fields()}
  <div class="disclosure-fields">
    {#if description}<p class="settings-field-help">{description}</p>{/if}
    {@render children()}
  </div>
{/snippet}

<fieldset class="settings-group" {id} {disabled} oninvalidcapture={inline ? undefined : revealInvalid}>
  <legend class:settings-group-title={inline} class:sr-only={!inline}>{label}</legend>
  {#if inline}
    {@render fields()}
  {:else}
    <AuthSurface>
      <button type="button" class="menu-row" aria-expanded={expanded} aria-controls={disclosureId}
        onclick={() => expanded = !expanded}>
        {#if icon}<Icon name={icon} size={16} />{/if}
        <span>{label}</span>
        <span class="menu-chevron" class:expanded aria-hidden="true"><Icon name="right" size={16} /></span>
      </button>
    </AuthSurface>
    <ServiceDisclosure id={disclosureId} {expanded} liveBackdrop>
      {#if expanded || visited}{@render fields()}{/if}
    </ServiceDisclosure>
  {/if}
</fieldset>

<style>
  .settings-group { min-inline-size: 0; margin: 0; padding: 0; border: 0; }
  .menu-row { min-block-size: var(--editor-row-height, var(--control-height)); }
  .disclosure-fields { display: grid; gap: var(--auth-gap); }
  .menu-chevron { transition: transform var(--motion) var(--ease); }
  .menu-chevron.expanded { transform: rotate(90deg); }
  @media (prefers-reduced-motion: reduce) { .menu-chevron { transition: none; } }
</style>
