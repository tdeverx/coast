<!-- The top of a profile, and everything stuck on it. What is stuck down is one picture, so a full wall costs no more than an empty one. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { Avatar, Button, Stack, Text } from '../../coastal';
  import type { Game } from './game.svelte';
  import { stickerOf, type StickerId } from './shows';
  import type { Table } from './table/table';

  let { game, table, art, name, face, line, held = $bindable() }: { game: Game; table: Table; art: string; name: string; face: string; line: string; held?: StickerId } = $props();
  let wall = $state<HTMLElement>(), baked = $state<HTMLCanvasElement>(), host = $state<HTMLElement>(), wide = $state(0), high = $state(0), dial = $state(0);
  const large = $derived(dial * 1.35), pictures = new Map<string, Promise<HTMLImageElement>>();
  const picture = (id: StickerId) => { if (!pictures.has(id)) pictures.set(id, (async () => { const image = new Image(); image.src = stickerOf(id).art; await image.decode(); return image; })()); return pictures.get(id)!; };

  /** All of them into one picture, in the order they were stuck. */
  let turn = 0;
  async function bake() {
    const now = ++turn, all = game.wall, canvas = baked; if (!canvas || !wide || !high) return;
    const images = await Promise.all(all.map(({ id }) => picture(id))); if (now !== turn) return;
    const by = Math.min(devicePixelRatio, 2), draw = canvas.getContext('2d')!; canvas.width = wide * by; canvas.height = high * by; draw.scale(by, by);
    for (const [i, { x, y, turn }] of all.entries()) { draw.save(); draw.translate(x * wide, y * high); draw.rotate(turn); draw.shadowColor = 'rgb(0 0 0 / 0.45)'; draw.shadowBlur = 5 * by; draw.shadowOffsetY = 1.5 * by; draw.drawImage(images[i]!, -large / 2, -large / 2, large, large); draw.restore(); }
  }
  $effect(() => { void [game.wall, wide, high, large, baked]; void bake(); });
  onMount(() => (host ? table.on(host) : undefined));
  $effect(() => { if (!held || !large) return; const id = held; void table.hold(stickerOf(id).art, large); wall?.scrollIntoView({ block: 'start', behavior: 'smooth' }); return () => table.let(); });
  async function press() {
    const id = held; if (!id) return;
    const at = await table.press(); if (!at) return;
    game.stick({ id, x: at.x / wide, y: at.y / high, turn: at.turn }); await picture(id); await bake();
    table.let(); held = undefined;
  }
  const keys = (event: KeyboardEvent) => { if (!held) return; if (event.key === 'Escape') held = undefined; else if (event.key === 'ArrowLeft') table.turnHeld(0.12); else if (event.key === 'ArrowRight') table.turnHeld(-0.12); else return; event.preventDefault(); };
  /** The wheel turns it while it is in the hand, so the page must not go along. */
  const wheel = (node: HTMLElement) => { const on = (event: WheelEvent) => { if (!held) return; event.preventDefault(); table.turnHeld(-(event.deltaY || event.deltaX) * 0.0025); }; node.addEventListener('wheel', on, { passive: false }); return () => node.removeEventListener('wheel', on); };
</script>

<svelte:window onkeydown={keys} />
<div class="wall" bind:this={wall} bind:clientWidth={wide} bind:clientHeight={high} {@attach wheel}>
  <img src={art} alt="" />
  <canvas bind:this={baked} aria-label={`${game.wall.length} stickers on it`}></canvas>
  <div class="dial" bind:clientWidth={dial}></div>
  <div class="who"><Stack gap="nest"><div class="face"><Avatar {name} art={face} size="fill" /></div><Text as="h1" role="hero">{name}</Text><Text quiet>{line}</Text></Stack></div>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (the button below does the same) -->
  <div class="hand" class:held={!!held} bind:this={host} onclick={press}></div>
  {#if held}<div class="says"><Stack across><Button label="Stick it here for good" tinted onclick={press} /><Button label="Put it back" onclick={() => (held = undefined)} /></Stack></div>{/if}
</div>

<style>
  .wall { position: relative; height: var(--size-hero); overflow: hidden; isolation: isolate; }
  img, canvas, .hand { position: absolute; inset: 0; width: 100%; height: 100%; }
  img { object-fit: cover; mask-image: linear-gradient(#000 60%, transparent); }
  canvas { pointer-events: none; }
  .dial { position: absolute; width: var(--size-dial); visibility: hidden; }
  .who { position: absolute; left: var(--space-edge); bottom: var(--space-edge); }
  .face { width: var(--size-dial); height: var(--size-dial); }
  .hand { pointer-events: none; }
  .hand.held { pointer-events: auto; cursor: none; touch-action: none; }
  .says { position: absolute; right: var(--space-edge); bottom: var(--space-edge); }
</style>
