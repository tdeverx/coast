<!-- One piece the way it is asked for. It keeps what someone does with it, so a switch can be switched. -->
<script lang="ts">
  import { examples } from '../examples';
  let { name, options }: { name: string; options: Record<string, unknown> } = $props();
  let own = $state<Record<string, unknown>>({});
  const Example = $derived(examples[name]?.default);
</script>

{#if Example}<Example options={{ ...options, ...own }} change={(option, value) => (own = { ...own, [option]: value })} />{/if}
