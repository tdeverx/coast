<!--
  One title as a strip of its picture, for a row where the size of each says something: how long it takes, how often it was chosen, or which one you are at.
  It answers like a `Card`, with the same glass and the same words in its foot, and the rest of its row steps back.
-->
<script lang="ts">
  import { useMotion } from '../materials/linked.svelte';
  import { useAnswer } from '../materials/answer.svelte';
  import Plane from '../materials/Plane.svelte';
  import Shade from '../materials/Shade.svelte';
  import Heads from './Heads.svelte';
  import Look from './Look.svelte';
  import { useNearby } from './nearby.svelte';
  import type { Face } from './note';
  import Text from './Text.svelte';
  let { name, line, art, as = 'slice', part = 1, done, open = false, count, faces = [], aside = false, onclick, onpoint }: {
    name: string;
    line?: string;
    /** A wide picture. For a `bar` a tall one. */
    art: string;
    /** `slice`: narrow, and as wide as a wide card once it is `open`. `length`: as wide as it is long. `bar`: as high as it was chosen, and as wide as a poster while it is pointed at. */
    as?: 'slice' | 'length' | 'bar';
    /** How long or how high, where 1 is as wide as a wide card or as high as any card. */
    part?: number;
    /** How far someone is in it, from 0 to 1. What is still to come is dark. */
    done?: number;
    /** For a `slice`: this is the one that is open. */
    open?: boolean;
    /** For a `bar`: what its height stands for, on top of it. */
    count?: string;
    /** For a `bar`: who they are, in place of the count. */
    faces?: Face[];
    /** It does not fit what was asked for. When another one beside it is pointed at, it knows that by itself. */
    aside?: boolean;
    onclick?: () => void;
    /** The pointer or the keyboard comes to it, or leaves. */
    onpoint?: (is: boolean) => void;
  } = $props();
  const { share, follow, focus } = useMotion(), answer = useAnswer(() => true, () => false), here = useNearby(() => onpoint);
  const wide = $derived(as === 'slice' ? open : as === 'bar' && here.near);
</script>

<div class="strip" data-as={as} {@attach here.watch} {@attach share('--open', () => wide, 'push')} {@attach follow('--part', () => part, 'push', '')}>
  {#if as === 'bar'}<span class="top">{#if faces.length}<Heads {faces} small />{:else if count}<Text counts>{count}</Text>{/if}</span>{/if}
  <div class="body">
    <Look shape="wide" near={here.near && (as === 'length' || wide)} held={answer.steps > 2} aside={aside || (here.aside && !(as === 'slice' && open))} inside={as === 'length'} {name} {line}>
      <span class="picture" data-corner><img src={art} alt="" draggable="false" />{#if done !== undefined}<span class="ahead" {@attach follow('--done', () => done, 'push', '')}></span>{/if}{#if as !== 'length'}<span class="says" {@attach focus(() => wide, 'push')}><Shade edge="bottom" /></span>{/if}</span>
    </Look>
    {#if as !== 'length'}<Plane><span class="words" {@attach focus(() => wide, 'push')}><Text lines={1}>{name}</Text>{#if line}<Text role="small" quiet lines={1}>{line}</Text>{/if}</span></Plane>{/if}
    <button class="hit" type="button" data-corner aria-label={[name, line, count].filter(Boolean).join(', ')} {onclick} {@attach answer.watch}></button>
  </div>
</div>

<style>
  .strip { --open: 0; --part: 1; --tall: var(--outer-card, var(--size-card)); --long: calc(var(--tall) * 16 / 9); --room: calc(100vw - 2 * var(--space-edge)); --high: var(--tall); --across: var(--long); display: grid; gap: var(--space-nest); justify-items: center; } /* by hand: a wide card, as in tokens.css */
  [data-as='slice'] { --across: calc(var(--height-row) + var(--open) * (min(var(--long), var(--room)) - var(--height-row))); }
  [data-as='length'] { --across: calc(var(--long) * var(--part)); }
  [data-as='bar'] { --high: calc(var(--tall) * var(--part)); --long: max(var(--width-least), var(--high) * 2 / 3); --across: calc(var(--width-least) + var(--open) * (var(--long) - var(--width-least))); } /* by hand: a poster, as in tokens.css */
  .body { --outer-card: var(--high); position: relative; }
  .picture { --corner: var(--radius); --side: min(var(--high), var(--across)); position: relative; display: block; width: var(--across); height: var(--high); overflow: hidden; background: var(--fill-quiet); }
  /* It never grows or shrinks along, the strip only shows more of it. */
  img { position: absolute; top: 0; left: calc(100% / 2); translate: calc(-100% / 2); display: block; width: 100%; height: 100%; object-fit: cover; }
  :is([data-as='slice'], [data-as='bar']) img { width: min(var(--long), var(--room)); }
  .ahead { --done: 0; position: absolute; inset: 0 0 0 calc(100% * var(--done)); background: linear-gradient(var(--ink) calc(100% * 0.6), transparent calc(100% * 0.8)) left / var(--size-line) 100% no-repeat, var(--fill-shade); } /* by hand: the line is gone before it reaches the words */
  .says { position: absolute; inset: 0; opacity: 0; visibility: hidden; }
  .words { position: absolute; inset: auto var(--space-gap) var(--space-gap); display: grid; opacity: 0; visibility: hidden; pointer-events: none; }
  .hit { --corner: var(--radius); --side: min(var(--high), var(--across)); position: absolute; inset: 0; padding: 0; border: 0; background: none; cursor: pointer; pointer-events: auto; }
  .top { display: grid; align-items: center; min-height: var(--size-icon); }
</style>
