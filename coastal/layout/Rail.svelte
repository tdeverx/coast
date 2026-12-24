<!--
  A side when it is closed: a slim strip down the right of the screen that is always there, with the pictures and icons of what is in it.
  No box of its own: like the side it stands on the blur, of which a sliver stays (`Edge rail`). What is pointed at says what it is in one piece of glass beside the strip, that goes along from one to the next.
  Pressed, that same glass grows into the page of it, and the strip stays where it is.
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
  import Button from '../elements/Button.svelte';
  import Link from '../elements/Link.svelte';
  import Text from '../elements/Text.svelte';
  import { called, reads, type NoteContent } from '../elements/note';
  import { useMotion } from '../materials/linked.svelte';
  import Plane from '../materials/Plane.svelte';
  import { pointed } from '../materials/pointed';
  import { resized } from '../materials/resized';
  import Swap from '../materials/Swap.svelte';
  import { useAside } from './aside.svelte';
  import { handKeys } from './keyboard';
  import Lazy from './Lazy.svelte';
  import type { SidePage } from './Side.svelte';
  let { label, there = true, open = false, notes, foot = [], page, from, back, onclose }: {
    /** For a screen reader. */
    label: string;
    /** It is part of the screen, so the page leaves room for it. Turn it off on a phone, over a film, or for whoever does not want it. */
    there?: boolean;
    /** The side it belongs to is open and has its place. */
    open?: boolean;
    /** The ones it is about, like friends. As many as there are: they scroll, and only those in sight exist. */
    notes: NoteContent[];
    /** The few that stay put at the foot, the last one where the side has its `corner`. */
    foot?: NoteContent[];
    /** What was pressed, to use right there beside the strip, while everything else stays as it is. The `open` of a note brings it. Another one takes its place in the same glass. */
    page?: SidePage;
    /** The `id` of the one on the strip that the page is of. It stands next to that. */
    from?: string;
    /** The way back, for a page that came out of another. */
    back?: () => void;
    /** Someone wants the page gone: a press beside it, or Escape. */
    onclose?: () => void;
  } = $props();
  const { focus, follow } = useMotion(), aside = useAside();
  const shown = $derived(there && !open);
  $effect(() => { aside.page = shown && !!page; return () => { aside.page = false; }; });
  $effect(() => { aside.rail = there; return () => { aside.rail = false; }; });

  /** What someone points at, or is on with the keyboard, and where that is. */
  let at = $state.raw<{ id: string; node: HTMLElement }>(), y = $state<number>(), root = $state<HTMLElement>();
  const said = $derived([...notes, ...foot].find(({ id }) => id === at?.id));
  // The strip shows the face or the icon already. What it says is the words, and the picture of what it is about.
  const words = (note: NoteContent): NoteContent => ({ ...note, faces: undefined, icon: undefined, actions: undefined, open: undefined });
  /** The page goes before what is pointed at, so nothing changes under whoever is using it. */
  const now = $derived<{ id: string; note?: NoteContent; page?: SidePage } | undefined>(page ? { id: `page ${page.id}`, page } : said && { id: reads(words(said)), note: words(said) });
  // Its glass only exists while it can be seen: made out of sight, then it comes into focus.
  let made = $state(false), here = $state(false), last = $state.raw<typeof now>();
  $effect.pre(() => { if (now) last = now; });
  $effect(() => { if (now && shown) made = true; });
  $effect(() => { here = made && shown && !!now; });
  const gone = () => { if (!here) { made = false; y = undefined; } };

  /** Where each of them stands, for as long as it exists. */
  const nodes = new Map<string, HTMLElement>();
  let strip = $state<HTMLElement>(), box = $state<HTMLElement>(), high = $state(0);
  /** Next to what it is about, and a page as near to that as the screen has room for, under a player. */
  const place = () => {
    const node = page ? nodes.get(from ?? '') : at?.node;
    if (!node || !root || !strip) return;
    const { top, height } = node.getBoundingClientRect(), all = root.getBoundingClientRect(), middle = top + height / 2 - all.top, style = getComputedStyle(root);
    const first = Math.max(parseFloat(style.getPropertyValue('--space-edge')), aside.past && aside.past + parseFloat(style.getPropertyValue('--space-gap')));
    y = page ? Math.max(first + high / 2, Math.min(strip.offsetTop + strip.offsetHeight - high / 2, middle)) : middle;
  };
  $effect(() => { void page; void from; void high; void aside.past; untrack(place); });
  const measure: Attachment<HTMLElement> = (node) => resized(() => { high = node.closest<HTMLElement>('.coastal-surface')!.offsetHeight - node.closest<HTMLElement>('.swap')!.offsetHeight + node.offsetHeight; }, node);
  // Whoever pressed it with the keyboard goes on in it, and back to where they were when it goes.
  $effect(() => {
    if (!page) return;
    const node = untrack(() => nodes.get(from ?? ''))?.querySelector('button');
    if (node?.matches(':focus-visible')) void Promise.resolve().then(() => box?.focus({ preventScroll: true }));
    return () => { const had = box?.contains(document.activeElement); if (had && !page) node?.focus({ preventScroll: true }); else handKeys(() => (page ? box : node ?? undefined)); };
  });
  const key = (event: KeyboardEvent) => { if (event.key === 'Escape' && page && shown && !event.defaultPrevented) { event.preventDefault(); if (back) back(); else onclose?.(); } };
  const watch = (id: string): Attachment<HTMLElement> => (node) => {
    nodes.set(id, node);
    const stop = new AbortController(), { signal } = stop;
    const go = () => { at = { id, node }; place(); }, leave = () => { if (at?.node === node) at = undefined; };
    const past = pointed(node, (is) => (is ? go() : leave()));
    node.addEventListener('focusin', (event) => { if ((event.target as Element).matches(':focus-visible')) go(); }, { signal });
    // The browser also says this while what has the keyboard is taken off the page, and nothing may change just then.
    node.addEventListener('focusout', () => queueMicrotask(() => { if (!signal.aborted) leave(); }), { signal });
    return () => { if (nodes.get(id) === node) nodes.delete(id); stop.abort(); past(); untrack(leave); };
  };
