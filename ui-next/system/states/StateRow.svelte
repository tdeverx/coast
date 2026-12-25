<!-- A state in a row's space: what is going on, on the same plate as every other row, and one thing to do about it. -->
<script lang="ts">
  import Plate from '../Plate.svelte'; import Icon, { type IconName } from '../../components/internal/Icon.svelte'; import Button from '../../components/Button.svelte';
  let { icon, title, line, src, strength = .9, tint, action, busy = false, onclick }: { icon: IconName; title: string; line?: string; src?: string; strength?: number; tint?: string; busy?: boolean; action?: { text?: string; label?: string; icon: IconName }; onclick?: (e: MouseEvent) => void } = $props();
</script>
<Plate {src} {strength} {tint}><div class="row" role="status"><span class="ic"><Icon name={icon} /></span><span class="two"><strong>{title}</strong>{#if line}<span>{line}</span>{/if}</span>
  {#if action}<Button actionSize="small" {busy} iconShape={action.text ? 'pill' : 'circle'} contentSpec={action.text ? { text: action.text, icon: action.icon } : { icon: action.icon, label: action.label ?? title }} {onclick} />{/if}</div></Plate>
<style>.row { display: flex; align-items: center; gap: 12px; height: var(--row); padding-inline: 10px 12px; } .two { flex: 1; text-shadow: 0 1px 6px rgb(0 0 0 / .5); } .ic { display: grid; place-items: center; width: 36px; height: 36px; flex: none; border-radius: 50%; background: rgb(255 255 255 / .12); box-shadow: inset 0 .5px 0 rgb(255 255 255 / .3); } .ic :global(svg), .ic :global(img) { width: 18px; height: 18px; }</style>
