<!-- Who or what it is about, as a circle that sits inside the capsule. Work in progress runs round its edge. -->
<script lang="ts">
  import Face from '../../system/Face.svelte'; import Icon from '../../components/internal/Icon.svelte'; import Badge from '../charts/kit/Badge.svelte'; import { useMoves } from '../../system/feel'; import { people, tall, wide } from '../shared/data'; import type { Note } from './note.svelte';
  let { note: n, group = false }: { note: Note; group?: boolean } = $props(); const moves = useMoves(), faces = $derived((n.who ?? []).slice(0, group ? 3 : 1));
</script>
<span class="lead" class:busy={!!n.work} style:width={`${36 + Math.max(0, faces.length - 1) * 14}px`}>
  {#if faces.length}{#each faces as id, i (id)}<span class="one" style:left={`${i * 14}px`} style:z-index={9 - i} in:moves.pop><Face person={people[id]} size={36} dot={false} /></span>{/each}
  {:else if n.badge}<Badge art={tall(n.badge.art)} shape={n.badge.shape} size="36px" />{:else if n.icon}{#key n.icon}<span class="ic" class:bad={n.bad} in:moves.pop><Icon name={n.icon} /></span>{/key}{:else if n.art}<img src={wide(n.art)} alt="" />{/if}
  {#if n.work}<svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="16.5" /><circle class="done" cx="18" cy="18" r="16.5" pathLength="1" style:stroke-dashoffset={1 - n.work.done / n.work.of} /></svg>{/if}</span>
<style>
  .lead { position: relative; flex: none; display: block; height: 36px; transition: width var(--move); } .one { position: absolute; top: 0; border-radius: 50%; } .one + .one { box-shadow: 0 0 0 2px rgb(8 10 15 / .9); } .one:first-child { box-shadow: 0 0 0 2px rgb(8 10 15 / .4); }
  img { width: 36px; height: 36px; border-radius: 50%; object-fit: cover; display: block; transition: scale var(--move); } .busy img { scale: .72; } .ic { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 50%; background: rgb(255 255 255 / .16); } .ic :global(svg) { width: 16px; height: 16px; } .bad { background: color-mix(in srgb, var(--alert) 82%, black); }
  svg { position: absolute; inset: 0; rotate: -90deg; } circle { fill: none; stroke: rgb(255 255 255 / .2); stroke-width: 3; } .done { stroke: #fff; stroke-linecap: round; stroke-dasharray: 1; transition: stroke-dashoffset .12s linear; }
</style>
