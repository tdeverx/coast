<!--
  The one button: an icon, a word, or both. Light passes through what it says while it is pointed at, on or busy.
-->
<script lang="ts">
  import Shimmer from '../materials/Shimmer.svelte';
  import Icon, { type IconName } from './Icon.svelte';
  import Stack from '../layout/Stack.svelte';
  import Surface from './Surface.svelte';
  import Text from './Text.svelte';
  let { label, icon, bare = false, wide = false, material = 'glass', pressed, disabled, busy, connected, onclick }: {
    /** What it says. With `bare`, only a screen reader says it. */
    label: string;
    icon?: IconName;
    /** The icon alone, in a circle. */
    bare?: boolean;
    /** As wide as there is room. Without it, as wide as what it says. */
    wide?: boolean;
    /** Glass on its own, clear over a picture that should stay sharp, a fill or nothing inside glass. */
    material?: 'glass' | 'clear' | 'fill' | 'none';
    /** On or off, for one that switches. */
    pressed?: boolean;
    disabled?: boolean;
    /** Is doing it. It keeps its size and its words. */
    busy?: boolean;
    /** One with its neighbour in a `Group`, or pulled away from it. */
    connected?: boolean;
    onclick: (event: MouseEvent) => void;
  } = $props();
</script>

<Surface {material} shape={bare ? 'circle' : 'round'} fit={!wide && !bare} label={bare ? label : undefined} {pressed} {disabled} {busy} {connected} {onclick}>
  <span class="middle"><Shimmer><Stack across gap="nest">{#if icon}<Icon name={icon} />{/if}{#if !bare}<Text>{label}</Text>{/if}</Stack></Shimmer></span>
</Surface>

<style>
  .middle { display: grid; flex: 1; justify-content: center; min-width: 0; white-space: nowrap; }
</style>
