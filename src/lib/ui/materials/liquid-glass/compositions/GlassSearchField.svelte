<script lang="ts">
  import Field from './Field.svelte';
  import type { GlassSearchFieldProps } from './field-types';
  let { label = 'Search', inputRef = $bindable(), ...props }: GlassSearchFieldProps = $props();
</script>
<Field {...props} {label} bind:inputRef />
