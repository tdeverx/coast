<!-- One piece on a screen of its own. The address says which, and with which options. -->
<script lang="ts">
  import { examples } from './examples';
  const read = () => {
    const [name = '', given] = location.hash.slice(1).split(/:(.*)/s);
    try { return { name, options: JSON.parse(decodeURIComponent(given || '%7B%7D')) as Record<string, unknown> }; } catch { return { name, options: {} }; }
  };
  let at = $state.raw(read()), own = $state.raw<Record<string, unknown>>({});
  const Example = $derived(examples[at.name]?.default), options = $derived({ ...examples[at.name]?.about?.base, ...at.options, ...own });
</script>

<!-- Whatever is set outside goes over what was done in here. -->
<svelte:window onhashchange={() => { own = {}; at = read(); }} />
{#if Example}{#key at.name}<Example {options} change={(name, value) => (own = { ...own, [name]: value })} />{/key}{/if}
