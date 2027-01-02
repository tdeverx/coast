<!--
  One picture. As a card it is the same height everywhere, and the shape sets the width. A title to open is a `Card`, which stands on this.
  A picture that does not load counts as none: the next one it was given is tried, and after the last the icon of what it is stands there, never the browser's broken picture. Without any, one that failed for the first time is asked for once more after a moment.
  One that takes a moment to load is there in a smaller size first, where whoever uses the kit says there is one.
  One of something that is still on its way can come into focus as that comes nearer, see `clear`.
-->
<script lang="ts">
  import Icon, { type IconName } from './Icon.svelte';
  import Clearing from '../materials/Clearing.svelte';
  import { softened } from '../materials/softer';
  import { again, firstOf, missed } from './missing';
  import Text from './Text.svelte';
  let { art, name, shape = 'poster', size = 'card', across = false, large = false, icon, says, clear, logo }: {
    /** Its picture, or several to try in turn: the next one is only asked for when the one before did not load. */
    art?: string | string[];
    /** Without a picture, a circle shows its first letter. */
    name: string;
    /** A circle is for a person, or for a picture that stands in for an icon. */
    shape?: 'poster' | 'wide' | 'square' | 'circle';
    /** A card, as high as a control, to stand in a row, or as big as the piece it is in. */
    size?: 'card' | 'control' | 'fill';
    /** As wide as what it stands in, whatever its shape. Its height stays. */
    across?: boolean;
    /** Its letter is as large as the name of a page, for the one face a screen is about. */
    large?: boolean;
    /** What it is, like a film or a book, drawn where no picture is or none loaded. In a circle only without a name, for someone nobody knows yet. */
    icon?: IconName;
    /** Words in its place where it has neither a picture nor an icon: a name, or its first letter. */
    says?: string;
    /** How near it is, from 0, only its colours, to 1, sharp. Leave it out for one that is there. */
    clear?: number;
    /** A logo, whole and in the middle of it, for where someone picks one: they see it on what it will stand on. On a title's card it is `logo` of the `Card`. */
    logo?: string;
  } = $props();
  const all = $derived(typeof art === 'string' ? [art] : art ?? []);
  /** How many of them did not load. One that failed anywhere in the last while is passed over without asking. */
  let past = $state(0);
  /** Goes up when one of them is worth asking for once more. */
  let round = $state(0);
  const at = $derived.by(() => { void round; return firstOf(all, past); }), picture = $derived(all[at]);
  const fail = () => { if (picture) missed(picture); past = at + 1; };
  $effect.pre(() => { void all.join('\n'); past = 0; });
  $effect(() => {
    void round;
    const wait = picture ? undefined : again(all);
    if (wait === undefined) return;
    const timer = setTimeout(() => { past = 0; round++; }, wait);
    return () => clearTimeout(timer);
  });
</script>

{#snippet drawn()}{#key picture}<img data-cover="out" loading="lazy" decoding="async" src={picture} alt={name} draggable="false" onerror={fail} {@attach softened} />{/key}{/snippet}

<div class="media" data-body data-corner={shape === 'circle' ? undefined : ''} data-shape={shape} data-size={size} data-across={across || undefined}>
  {#if picture}{#if clear === undefined}{@render drawn()}{:else}<Clearing {clear}>{@render drawn()}</Clearing>{/if}
  {:else if shape === 'circle' && name}<Text role={large ? 'hero' : size === 'card' ? 'title' : 'body'}>{[...name][0].toLocaleUpperCase()}</Text>
  {:else if icon}<span class="none"><Text quiet><Icon name={icon} size={size === 'control' ? 'normal' : 'large'} /></Text></span>
  {:else if says}<span class="none words"><Text role={[...says].length === 1 ? 'title' : 'body'}>{says}</Text></span>{/if}
  {#if logo}<span class="logo"><img loading="lazy" decoding="async" src={logo} alt="" draggable="false" /></span>{/if}
</div>

<style>
  .media { position: relative; height: var(--outer-card, var(--size-card)); --corner: var(--outer-corner, var(--radius)); --side: var(--outer-card, var(--size-card)); background: linear-gradient(var(--fill-quiet), var(--fill-quiet)) var(--outer-under, transparent); overflow: hidden; }
  [data-shape='poster']:not([data-across]) { aspect-ratio: var(--shape-poster); }
  [data-shape='wide']:not([data-across]) { aspect-ratio: var(--shape-wide); }
  :is([data-shape='square'], [data-shape='circle']):not([data-across]) { aspect-ratio: var(--shape-square); }
  /* A letter stands on the same quiet disc as an icon in a row beside it. Faces that overlap are cut out round each other, so none shows through the next. */
  [data-shape='circle'] { display: grid; place-items: center; border-radius: var(--radius-round); }
  /* Where the picture would be, in the middle of the quiet fill. */
  .none { position: absolute; inset: 0; display: grid; place-content: center; }
  /* Clear of what stands in the corners of a card. */
  .logo { position: absolute; inset: var(--space-section) var(--space-gap); }
  .logo > img { display: block; width: 100%; height: 100%; object-fit: contain; }
  .words { padding: var(--space-gap) 0; text-align: center; overflow-wrap: anywhere; }
  /* Never wider than the page has room for. A large one on a phone keeps its height and shows less of its sides. */
  [data-size='card'] { max-width: var(--width-page); }
  /* With a height and a width of its own, its shape no longer sets the width. */
  [data-across] { width: 100%; max-width: none; }
  [data-size='control'] { --side: var(--outer-height, var(--size-control)); height: var(--side); }
  [data-size='fill'] { height: 100%; }
</style>
