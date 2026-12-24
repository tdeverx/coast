<!-- Everyone in the party as circles. In a big room the friends who could come wait round the edge. -->
<script lang="ts">
  import Drift from '../../system/Drift.svelte'; import Icon from '../../components/internal/Icon.svelte'; import type { Ring } from '../../system/drift'; import { useMoves } from '../../system/feel'; import { party as film, titles, wide } from '../shared/data'; import { someone, useParty } from './party.svelte';
  let { room = false, small = false, onring }: { room?: boolean; small?: boolean; onring?: (r: Ring, over: boolean) => void } = $props(); const party = useParty(), moves = useMoves();
  type Who = { id: string; r: number; inside: boolean; near?: boolean };
  const n = $derived(party.everyone.length), base = $derived((room ? small ? [56, 44, 34, 29] : [76, 66, 54, 46] : [58, 48, 38, 32])[n < 4 ? 0 : n < 7 ? 1 : n < 10 ? 2 : 3]);
  // The closer your taste, the bigger the face. You are always the same.
  const size = (id: string) => id === party.profile ? base : Math.round(base * (.7 + someone(id).taste / 100 * .36));
  const list = $derived<Who[]>([...party.everyone.map(id => ({ id, r: size(id), inside: true })), ...(room ? party.outside.map(id => ({ id, r: small ? 26 : 36, inside: false, near: party.asked.includes(id) })) : [])]);
  const says = (b: Who) => b.id === party.profile ? party.reacted.ferry : b.id === film.host ? party.echo : '', called = (id: string) => id === party.profile ? 'You' : someone(id).name;
  const line = (b: Who) => b.id === film.host ? 'Host' : b.near ? 'Asked' : '';
</script>
<Drift bodies={list} ring={room ? small ? 132 : 210 : 0} gap={room && !small ? 16 : 9} name={room ? 28 : 20} label={b => `${called(b.id)}${b.inside ? b.id === film.host ? ', hosting' : '' : b.near ? ', asked' : ', not in the party. Open to invite'}`} {onring} onask={b => { if (!party.asked.includes(b.id)) party.ask(b.id); }} onpress={(b, e) => party.open(b.id === party.profile ? { kind: 'faces' } : { kind: 'friend', id: b.id }, e)}>
  {#snippet item(b)}{@const p = someone(b.id)}<span class="ball" class:out={!b.inside} class:near={b.near} data-art-host>{#if !b.inside && p.title}<span class="skin"><img data-art src={wide(p.title)} alt="" draggable="false" /></span>{:else}<img class="ghost" data-art src={wide(p.title ?? film.title)} alt="" />{/if}<img class="who" src={p.face} alt="" draggable="false" /><i class="rim"></i>
    {#if says(b)}{#key says(b)}<em in:moves.pop={{ from: .3 }} out:moves.pop>{says(b)}</em>{/key}{/if}{#if b.near}<u in:moves.pop><Icon name="clock" /></u>{/if}
    <b>{called(b.id)}{#if line(b)}<small>{line(b)}</small>{:else if !b.inside && p.title && room && !small}<small>{titles[p.title].name}</small>{/if}</b></span>{/snippet}
</Drift>
<style>
  .ball { position: relative; display: block; width: 100%; height: 100%; border-radius: 50%; } img { display: block; width: 100%; height: 100%; object-fit: cover; border-radius: 50%; } .skin, .who, .ghost, .rim { position: absolute; inset: 0; border-radius: 50%; } .skin { overflow: hidden; } .ghost { opacity: 0; } .out .who { inset: 16%; width: 68%; height: 68%; } .out { filter: saturate(.75) brightness(.82); transition: filter var(--action-feedback); } .near, .out:hover { filter: none; }
  .rim { box-shadow: inset 0 0 0 1px rgb(255 255 255 / .22), inset 0 10px 18px -8px rgb(255 255 255 / .5), inset 0 -14px 22px -8px rgb(0 0 0 / .42), 0 10px 26px rgb(0 0 0 / .35); }
  b { position: absolute; left: 50%; top: calc(100% + 3px); translate: -50% 0; font: 750 12px/14px var(--font-sans); white-space: nowrap; text-align: center; text-shadow: 0 1px 5px #000, 0 0 3px #000; } small { display: block; font: 500 11px/13px var(--font-sans); opacity: .78; }
  em { position: absolute; z-index: 2; right: -6%; top: -6%; font: 26px/1 var(--font-sans); filter: drop-shadow(0 3px 6px rgb(0 0 0 / .5)); } u { position: absolute; z-index: 2; right: -4px; top: -4px; width: 24px; height: 24px; display: grid; place-items: center; border-radius: 50%; background: #fff; color: #0b0e15; } u :global(svg) { width: 14px; height: 14px; }
</style>
