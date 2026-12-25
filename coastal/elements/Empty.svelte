<!--
  Says that there is nothing here, why, and what to do about it, in the room of what would stand there.
  On a `Sky`, or without one in the middle of what it stands in, with an icon.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Stack from '../layout/Stack.svelte';
  import Shade from '../materials/Shade.svelte';
  import { useBehind } from '../effects/behind';
  import Sky from '../effects/Sky.svelte';
  import Icon, { type IconName } from './Icon.svelte';
  import Text from './Text.svelte';
  let { title, line, sky, icon, caption = false, children }: {
    title: string;
    /** What it means, or what someone can do. One sentence. */
    line?: string;
    /** The weather it stands in. See `Sky` for which one says what. */
    sky?: 'dawn' | 'clear' | 'overcast' | 'night' | 'search' | 'dark' | 'fog' | 'dusk';
    /** For where there is no sky, like in a dialog. */
    icon?: IconName;
    /** In a row of cards with their name under them: as high as those are. */
    caption?: boolean;
    /** The `Button` that helps, on clear glass over a sky. One, or two at most. */
    children?: Snippet;
  } = $props();
  const behind = useBehind();
</script>

{#snippet says()}<div class="says" role="status"><Text as="p" role="title">{title}</Text>{#if line}<Text as="p" role="read">{line}</Text>{/if}</div>{#if children}<Stack across="wrap">{@render children()}</Stack>{/if}{/snippet}

{#if sky}
  <div class="empty" data-corner data-body><div class="under" data-corner><Sky weather={sky} /><Shade edge="left" /><Shade edge="bottom" /></div><div class="on" class:flush={caption && behind() === 'words'}>{@render says()}</div></div>
  {#if caption}<div class="name"></div>{/if}
{:else}
  <div class="plain">{#if icon}<Icon name={icon} size="large" />{/if}{@render says()}</div>
{/if}

<style>
  .empty { --side: var(--size-card); --corner: var(--outer-corner, var(--radius)); position: relative; display: grid; grid-template-columns: minmax(0, 1fr); min-height: var(--size-card); pointer-events: auto; }
  .under { position: absolute; inset: 0; overflow: hidden; }
  .on { position: relative; display: grid; align-content: end; gap: var(--space-gap); margin: var(--space-gap); }
  /* The room of a name and the line under it. */
  .name { margin-top: var(--space-nest); }
  .name::before, .name::after { content: ''; display: block; font: var(--text-body); height: 1lh; }
  .name::after { font: var(--text-small); }
  /* In a row on the page itself there is no card to stand in, so the words start where the row does. */
  .flush { margin-inline: 0; }
  .plain { display: grid; justify-items: center; gap: var(--space-gap); padding-block: var(--space-section); text-align: center; pointer-events: auto; }
  .says { display: grid; gap: var(--space-tight); text-wrap: pretty; }
</style>
