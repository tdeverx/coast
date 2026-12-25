<!--
  One thing the app tells you: who or what it is about, what happened, and what you can do about it.
  It has no body of its own. Put it in a surface for a row, or on a blur for a caption.
-->
<script lang="ts">
  import Heads from './Heads.svelte';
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

  let { note, loud = false, more = 0, short = false, big = false, turned = false }: {
    /** What it says. See `elements/note.ts`. */
    note: NoteContent;
    /** Says it in the size of a title, for when it is the only thing being said. */
    loud?: boolean;
    /** How many wait behind it. */
    more?: number;
    /** Keeps the title and the line under it to one line each, for rows that are all as high. */
    short?: boolean;
    /** On its picture in full: who it is about at the top, and what it says at the foot in the size of a title. `tall` leaves more of the picture between the two. */
    big?: boolean | 'tall';
    /** The other way round, behind a picture that stands there already: it leaves room for that at its end, and the words run up to it. */
    turned?: boolean;
  } = $props();
  const answer = useAnswer(() => !!note.open, () => false);
  // by hand: as many heads as fit beside the words, and on a picture
  const faces = $derived(note.faces?.slice(0, big ? 6 : 3) ?? []);
</script>

{#snippet lead()}{#if faces.length || note.art || note.icon}<div class="lead">
    {#if faces.length}<Heads {faces} />
    {:else if note.art}<Media size="control" shape="circle" art={note.art} name="" />{:else if note.icon}<Surface shape="circle"><Icon name={note.icon} tone={note.tone} /></Surface>{/if}
    {#if note.done !== undefined}<Ring done={note.done} />{/if}
  </div>{/if}{/snippet}
{#snippet count()}
  {#if note.left !== undefined}<div role="timer"><Text quiet counts>{clock(note.left)}</Text></div>{/if}
  {#if note.news}<Badge count={note.news} />{/if}
{/snippet}
{#snippet does()}
  {#each note.actions as action (action.text)}
    <div class="end"><Button size={loud || big || turned ? 'normal' : 'small'} bare={!!action.icon} icon={action.icon} label={action.text} tinted={!!action.tone} tone={action.tone} danger={action.tone === 'danger'} ends={action.runs ? note.ends : undefined} onclick={action.run} /></div>
  {/each}
{/snippet}

<div class="note" class:loud class:big={!!big} class:tall={big === 'tall'} class:turned data-ink={note.open && inkOf(answer.steps)}>
  <!-- Under the rest, so the buttons on it can be pressed on their own. -->
  {#if note.open}<button class="open" data-corner type="button" data-tint data-answer={answer.steps} {@attach answer.watch} aria-label={called(note)} onclick={note.open}></button>{/if}
  {#if note.own}<div class="own" data-ends="all">{@render note.own()}</div>{/if}
  {#if big && !note.loading}<div class="top">{#if faces.length}{@render lead()}{/if}</div>{/if}
  {#if note.loading}<Waiting as="note" label={note.title} />{:else}<div class="row" data-ends>
  {#if turned}{@render does()}{@render count()}{:else if !big}{@render lead()}{/if}
  <div class="words"><Text as="p" role={loud || big ? 'title' : 'body'} lines={short ? 1 : undefined}>{note.title}</Text>{#if note.line}<Text as="p" quiet role={loud ? 'body' : 'small'} lines={short ? 1 : undefined}>{note.line}</Text>{/if}</div>
  {#if !turned}{@render count()}{/if}
  {#if !turned}{@render does()}{/if}
  {#if note.sign && !note.actions?.length}<Icon name={note.sign} />{/if}
  {#if more}<Text quiet counts>+{more}</Text>{/if}
  {#if turned}<span class="room" data-body></span>{/if}
  </div>{/if}
</div>

<style>
  .note { position: relative; display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-gap); width: 100%; pointer-events: none; }
  .row { display: flex; align-items: center; gap: var(--space-nest); min-height: var(--outer-height, var(--size-control)); }
  .loud > .row { gap: var(--space-gap); }
  /* Two rows high, less the gap round it. */
  .big { grid-template-rows: 1fr auto; min-height: calc(var(--height-rows) - 2 * var(--space-nest)); }
  /* Less the gap round it. by hand: three rows and the gaps between them */
  .tall { min-height: calc(3 * var(--height-row) + 2 * var(--space-gap) - 2 * var(--space-nest)); }
  .big > .row { align-items: end; }
  .top { display: flex; }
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
  .words { position: relative; flex: 1; min-width: 0; }
  .turned .words { text-align: end; }
  .room { flex: none; width: var(--size-control); }
  .end { position: relative; flex: none; width: max-content; }
</style>
