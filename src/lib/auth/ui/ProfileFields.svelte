<script lang="ts">
  import InlineField from '#lib/ui/components/InlineField.svelte';
  let { displayName = $bindable(''), bio = $bindable('') }: { displayName?: string; bio?: string } = $props();
</script>
  <InlineField label="Display name" icon="userCheck">
    <input name="displayName" bind:value={displayName} placeholder="Display name" maxlength="60" autocomplete="nickname" />
    <span class="menu-row-note">Optional</span>
  </InlineField>
  <InlineField label="Bio" icon="list">
    <textarea name="bio" bind:value={bio} placeholder="Bio" maxlength="240" rows="1"></textarea>
    <span class="menu-row-note">Optional</span>
  </InlineField>
<style>textarea { field-sizing: content; resize: none; }</style>
