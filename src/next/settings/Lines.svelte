<!-- One group of settings under its name, with what else belongs in it under them. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Cells } from 'coastal';
  import { group } from './list';
  import Setting from './Setting.svelte';
  import type { Sets } from './sets';
  let { of: id, settings, disabled = false, always = false, first, children }: {
    /** The `id` of the group. */
    of: string;
    settings: Sets;
    disabled?: boolean;
    /** There even with no setting in it for whoever looks, for what else stands in it. */
    always?: boolean;
    first?: Snippet;
    children?: Snippet;
  } = $props();
  const { name, message, settings: every } = $derived(group(id)), here = $derived(settings.of(every));
</script>

{#if here.length || always}<Cells title={name} {message}>{@render first?.()}{#each here as setting (setting.id)}<Setting {setting} {settings} {disabled} back />{/each}{@render children?.()}</Cells>{/if}
