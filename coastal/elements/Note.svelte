<!--
  One thing the app tells you: who or what it is about, what happened, and what you can do about it.
  It has no body of its own. Put it in a surface for a row, or on a blur for a caption.
-->
<script lang="ts">
  import Avatar from './Avatar.svelte';
  import Badge from './Badge.svelte';
  import Button from './Button.svelte';
  import Icon from './Icon.svelte';
  import Media from './Media.svelte';
  import Ring from './Ring.svelte';
  import Surface from './Surface.svelte';
  import Text from './Text.svelte';
  import Waiting from './Waiting.svelte';
  import { inkOf, useAnswer } from '../materials/answer.svelte';
  import { called, clock, type NoteContent } from './note';

  let { note, loud = false, more = 0, short = false, turned = false }: {
    /** What it says. See `elements/note.ts`. */
    note: NoteContent;
    /** Says it in the size of a title, for when it is the only thing being said. */
    loud?: boolean;
    /** How many wait behind it. */
    more?: number;
    /** Keeps the title and the line under it to one line each, for rows that are all as high. */
    short?: boolean;
    /** The other way round, behind a picture that stands there already: it leaves room for that at its end, and the words run up to it. */
    turned?: boolean;
  } = $props();
  const answer = useAnswer(() => !!note.open, () => false);
  const faces = $derived(note.faces?.slice(0, 3) ?? []);
</script>

{#snippet count()}
  {#if note.left !== undefined}<div role="timer"><Text quiet counts>{clock(note.left)}</Text></div>{/if}
  {#if note.news}<Badge count={note.news} />{/if}
{/snippet}

<div class="note" class:loud class:turned data-ink={note.open && inkOf(answer.steps)}>
  <!-- Under the rest, so the buttons on it can be pressed on their own. -->
  {#if note.open}<button class="open" data-corner type="button" data-lg-whole data-tint data-answer={answer.steps} {@attach answer.watch} aria-label={called(note)} onclick={note.open}></button>{/if}
  {#if note.own}<div class="own" data-ends="all">{@render note.own()}</div>{/if}
  {#if note.loading}<Waiting as="note" label={note.title} />{:else}<div class="row" data-ends>
  {#if turned}{@render count()}{:else if faces.length || note.art || note.icon}<div class="lead">
    {#each faces as face (face.name)}<div class="one"><Avatar art={face.art} name={face.name} status={face.status} /></div>{:else}
      {#if note.art}<Media size="control" shape="circle" art={note.art} name="" />{:else if note.icon}<Surface shape="circle"><Icon name={note.icon} tone={note.tone} /></Surface>{/if}
    {/each}
    {#if note.done !== undefined}<Ring done={note.done} />{/if}
  </div>{/if}
  <div class="words"><Text as="p" role={loud ? 'title' : 'body'} lines={short ? 1 : undefined}>{note.title}</Text>{#if note.line}<Text as="p" quiet role={loud ? 'body' : 'small'} lines={short ? 1 : undefined}>{note.line}</Text>{/if}</div>
  {#if !turned}{@render count()}{/if}
  {#each note.actions as action (action.text)}
    <div class="end"><Button size={loud ? 'normal' : 'small'} bare={!!action.icon} icon={action.icon} label={action.text} tinted={action.main} tone={action.main ? 'success' : undefined} onclick={action.run} />{#if action.runs && action.icon && note.ends}<Ring ends={note.ends} />{/if}</div>
  {/each}
  {#if note.sign && !note.actions?.length}<Icon name={note.sign} />{/if}
  {#if more}<Text quiet counts>+{more}</Text>{/if}
  {#if turned}<span class="room" data-body></span>{/if}
  </div>{/if}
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
    pointer-events: auto;
    cursor: pointer;
  }
  /* In a surface it fills that surface, corner included. */
  .note:not(.loud) > .open { --corner: calc(var(--outer-corner, var(--radius)) + var(--space-nest)); }
  .note :global(.coastal-surface:not([data-press])) { pointer-events: none; }
  .lead { position: relative; display: flex; flex: none; }
  .one + .one { margin-inline-start: calc(-1 * var(--space-gap)); }
  .words { position: relative; flex: 1; min-width: 0; }
  .turned .words { text-align: end; }
  .room { flex: none; width: var(--size-control); }
  .end { position: relative; flex: none; width: max-content; }
</style>
