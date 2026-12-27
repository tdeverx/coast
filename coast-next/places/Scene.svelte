<!--
  A row that is a place instead of cards, drawn on one canvas as wide as the page. It moves only while someone is there, and what counts right now has its name under it.
  Only an idea, so like `card-looks` it stands outside what the check of the kit reads. What is approved moves into the kit, by its rules.
-->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { Button, Swap, Text } from '../../coastal';
  import { useLink } from '../../coastal/materials/linked.svelte';
  import { nearScreen } from '../../coastal/materials/near';
  import { resized } from '../../coastal/materials/resized';
  import { films, scenes, type Film, type Hand, type SceneName, type View } from './scenes';
  let { as, all, onopen, hint = '', action }: { as: SceneName; all: Film[]; onopen: (id: string) => void; /** Said while nothing counts yet. */ hint?: string; /** The button of a scene that does something. */ action?: string } = $props();
  const link = useLink();
  let at = $state(0), did = $state(false), hands = $state(false), go = () => {};
  const now = $derived(all[at] && { ...all[at], line: (did && all[at].then) || all[at].line });
  const drawn: Attachment<HTMLCanvasElement> = (canvas) => {
    const pen = canvas.getContext('2d')!, scene = scenes[as](), hand: Hand = { x: 0, y: 0, near: 0, down: false }, off = new AbortController(), { signal } = off, corner = parseFloat(getComputedStyle(canvas).getPropertyValue('--radius')) / 2;
    let there = false, runs = false, stop = () => {}, view: View | undefined, sized = () => {}, start = { x: 0, y: 0, of: undefined as number | true | undefined }, inside = true;
    const ends = () => { if (view) view.end = parseFloat(getComputedStyle(canvas).scrollPaddingInlineEnd) || 24; };
    go = () => { if (view) scene.go?.(view); run(); };
    const draw = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight; if (!view || !w || !h) return; const sharp = Math.min(2, devicePixelRatio), pw = Math.round(w * sharp), ph = Math.round(h * sharp);
      if (canvas.width !== pw || canvas.height !== ph) Object.assign(canvas, { width: pw, height: ph }); pen.setTransform(sharp, 0, 0, sharp, 0, 0); pen.globalAlpha = 1; pen.imageSmoothingQuality = 'high'; pen.clearRect(0, 0, w, h); if (view.w !== w || view.h !== h) { view.w = w; view.h = h; ends(); } scene.draw(view, hand);
    };
    const run = () => {
      if (runs || !view) return; runs = true;
      stop = link.glide((passed) => { if (!inside) { hand.near = 0; return (runs = false); } const dt = Math.min(0.05, Math.max(0.001, passed)); hand.near += ((there ? 1 : 0) - hand.near) * Math.min(1, dt * 6); if (!there && hand.near < 0.01) hand.near = 0; const next = scene.step(view!, hand, dt); if (next !== undefined && next !== at) { at = next; view!.at = next; } did = !!scene.did?.(at); draw(); return (runs = there || hand.near > 0 || !!scene.busy?.()); });
    };
    const put = (event: PointerEvent) => { const box = canvas.getBoundingClientRect(); hand.x = event.clientX - box.left; hand.y = event.clientY - box.top; };
    canvas.addEventListener('pointerenter', (event) => { put(event); there = true; run(); }, { signal });
    canvas.addEventListener('pointermove', (event) => { put(event); there = true; run(); }, { signal });
    canvas.addEventListener('pointerleave', () => { there = hand.down; }, { signal });
    canvas.addEventListener('pointerdown', (event) => { put(event); if (!view) return; there = hand.down = true; start = { x: hand.x, y: hand.y, of: scene.press?.(view, hand.x, hand.y) }; hands = typeof start.of === 'number'; run(); }, { signal });
    const up = (event: PointerEvent) => { if (!hand.down) return; const moved = Math.hypot(hand.x - start.x, hand.y - start.y) > 6; hand.down = hands = false; scene.drop?.(view!, moved); if (event.type === 'pointerup' && !moved && typeof start.of === 'number') onopen(all[start.of]!.id); if (event.pointerType === 'touch') there = false; };
    addEventListener('pointerup', up, { signal }); addEventListener('pointercancel', up, { signal });
    const sight = nearScreen(canvas, (is) => { inside = is; if (!is || view) return; view = { pen, w: canvas.clientWidth, h: canvas.clientHeight, films: films(all, draw), corner, at: 0, end: 0 }; ends(); const first = scene.step(view, hand, 0.001); if (first !== undefined) at = first; sized = resized(draw, canvas); });
    return () => { off.abort(); stop(); sight(); sized(); };
  };
</script>

<div class="scene" data-as={as}>
  <canvas {@attach drawn} class:hands aria-hidden="true"></canvas>
  <div class="words"><Swap id={now ? `${now.id} ${did}` : 'hint'} what={now ? { name: now.name, line: now.line } : { name: hint, line: '' }} fit>{#snippet children({ name, line })}<Text lines={1}>{name}</Text>{#if line}<Text role="small" quiet lines={1}>{line}</Text>{/if}{/snippet}</Swap>{#if action}<Button label={action} onclick={() => go()} />{/if}</div>
  {#each all as { id, name }, i (i)}<button class="for-keys" onclick={() => onopen(id)}>{name}</button>{/each}
</div>

<style>
  .scene { position: relative; width: 100vw; margin-inline: calc(-1 * var(--space-edge)) calc(-1 * var(--end, var(--space-edge))); display: grid; gap: var(--space-nest); }
  canvas { display: block; width: 100%; height: var(--size-panel); touch-action: pan-y; scroll-padding-inline-end: var(--end, 0px); cursor: pointer; }
  [data-as='cinema'] > canvas, [data-as='road'] > canvas, [data-as='train'] > canvas, [data-as='floating'] > canvas, [data-as='sky'] > canvas, [data-as='reels'] > canvas, [data-as='sofa'] > canvas, [data-as='house'] > canvas, [data-as='rings'] > canvas { height: clamp(320px, 36vw, 560px); }
  [data-as='drift'] > canvas, [data-as='lights'] > canvas, [data-as='vine'] > canvas { height: clamp(280px, 29vw, 460px); }
  .hands { cursor: grabbing; }
  .words { display: flex; align-items: center; justify-content: space-between; margin-inline-end: var(--end, 0px); padding-inline: var(--space-edge); min-height: calc(2 * var(--space-section) / 1.5); }
  .for-keys { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
