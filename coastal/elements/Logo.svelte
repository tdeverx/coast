<!-- A name as a picture, see-through round it. Its lettering is what is measured and lined up. A glow, a shadow that runs out or a reflection is drawn too, but goes on past that, under what comes after it, and fades away there. -->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { type Solid, solidKnown, solidOf } from './solid';
  let { src, name, size = 'title', onerror }: {
    src: string;
    /** What it says, for whoever cannot see it. */
    name: string;
    /** How large the lettering gets. `title`: as wide as there is room, and no higher than two lines of the words it stands for. `button`: as high as fits in a `Button`. */
    size?: 'title' | 'button';
    /** It cannot be shown. */
    onerror?: () => void;
  } = $props();
  let read = $state.raw<{ of: string; solid: Solid }>();
  const solid = $derived(read?.of === src ? read.solid : solidKnown(src));
  const measure: Attachment<HTMLImageElement> = (node) => {
    const of = src, look = () => { if (node.naturalWidth) read = { of, solid: solidOf(node) }; else onerror?.(); };
    if (node.complete && node.naturalWidth) look();
    node.addEventListener('load', look);
    return () => node.removeEventListener('load', look);
  };
  /** Something runs on under it, and words come next there. by hand: less than this share of its height is only the soft edge of a letter */
  const fades = $derived(size === 'title' && !!solid && solid.whole.height - solid.top - solid.height > solid.height / 20);
  const put: Attachment<HTMLElement> = (node) => {
    if (!solid) return;
    const { left, top, width, height, whole } = solid;
    for (const [name, much] of Object.entries({ own: `${width}px`, long: width / height, whole: whole.width / width, left: left / width, above: top / width, below: (whole.height - top - height) / width, ends: (top + height) / whole.height })) node.style.setProperty(`--${name}`, String(much));
  };
</script>

<span class="logo {size}" class:waits={!solid} class:fades {@attach put}><img {src} alt={name} draggable="false" {onerror} {@attach measure} /></span>

<style>
  /* As large as its lettering. What else is in the picture reaches out of it on every side: all of these are in widths of the lettering, which is what a margin is counted in both ways. */
  .logo { --own: 0px; --long: 1; --whole: 1; --left: 0; --above: 0; --below: 0; --ends: 1; display: flow-root; pointer-events: none; }
  .title { width: min(100%, var(--width-name), 2lh * var(--long), var(--own)); }
  .button { width: calc(var(--size-control-small) * var(--long)); }
  img { display: block; width: calc(100% * var(--whole)); max-width: none; height: auto; margin: calc(-100% * var(--above)) 0 calc(-100% * var(--below)) calc(-100% * var(--left)); }
  /* All of it is there down to the foot of the lettering. By where the words begin only a little is left, and further on nothing, so they can be read. */
  .fades > img { --foot: calc(100% * var(--ends)); mask-image: linear-gradient(var(--canvas) var(--foot), color-mix(in srgb, var(--canvas) var(--opacity-shimmer), transparent) calc(var(--foot) + var(--space-gap)), transparent calc(var(--foot) + var(--space-section))); }
  .waits { visibility: hidden; height: 0; overflow: hidden; }
</style>
