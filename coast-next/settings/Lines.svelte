<!-- One group of settings under its name, with what else belongs in it under them. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Cells } from '../../coastal';
  import { group, type Values } from './list.svelte';
  import Setting from './Setting.svelte';
  let { of: id, settings, managed = false, disabled = false, first, children }: {
    /** The `id` of the group. */
    of: string;
    settings: Values;
    /** For a managed profile, which has fewer. With none left the group is not there. */
    managed?: boolean;
    disabled?: boolean;
    first?: Snippet;
    children?: Snippet;
  } = $props();
  const { name, message, settings: every } = $derived(group(id)), here = $derived(settings.of(every, managed));
</script>

{#if here.length}<Cells title={name} {message}>{@render first?.()}{#each here as setting (setting.id)}<Setting {setting} {settings} {disabled} back />{/each}{@render children?.()}</Cells>{/if}
