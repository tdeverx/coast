<!-- A few words at a place, in one of the kit's texts. -->
<script lang="ts">
  import { useAside } from './aside.svelte';
  import Text from '../elements/Text.svelte';
  const back = useAside();
  let { x, y, text, role = 'small', side = 'middle', quiet = false, middle = false, aside = false, n = 0, wide }: { x: number; y: number; text: string; role?: 'small' | 'body' | 'title' | 'hero'; side?: 'start' | 'middle' | 'end'; quiet?: boolean; /** `y` is its middle, not its top. */ middle?: boolean; aside?: boolean; n?: number; wide?: number } = $props();
</script>

<span class="words comes" {@attach back(() => aside)} class:middle data-from={side} style:left="{x}px" style:top="{y}px" style:--n={n} style:max-width={wide ? `${wide}px` : undefined}><Text {role} {quiet} lines={wide ? 1 : undefined}>{text}</Text></span>

<style>
  .words { --x: 0%; --y: 0%; position: absolute; white-space: nowrap; pointer-events: none; transform: translate(var(--x), var(--y)); }
  [data-from='middle'] { --x: calc(100% / -2); }
  [data-from='end'] { --x: -100%; }
  .middle { --y: calc(100% / -2); }
</style>
