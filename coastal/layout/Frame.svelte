<!--
  The whole screen. Takes one snippet per layer and stacks them in the order of tokens/layers.ts.
  A layer lets the pointer through. Only what stands in it can be touched.
  Nothing else in the kit, or built on it, decides what sits on top of what.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { GlassScene } from '../materials/liquid-glass/vendor';
  import { holdPage, linkScroll } from '../materials/liquid-glass/linked-scroll';
  import { provideHighlight } from '../materials/highlight';
  import { cssRgba } from '../materials/liquid-glass/vendor/core/color';
  import { over, parseColour } from '../materials/readable';
  import { linkTo } from '../materials/linked.svelte';
  import { working } from '../materials/working';
  import MaterialScene from '../materials/liquid-glass/MaterialScene.svelte';
  import { pages } from '../tokens/tints';
  import { layers, reading, type LayerName } from '../tokens/layers';
  import { provideDialogs } from './dialogs.svelte';
  import Menu from './Menu.svelte';
  import { provideAside } from './aside.svelte';
  import { provideFlight } from './flight.svelte';
  import { provideMenus } from './menus.svelte';
  import '../tokens/tokens.css';
  import '../tokens/corners.css';
  import '../tokens/ends.css';
  import '../tokens/ink.css';
  import '../tokens/base.css';

  let { highlight, page, ...filled }: {
    /** The colour of what is chosen under clear glass, and of what that glass passes over, for a person who wants their own. White without it. */
    highlight?: string;
    /** A colour for the page itself while it is about something with one, like a franchise, and how much of it there is. Pictures run out into it. Words, buttons and states keep theirs. Black without it. */
    page?: { colour: string; much: keyof typeof pages };
  } & Partial<Record<LayerName, Snippet>> = $props();
  provideHighlight(() => highlight);
  const menus = provideMenus(), dialogs = provideDialogs();
  const aside = provideAside();
  provideFlight();
  // The highest layer that covers the rest. Everything below it is out of reach.
  const cover = $derived(layers.findLastIndex((layer) => 'covers' in layer && (!!filled[layer.name] || (layer.name === 'dialog' && dialogs.any))));
  /** Something lies over the page, so the page stays where it is. */
  const held = $derived(aside.over || cover > 0);
  /** What has the whole screen hides these, so nothing on them has to move. */
  const under = $derived(filled.stage ? layers.findIndex(({ name }) => name === 'stage') : 0);
  let element = $state<HTMLDivElement>(), scene = $state.raw<GlassScene>();
  const link = linkTo(() => scene);
  /** So much of a colour over black, as one the glass can read. */
  const mixed = (colour: string, percent: number) => { const [red, green, blue] = parseColour(colour) ?? [0, 0, 0]; return cssRgba([...over([red, green, blue, percent / 100], [0, 0, 0, 1])]); };
  $effect(() => (scene ? working(scene) : undefined));
  $effect(() => {
    if (highlight) element?.style.setProperty('--highlight', highlight);
    else element?.style.removeProperty('--highlight');
  });
  // On the page itself, so all that is worked out from its colour follows.
  $effect(() => {
    if (!page) return;
    const { style } = document.documentElement;
    style.setProperty('--canvas', mixed(page.colour, pages[page.much]));
    return () => { style.removeProperty('--canvas'); };
  });
  $effect(() => (element ? linkScroll(element, link, () => held) : undefined));
  $effect(() => (element && held ? holdPage(element) : undefined));
</script>

<MaterialScene bind:element bind:scene class="coastal-frame" appearance="dark" options={{ presentation: 'direct', hoverStyles: false }}>
  {#each reading as { layer, z } (layer.name)}
    {@const content = filled[layer.name]}
    <div class="layer" class:flows={'flows' in layer} data-layer={layer.name} data-lg-still={'still' in layer ? '' : undefined} style:z-index={z} data-hidden={z < under ? '' : undefined} inert={z < cover}>
      {@render content?.()}
      <!-- Wherever they are written down, dialogs stand here, the newest in front. -->
      {#if layer.name === 'dialog'}{#each dialogs.list as one (one)}{@render one.draw()}{/each}{/if}
      <!-- Whatever opens one, a menu stands here. -->
      {#if layer.name === 'menu'}{#each menus.list as { id, label, cells, from, here, returns } (id)}<Menu {label} {cells} {from} {here} {returns} onleave={() => menus.leave(id)} ongone={() => menus.gone(id)} />{/each}{/if}
    </div>
  {/each}
</MaterialScene>

<style>
  :global(.coastal-frame) { isolation: isolate; }
  .layer { position: fixed; inset: 0; isolation: isolate; pointer-events: none; }
  .flows { position: relative; }
</style>
