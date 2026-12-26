<!--
  One title as a strip of its picture, for a row where the size of each says something: how long it takes, how many chose it, or which one you are at.
  It answers like a `Card`, with the same glass, and the rest of its row steps back.
-->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { useMotion } from '../materials/linked.svelte';
  import { pointed } from '../materials/pointed';
  import { useAnswer } from '../materials/answer.svelte';
  import Plane from '../materials/Plane.svelte';
  import Shade from '../materials/Shade.svelte';
  import Heads from './Heads.svelte';
  import Look from './Look.svelte';
  import type { Face } from './note';
  import Text from './Text.svelte';
  let { name, line, art, as = 'slice', part = 1, open = false, count, faces = [], aside = false, onclick, onpoint }: {
    name: string;
    line?: string;
    /** A wide picture. For a `bar` a tall one. */
    art: string;
    /** `slice`: narrow, and as wide as a wide card once it is `open`. `length`: as wide as it is long. `bar`: as high as it has been chosen. */
    as?: 'slice' | 'length' | 'bar';
    /** How long or how high, where 1 is as wide as a wide card or as high as any card. */
    part?: number;
    /** For a `slice`: this is the one that is open. */
    open?: boolean;
    /** For a `bar`: what its height stands for, on top of it. */
    count?: string;
    /** For a `bar`: who they are, in place of the count. */
    faces?: Face[];
    /** Another one beside it is pointed at, or this one does not fit what was asked for. */
    aside?: boolean;
    onclick?: () => void;
    /** The pointer or the keyboard comes to it, or leaves. */
    onpoint?: (is: boolean) => void;
  } = $props();
  const { share, follow, focus } = useMotion(), answer = useAnswer(() => true, () => false);
  let over = $state(false), at = $state(false);
  const near = $derived(over || at), said = $derived(as === 'length' || (as === 'slice' && open));
  $effect(() => { onpoint?.(near); });
  const watch: Attachment<HTMLElement> = (node) => {
    const stop = pointed(node, (is) => { over = is; }), off = new AbortController(), { signal } = off;
    node.addEventListener('focusin', (event) => { at = (event.target as Element).matches(':focus-visible'); }, { signal });
    node.addEventListener('focusout', () => queueMicrotask(() => { if (!signal.aborted) at = false; }), { signal });
    return () => { stop(); off.abort(); };
  };
</script>

<div class="strip" data-as={as} {@attach watch} {@attach share('--open', () => open, 'push')} {@attach follow('--part', () => part, 'push', '')}>
  {#if as === 'bar'}<span class="top">{#if faces.length}<Heads {faces} small />{:else if count}<Text counts>{count}</Text>{/if}</span>{/if}
  <div class="body">
    <Look look="stage" shape="wide" near={near && (as !== 'slice' || open)} held={answer.steps > 2} {aside}>
      <span class="picture" data-corner><img src={art} alt="" draggable="false" />{#if as !== 'bar'}<span class="says" {@attach focus(() => said, 'push')}><Shade edge="bottom" /></span>{/if}</span>
    </Look>
    {#if as !== 'bar'}<Plane><span class="words" {@attach focus(() => said, 'push')}><Text lines={1}>{name}</Text>{#if line}<Text role="small" quiet lines={1}>{line}</Text>{/if}</span></Plane>{/if}
    <button class="hit" type="button" data-corner aria-label={[name, line, count].filter(Boolean).join(', ')} {onclick} {@attach answer.watch}></button>
  </div>
  {#if as === 'bar'}<span class="name"><Text role="small" lines={1}>{name}</Text></span>{/if}
</div>

<style>
  .strip { --open: 0; --part: 1; --tall: var(--outer-card, var(--size-card)); --long: calc(var(--tall) * 16 / 9); --high: var(--tall); --across: var(--long); display: grid; gap: var(--space-nest); justify-items: center; } /* by hand: a wide card, as in tokens.css */
  [data-as='slice'] { --across: calc(var(--height-row) + var(--open) * (min(var(--long), 100vw - 2 * var(--space-edge)) - var(--height-row))); }
  [data-as='length'] { --across: calc(var(--long) * var(--part)); }
  [data-as='bar'] { --across: var(--width-least); --high: calc(var(--tall) * var(--part)); }
  .body { --outer-card: var(--high); position: relative; }
  .picture { --corner: var(--radius); --side: min(var(--high), var(--across)); position: relative; display: block; width: var(--across); height: var(--high); overflow: hidden; background: var(--fill-quiet); }
  /* It never grows or shrinks along, the strip only shows more of it. */
  img { position: absolute; top: 0; left: calc(100% / 2); translate: calc(-100% / 2); display: block; width: 100%; height: 100%; object-fit: cover; }
  [data-as='slice'] img { width: min(var(--long), calc(100vw - 2 * var(--space-edge))); }
  .says { position: absolute; inset: 0; opacity: 0; visibility: hidden; }
  .words { position: absolute; inset: auto var(--space-gap) var(--space-gap); display: grid; opacity: 0; visibility: hidden; pointer-events: none; }
  .hit { --corner: var(--radius); --side: min(var(--high), var(--across)); position: absolute; inset: 0; padding: 0; border: 0; background: none; cursor: pointer; pointer-events: auto; }
  .top { display: grid; align-items: center; min-height: var(--size-icon); }
  .name { width: var(--across); text-align: center; }
</style>
