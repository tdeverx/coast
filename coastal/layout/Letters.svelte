<!-- A long list with its letters along the right side. Press one, or draw a finger over them, and the list is there. They stay in sight for as long as the list is. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Text from '../elements/Text.svelte';
  import { inkOf, useAnswer } from '../materials/answer.svelte';
  import { resized } from '../materials/resized';
  let { label, marks, onto, children }: {
    /** For a screen reader. */
    label: string;
    /** Everything there is to go to, in its order. `says` is at most three signs. */
    marks: { id: string; says: string }[];
    /** Goes there. */
    onto: (id: string) => void;
    /** The list. */
    children: Snippet;
  } = $props();
  const answers = new Map<string, ReturnType<typeof useAnswer>>();
  const answerOf = (id: string) => { const had = answers.get(id) ?? useAnswer(() => true, () => false); answers.set(id, had); return had; };
  let room = $state(0), line = $state(1);
  const measure: Attachment<HTMLElement> = (node) => resized(() => { room = node.clientHeight; line = node.firstElementChild?.firstElementChild?.clientHeight || line; }, node);
  /** As many as there is room for, spread over all of them. The first and the last are always there. */
  const shown = $derived.by(() => {
    const most = Math.max(2, Math.floor(room / line)), last = marks.length - 1;
    return marks.length <= most ? marks : Array.from({ length: most }, (_, i) => marks[Math.round((i * last) / (most - 1))]!);
  });
  /** Between two that are written there are the ones that are not. */
  const along: Attachment<HTMLElement> = (node) => {
    const off = new AbortController(), { signal } = off;
    let at = '';
    const go = ({ clientY }: PointerEvent) => {
      const { top, height } = node.getBoundingClientRect(), one = marks[Math.min(marks.length - 1, Math.max(0, Math.floor(((clientY - top) / height) * marks.length)))];
      if (one && one.id !== at) onto((at = one.id));
    };
    node.addEventListener('pointerdown', (event) => { if (event.button) return; at = ''; node.setPointerCapture(event.pointerId); go(event); }, { signal });
    node.addEventListener('pointermove', (event) => { if (node.hasPointerCapture(event.pointerId)) go(event); }, { signal });
    return () => off.abort();
  };
  /** A press was heard above. This is for the keyboard. */
  const keyed = (id: string) => (event: MouseEvent) => { if (!event.detail) onto(id); };
</script>

<div class="letters">
  <div class="list">{@render children()}</div>
  {#if marks.length > 1}<nav aria-label={label} {@attach measure}><div class="marks" {@attach along}>{#each shown as { id, says } (id)}{@const answer = answerOf(id)}<button type="button" data-ink={inkOf(answer.steps)} {@attach answer.watch} onclick={keyed(id)}><Text role="small" counts>{says}</Text></button>{/each}</div></nav>{/if}
</div>

<style>
  .letters { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--space-nest); }
  .list { min-width: 0; }
  /* Between the bar on top and the foot of the screen. It stands in the edge of the page, where a thumb finds it. */
  nav { position: sticky; top: calc(var(--space-edge) + var(--size-control)); display: grid; align-content: center; width: var(--size-icon-large); height: calc(100svh - 2 * (var(--space-edge) + var(--size-control))); margin-inline-end: calc(-1 * var(--space-gap)); pointer-events: none; }
  .marks { display: grid; pointer-events: auto; touch-action: none; user-select: none; -webkit-user-select: none; cursor: pointer; }
  button { display: grid; place-items: center; min-width: 0; padding: calc(var(--space-tight) / 2) 0; border: 0; background: none; color: inherit; cursor: pointer; }
</style>