</script>

{#snippet one(note: NoteContent)}
  {@const face = note.faces?.[0]}
  <div class="one" {@attach watch(note.id)}>
    <Surface material="none" shape="circle" label={called(note)} tells={{ open: !!page && from === note.id }} onclick={note.open}>
      {#if face || note.art}<Avatar name={face?.name ?? note.title} art={face ? face.art : note.art} status={face?.status} /><i data-tint></i>{:else if note.icon}<span class="icon"><Icon name={note.icon} tone={note.tone} />{#if note.news}<span class="news"><Dot full /></span>{/if}</span>{/if}
      {#if note.done !== undefined}<Ring done={note.done} />{/if}
    </Surface>
  </div>
{/snippet}

<svelte:window onkeydown={key} onresize={place} />
<!-- Takes every press beside it, so that only sends the page away and presses nothing. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
{#if page && shown}<div class="outside" onclick={onclose}></div>{/if}
<div class="rail" role="group" aria-label={label} inert={!shown} bind:this={root} {@attach focus(() => shown, 'push')} {@attach follow('--held', () => aside.past, 'carry')} {@attach follow('--past', () => Math.max(aside.past, aside.pill) || undefined, 'carry')}>
  <Plane>
    <div class="strip" bind:this={strip}>
      <div class="many" onscroll={place}><Lazy {label} items={notes} key={({ id }) => id}>{#snippet children(note)}{@render one(note)}{/snippet}</Lazy></div>
      {#if foot.length}<div class="few">{#each foot as note (note.id)}{@render one(note)}{/each}</div>{/if}
    </div>
  </Plane>
  {#if made && last}<div class="says" data-lg-live bind:this={box} role={page ? 'dialog' : undefined} tabindex="-1" aria-label={page?.title} aria-hidden={!page} {@attach follow('--y', () => y, 'push')} {@attach focus(() => here, 'push', { gone })}>
    <Surface material="glass" size="panel" shape="pill" nest fit><Swap id={last.id} what={last} fit>{#snippet children({ note, page }, here)}
      {#if note}<div class="words"><Note short {note} /></div>
      {:else if page}<div class="page" {@attach here && measure}>
        <div class="title" data-ends>{#if back}<Button bare size="small" material="none" icon="left" label="Back" onclick={back} />{/if}{#if page.href}<h2><Link role="title" label={page.title} href={page.href} /></h2>{:else}<Text as="h2" role="title">{page.title}</Text>{/if}</div>
        <!-- svelte-ignore a11y_no_noninteractive_tabindex (it scrolls, so the keyboard has to reach it) -->
        <div class="body" role="group" aria-label={page.title} tabindex="0">{@render page.content(here && !!now, page)}</div>
      </div>{/if}
    {/snippet}</Swap></Surface>
  </div>{/if}
</div>

<style>
  .outside { position: absolute; inset: 0; pointer-events: auto; }
  .rail { --held: 0px; --past: calc(var(--space-edge) + var(--size-control)); position: absolute; inset: 0 0 0 auto; width: var(--reach-blur); opacity: 0; visibility: hidden; }
  /* From under the pill, or the player it stands in, to the line where the side has its corner. */
  .strip { position: absolute; inset: var(--past) var(--space-edge) max(var(--space-edge), env(safe-area-inset-bottom)) auto; width: var(--size-control); display: flex; flex-direction: column; }
  .few { display: grid; flex: none; gap: var(--space-gap); }
  /* What scrolls away runs out over the gap it has to what stays put. */
  .many { flex: 1; min-height: 0; padding-block: var(--space-gap); overflow: hidden auto; overscroll-behavior: contain; scrollbar-width: none; pointer-events: auto; mask: linear-gradient(transparent, var(--canvas) var(--space-gap), var(--canvas) calc(100% - var(--space-gap)), transparent); }
  .one { position: relative; }
  i { position: absolute; inset: 0; border-radius: var(--radius-round); }
  .icon { position: relative; display: block; }
  .news { position: absolute; display: flex; top: calc(var(--space-nest) / -2); right: calc(var(--space-nest) / -2); }
  /* Beside the blur and not on it, or the glass would have to look through both. */
  .says { --y: 0px; position: absolute; top: var(--y); right: var(--reach-blur); display: grid; align-content: center; width: max-content; height: 0; opacity: 0; visibility: hidden; pointer-events: none; outline: none; }
  /* As wide as a panel. What is more than fits on the screen scrolls. */
  .page { display: flex; flex-direction: column; gap: var(--space-nest); width: calc(min(var(--size-panel), 100vw - var(--reach-blur) - var(--space-edge)) - 2 * var(--space-nest)); max-height: calc(100svh - max(var(--space-edge), var(--held) + var(--space-gap)) - var(--space-edge) - 2 * var(--space-nest)); }
  .title { display: flex; flex: none; align-items: center; gap: var(--space-nest); min-height: var(--size-control); }
  h2 { margin: 0; font: inherit; }
  /* What scrolls cuts off what stands out of it, so there is room for glass that lifts. It takes no space. */
  .body { min-height: 0; margin: calc(-1 * var(--space-tight)); padding: var(--space-tight); overflow: hidden auto; overscroll-behavior: contain; scrollbar-width: none; }
  .words { width: max-content; max-width: calc(var(--size-panel) - 2 * var(--space-nest)); }
</style>
