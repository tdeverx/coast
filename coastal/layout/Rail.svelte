<!--
  A side when it is closed: a slim strip down the right of the screen that is always there, with the pictures and icons of what is in it.
  No box of its own: like the side it stands on the blur, of which a sliver stays (`Edge rail`). What is pointed at says what it is in one piece of glass beside the strip, that goes along from one to the next.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Avatar from '../elements/Avatar.svelte';
  import Dot from '../elements/Dot.svelte';
  import Icon from '../elements/Icon.svelte';
  import Note from '../elements/Note.svelte';
  import Ring from '../elements/Ring.svelte';
  import Surface from '../elements/Surface.svelte';
  import { called, reads, type NoteContent } from '../elements/note';
  import { useMotion } from '../materials/linked.svelte';
  import Plane from '../materials/Plane.svelte';
  import { pointed } from '../materials/pointed';
  import Swap from '../materials/Swap.svelte';
  import { useAside } from './aside.svelte';
  import Lazy from './Lazy.svelte';
  let { label, there = true, open = false, top = [], notes, foot = [] }: {
    /** For a screen reader. */
    label: string;
    /** It is part of the screen, so the page leaves room for it. Turn it off on a phone, over a film, or for whoever does not want it. */
    there?: boolean;
    /** The side it belongs to is open and has its place. */
    open?: boolean;
    /** The few that stay put above the rest, like what is going on. */
    top?: NoteContent[];
    /** The ones it is about, like friends. As many as there are: they scroll, and only those in sight exist. */
    notes: NoteContent[];
    /** Stays put at the foot, where the side has its `corner`. */
    foot?: NoteContent[];
  } = $props();
  const { focus, follow } = useMotion(), aside = useAside();
  const shown = $derived(there && !open);
  $effect(() => { aside.rail = there; return () => { aside.rail = false; }; });

  /** What someone points at, or is on with the keyboard, and where that is. */
  let at = $state.raw<{ id: string; node: HTMLElement }>(), y = $state<number>(), root = $state<HTMLElement>();
  const said = $derived([...top, ...notes, ...foot].find(({ id }) => id === at?.id));
  // The strip shows the face or the icon already. What it says is the words, and the picture of what it is about.
  const words = (note: NoteContent): NoteContent => ({ ...note, faces: undefined, icon: undefined, actions: undefined, open: undefined });
  // Its glass only exists while it can be seen: made out of sight, then it comes into focus.
  let made = $state(false), here = $state(false), last = $state.raw<NoteContent>();
  $effect.pre(() => { if (said) last = said; });
  $effect(() => { if (said && shown) made = true; });
  $effect(() => { here = made && shown && !!said; });
  const gone = () => { if (!here) { made = false; y = undefined; } };

  const place = () => { if (at && root) { const box = at.node.getBoundingClientRect(); y = box.top + box.height / 2 - root.getBoundingClientRect().top; } };
  const watch = (id: string): Attachment<HTMLElement> => (node) => {
    const stop = new AbortController(), { signal } = stop;
    const go = () => { at = { id, node }; place(); }, leave = () => { if (at?.node === node) at = undefined; };
    const past = pointed(node, (is) => (is ? go() : leave()));
    node.addEventListener('focusin', (event) => { if ((event.target as Element).matches(':focus-visible')) go(); }, { signal });
    // The browser also says this while what has the keyboard is taken off the page, and nothing may change just then.
    node.addEventListener('focusout', () => queueMicrotask(() => { if (!signal.aborted) leave(); }), { signal });
    return () => { stop.abort(); past(); untrack(leave); };
  };
</script>

{#snippet one(note: NoteContent)}
  {@const face = note.faces?.[0]}
  <div class="one" {@attach watch(note.id)}>
    <Surface material="none" shape="circle" label={called(note)} onclick={note.open}>
      {#if face || note.art}<Avatar name={face?.name ?? note.title} art={face ? face.art : note.art} status={(face as any)?.status} /><i data-tint></i>{:else if note.icon}<span class="icon"><Icon name={note.icon} tone={note.tone} />{#if note.news}<span class="news"><Dot full /></span>{/if}</span>{/if}
      {#if note.done !== undefined}<Ring done={note.done} />{/if}
    </Surface>
  </div>
{/snippet}

<div class="rail" role="group" aria-label={label} inert={!shown} bind:this={root} {@attach focus(() => shown, 'push')} {@attach follow('--past', () => aside.past, 'carry')}>
  <Plane>
    <div class="strip">
      {#if top.length}<div class="few">{#each top as note (note.id)}{@render one(note)}{/each}</div>{/if}
      <div class="many" onscroll={place}><Lazy {label} items={notes} key={({ id }) => id}>{#snippet children(note)}{@render one(note)}{/snippet}</Lazy></div>
      {#if foot.length}<div class="few">{#each foot as note (note.id)}{@render one(note)}{/each}</div>{/if}
    </div>
  </Plane>
  {#if made && last}<div class="says" data-lg-live aria-hidden="true" {@attach follow('--y', () => y, 'push')} {@attach focus(() => here, 'push', { gone })}>
    <Surface material="glass" size="panel" shape="pill" nest fit><Swap id={reads(words(last))} what={words(last)} fit>{#snippet children(note)}<div class="words"><Note short {note} /></div>{/snippet}</Swap></Surface>
  </div>{/if}
</div>

<style>
  .rail { --past: 0px; position: absolute; inset: 0 0 0 auto; width: var(--reach-blur); opacity: 0; visibility: hidden; }
  /* From under the pill, or a player that stays open, to the line where the side has its corner. */
  .strip { position: absolute; inset: max(var(--reach-blur), var(--past) + var(--space-edge)) var(--space-edge) max(var(--space-edge), env(safe-area-inset-bottom)) auto; width: var(--size-control); display: flex; flex-direction: column; }
  .few { display: grid; flex: none; gap: var(--space-gap); }
  /* What scrolls away runs out over the gap it has to what stays put. */
  .many { flex: 1; min-height: 0; padding-block: var(--space-gap); overflow: hidden auto; overscroll-behavior: contain; scrollbar-width: none; pointer-events: auto; mask: linear-gradient(transparent, var(--canvas) var(--space-gap), var(--canvas) calc(100% - var(--space-gap)), transparent); }
  .many:first-child { margin-block-start: calc(-1 * var(--space-gap)); }
  .one { position: relative; }
  i { position: absolute; inset: 0; border-radius: var(--radius-round); }
  .icon { position: relative; display: block; }
  .news { position: absolute; display: flex; top: calc(var(--space-nest) / -2); right: calc(var(--space-nest) / -2); }
  /* Beside the blur and not on it, or the glass would have to look through both. */
  .says { --y: 0px; position: absolute; top: var(--y); right: var(--reach-blur); display: grid; align-content: center; width: max-content; height: 0; opacity: 0; visibility: hidden; pointer-events: none; }
  .words { width: max-content; max-width: calc(var(--size-panel) - 2 * var(--space-nest)); }
</style>
