<!-- A few words at a place, in one of the kit's texts. -->
<script lang="ts">
  import { Text } from '../../../coastal';
  let { x, y, text, line, role = 'small', side = 'middle', quiet = false, at, z, n = 0, wide }: { x: number; y: number; text: string; line?: string; role?: 'small' | 'body' | 'title' | 'hero'; side?: 'start' | 'middle' | 'end'; quiet?: boolean; at?: number; z?: number; n?: number; wide?: number } = $props();
</script>

<span class="words comes" data-side={side} data-at={at} style:left="{x}px" style:top="{y}px" style:z-index={z} style:--n={n} style:max-width={wide ? `${wide}px` : undefined}><Text {role} {quiet} lines={wide ? 1 : undefined}>{text}</Text>{#if line}<Text role="small" quiet lines={wide ? 1 : undefined}>{line}</Text>{/if}</span>

<style>
  .words { position: absolute; white-space: nowrap; pointer-events: none; }
  .words[data-at] { pointer-events: auto; }
  [data-side='middle'] { transform: translateX(-50%); text-align: center; }
  [data-side='end'] { transform: translateX(-100%); text-align: end; }
</style>
