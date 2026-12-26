<!-- A large round piece of the material that is being set. -->
<script lang="ts">
  import { Surface, Text, Themed, type Slot, type Theme } from '../../coastal';
  let { theme, of: slot, words }: { theme: Theme; of: Slot; words: string } = $props();
</script>

<div class="bead"><Themed theme={{ ...theme, primary: theme[slot === 'controls' ? 'controls' : 'primary'] }}><Surface material={slot === 'secondary' ? 'glass' : 'clear'} shape="circle"><span class="in"><Text role="title">{words}</Text></span></Surface></Themed></div>

<style>
  .bead :global(.coastal-surface) { --height: calc(1.2 * var(--size-dial)); }
  .in { display: grid; place-items: center; width: 100%; }
</style>
