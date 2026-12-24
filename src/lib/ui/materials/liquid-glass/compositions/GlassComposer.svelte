<script lang="ts">
  import Field from './Field.svelte';
  import type { GlassComposerProps } from './field-types';
  let { label = 'Message', inputRef = $bindable(), ...props }: GlassComposerProps = $props();
</script>
<Field {...props} {label} bind:inputRef />
