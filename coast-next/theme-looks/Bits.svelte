<!-- The pieces a look is put together from: a round button, what comes up under a finger on its line, and a bar. -->
<script lang="ts">
  import { Icon, Surface, Text, Themed, type Theme } from '../../coastal';
  let { theme, what, size = 'control', words }: { theme: Theme; what: 'button' | 'slider' | 'bar'; size?: 'small' | 'control'; words?: string } = $props();
  const held = $derived({ ...theme, primary: theme.controls }), icon = $derived(size === 'small' ? 'small' : 'normal');
</script>

{#if what === 'button'}<Themed {theme}><Surface material="clear" shape="circle" {size}><Icon name="play" size={icon} /></Surface></Themed>
{:else if what === 'bar'}<Themed {theme}><Surface material="glass" shape="round" {size}><Text role={size === 'small' ? 'small' : 'body'} lines={1}>{words}</Text></Surface></Themed>
{:else}<span class="slider"><span class="line"></span><span class="thumb"><Themed theme={held}><Surface material="clear" shape="round" {size}><span class="wide"></span></Surface></Themed></span></span>{/if}

<style>
  .slider { position: relative; display: grid; place-items: center; width: 100%; }
  .line { grid-area: 1 / 1; width: 100%; height: var(--space-tight); border-radius: var(--radius-round); background: color-mix(in srgb, var(--ink) var(--opacity-shade), transparent); }
  .thumb { grid-area: 1 / 1; width: calc(1.5 * var(--size-control)); }
  .wide { width: 100%; }
</style>
