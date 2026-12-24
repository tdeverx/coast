<!--
  One thing the app tells you: who or what it is about, what happened, and what you can do about it.
  It has no body of its own. Put it in a surface for a row, or on a blur for a caption.
-->
<script lang="ts">
  import Icon from './Icon.svelte';
  import Media from './Media.svelte';
  import Ring from './Ring.svelte';
  import Surface from './Surface.svelte';
  import Text from './Text.svelte';
  import { inkOf, useAnswer } from '../materials/answer.svelte';
  import { clock, type NoteContent } from './note';

  let { note, loud = false, material = 'fill', more = 0 }: {
    /** What it says. See `elements/note.ts`. */
    note: NoteContent;
    /** Says it in the size of a title, for when it is the only thing being said. */
    loud?: boolean;
    /** What its buttons are made of. Glass where the note stands on the page or a blur, a tint inside another surface. */
    material?: 'glass' | 'fill';
    /** How many wait behind it. */
    more?: number;
  } = $props();
  const answer = useAnswer(() => !!note.open, () => false);
  const faces = $derived(note.faces?.slice(0, 3) ?? []);
</script>

<div class="note" class:loud data-ink={note.open && inkOf(answer.steps)}>
  <!-- Under the rest, so the buttons on it can be pressed on their own. -->
  {#if note.open}<button class="open" data-corner type="button" data-answer={answer.steps || undefined} {@attach answer.watch} aria-label={[note.title, note.line].filter(Boolean).join(', ')} onclick={note.open}></button>{/if}
  {#if note.own}<div class="own">{@render note.own()}</div>{/if}
  <div class="row">
  <div class="lead">
    {#each faces as face (face.name)}<div class="one"><Media size="control" shape="circle" art={face.art} name={face.name} /></div>{:else}
      {#if note.art}<Media size="control" shape="circle" art={note.art} name="" />{:else if note.icon}<Surface shape="circle"><Icon name={note.icon} tone={note.tone} /></Surface>{/if}
    {/each}
    {#if note.done !== undefined}<Ring done={note.done} />{/if}
  </div>
  <div class="words"><Text as="p" role={loud ? 'title' : 'body'}>{note.title}</Text>{#if note.line}<Text as="p" quiet role={loud ? 'body' : 'small'}>{note.line}</Text>{/if}</div>
  {#if note.left !== undefined}<div role="timer"><Text quiet counts>{clock(note.left)}</Text></div>{/if}
  {#each note.actions as action (action.text)}
    <div class="end">{#if action.icon}<Surface {material} shape="circle" label={action.text} onclick={action.run}><Icon name={action.icon} /></Surface>{:else}<Surface {material} shape="round" onclick={action.run}><Text>{action.text}</Text></Surface>{/if}</div>
  {/each}
  {#if more}<Text quiet counts>+{more}</Text>{/if}
  </div>
</div>

<style>
  .note { position: relative; display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-gap); width: 100%; pointer-events: none; }
  .row { display: flex; align-items: center; gap: var(--space-nest); min-height: var(--outer-height, var(--size-control)); }
  .loud > .row { gap: var(--space-gap); }
  .own { position: relative; }
  .open {
    --corner: var(--radius-round);
    position: absolute;
    inset: calc(-1 * var(--space-nest));
    padding: 0;
    border: 0;
    --side: var(--height-row);
    background: none;
    pointer-events: auto;
    cursor: pointer;
    transition: background var(--motion);
  }
  /* In a surface it fills that surface, corner included. */
  .note:not(.loud) > .open { --corner: calc(var(--outer-corner, var(--radius)) + var(--space-nest)); }
  .open[data-answer] { background: color-mix(in srgb, var(--ink) calc(var(--steps) * var(--opacity-hover)), transparent); }
  .open[data-answer='1'] { --steps: 1; }
  .open[data-answer='2'] { --steps: 2; }
  .open[data-answer='3'] { --steps: 3; }
  .note :global(.coastal-surface:not([data-press])) { pointer-events: none; }
  .lead { position: relative; display: flex; flex: none; }
  .one + .one { margin-inline-start: calc(-1 * var(--space-gap)); }
  .words { position: relative; flex: 1; min-width: 0; }
  /* Words need more room to the end than a button or a picture, which has the shape of the end itself. */
  .note:not(.loud) > .row > :global(:last-child:not(.end)) { padding-inline-end: var(--space-nest); }
  .end { position: relative; flex: none; width: max-content; }
</style>
