<!-- 6. Tonight takes the most room, last night most of what is left, and so on, winding in to where it began. -->
<script lang="ts">
  import { Shade } from '../../../coastal';
  import Piece from '../Piece.svelte';
  import Said from '../Said.svelte';
  import { there, type Take } from '../streak';
  let { streak, w, h, grown, lit, lift }: Take = $props();
  const GAP = 4, many = $derived(streak.times.length);
  const pieces = $derived.by(() => {
    const all: { i: number; x: number; y: number; w: number; h: number }[] = [], ways = ['left', 'top', 'right', 'bottom'];
    let x = 0, y = 0, wide = w, high = h, at = h > w * 1.5 ? 3 : 0;
    for (let i = many - 1; i >= 0; i--) {
      const way = ways[at % 4], across = way === 'left' || way === 'right', part = ((across ? wide : high) - GAP) * 0.6, rest = (across ? wide : high) - GAP - part;
      if (!i || rest < 8) { all.push({ i, x, y, w: wide, h: high }); break; }
      all.push(across ? { i, x: way === 'left' ? x : x + rest + GAP, y, w: part, h: high } : { i, x, y: way === 'top' ? y : y + rest + GAP, w: wide, h: part });
      if (across) { if (way === 'left') x += part + GAP; wide = rest; } else { if (way === 'top') y += part + GAP; high = rest; }
      at++;
    }
    return all;
  });
</script>

<div class="all" data-corner style:--side="{Math.min(w, h)}px">
  {#each pieces as { i, x, y, w, h }, n (i)}{@const on = there(grown, many - 1 - n * (many / pieces.length))}
    <Piece {i} art={w > h ? streak.times[i]!.wide : streak.times[i]!.tall} {x} {y} {w} {h} corner={4} scale={0.9 + 0.1 * on} shown={on} back={lit !== undefined && lit !== i ? lift * 0.6 : 0}>{#if !n}<Shade edge="bottom" />{/if}</Piece>
  {/each}
</div>
<div class="said" style:max-width="{pieces[0]!.w - 32}px"><Said {streak} {grown} {lit} {lift} /></div>

<style>
  .all { --corner: var(--radius); position: absolute; inset: 0; overflow: hidden; }
  .said { position: absolute; left: var(--space-gap); bottom: var(--space-gap); }
</style>
