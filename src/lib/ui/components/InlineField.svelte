<script lang="ts">
  import type { Snippet } from 'svelte';
  import Field, { type FieldValidation, type Requirement } from './Field.svelte';
  import Icon, { type IconName } from './Icon.svelte';

  let { label, icon, hideLabel = true, validation, requirements, children }: {
    label: string;
    icon?: IconName;
    hideLabel?: boolean;
    validation?: FieldValidation | null;
    requirements?: Requirement[];
    children: Snippet;
  } = $props();
</script>

<Field class="menu-row" {label} {hideLabel} {validation} {requirements}>
  {#if icon}<Icon name={icon} />{/if}
  {@render children()}
</Field>
