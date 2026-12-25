<!-- Everyone in the party on their way between two pages: from the line in the card, or their circles, to the circles on See more, and back.
     Only while the page changes. It draws them itself, over both pages, and the pages hide theirs meanwhile. -->
<script lang="ts">
  import { onDestroy } from 'svelte'; import { someone, useParty, type Which } from './party.svelte';
  let { which, at, deeper, gone, on = $bindable() }: { which: Which; /** 0 on the first page, 1 on See more. */ at: number; /** On its way to See more. */ deeper: boolean; /** There is no card to go back to. */ gone: boolean; on: boolean } = $props();
  const party = useParty(); type Spot = { x: number; y: number; r: number }; let spots = $state.raw<(Spot & { id: string; seen: number })[]>([]), root = $state<HTMLElement>();
  // Where they stood on the page that goes stays as it was. The one that comes is still growing, so it is read anew each time.
  let left = new Map<string, Spot>();
  function read(kind: 'home' | 'extra') {
    const page = [...(root?.parentElement?.querySelectorAll(`[data-page=${kind}]`) ?? [])].at(-1), found = new Map<string, Spot>();
    for (const el of page?.querySelectorAll<HTMLElement>(`[data-body], [data-party=${which}] [data-face]`) ?? []) {
      const b = el.getBoundingClientRect(), float = el.dataset.body ? getComputedStyle(el.firstElementChild!).translate.split(' ').map(parseFloat) : [];
      const id = el.dataset.body ?? el.dataset.face!; if (!found.has(id)) found.set(id, { x: b.x + b.width / 2 + (float[0] || 0), y: b.y + b.height / 2 + (float[1] || 0), r: b.width / 2 });
    }
    return found;
  }
  /** Just before the page changes. */
  export const leave = (kind: 'home' | 'extra') => { left = read(kind); };
  $effect(() => {
    void at; if (!on) { spots = []; return; }
    const here = read(deeper ? 'extra' : 'home'), from = deeper ? left : here, to = deeper ? here : left, first = [...from.values()][0];
    // Who has no face of their own on the first page comes out from behind the one that does.
    spots = party.who(which).flatMap(id => { const own = from.get(id), b = to.get(id), a = own ?? first ?? b; return a && b ? [{ id, seen: own ? 2 : Math.max(0, Math.min(1, at * 4)), x: a.x + (b.x - a.x) * at, y: a.y + (b.y - a.y) * at, r: Math.max(4, a.r + (b.r - a.r) * at) }] : []; }).sort((a, b) => Math.min(a.seen, 1.5) - Math.min(b.seen, 1.5));
  });
  onDestroy(() => on = false);
</script>
<div class="flight" bind:this={root} aria-hidden="true">{#each spots as s (s.id)}<span style:opacity={Math.min(1, s.seen) * (gone ? Math.max(0, Math.min(1, at)) : 1)} style:width={`${s.r * 2}px`} style:height={`${s.r * 2}px`} style:transform={`translate3d(${s.x - s.r}px,${s.y - s.r}px,0)`}><img src={someone(s.id).face} alt="" /></span>{/each}</div>
<style>
  .flight { position: absolute; inset: 0; pointer-events: none; z-index: 2; } span { position: absolute; left: 0; top: 0; border-radius: 50%; box-shadow: 0 10px 26px rgb(0 0 0 / .35); } img { display: block; width: 100%; height: 100%; border-radius: 50%; } span::after { content: ''; position: absolute; inset: 0; border-radius: 50%; box-shadow: inset 0 0 0 1px rgb(255 255 255 / .22), inset 0 10px 18px -8px rgb(255 255 255 / .5), inset 0 -14px 22px -8px rgb(0 0 0 / .42); }
</style>
