<!-- Activity: every note that stayed, on one line. Up is what you missed, now is what waits for you, down is what is coming.
     The full page starts at now and reads backwards. -->
<script lang="ts">
  import { flip } from 'svelte/animate'; import SegmentedControl from '../../components/SegmentedControl.svelte'; import Button from '../../components/Button.svelte'; import Plate from '../shared/Plate.svelte'; import Face from '../../system/Face.svelte'; import Goals from '../demo/hub/Goals.svelte'; import Group from '../sidebar/parts/Group.svelte'; import NoteCell from './NoteCell.svelte'; import { onDestroy, untrack } from 'svelte'; import { useMoves } from '../../system/feel'; import { people } from '../shared/data'; import { ahead } from './says'; import { useTalk } from './talk.svelte';
  let { full = false }: { full?: boolean } = $props(); const talk = useTalk(), moves = useMoves(); let tab = $state('all');
  const mine = $derived(talk.notes.filter(n => tab === 'all' || n.group === tab)), before = $derived(full ? mine.filter(n => !n.open) : mine.filter(n => !n.open).reverse()), now = $derived(mine.filter(n => n.open));
  // What was new when you came in keeps its mark until you leave.
  const fresh = untrack(() => new Set(talk.notes.filter(n => !n.seen).map(n => n.id))); onDestroy(() => talk.seen());
  function here(node: HTMLElement) { if (full) return; requestAnimationFrame(() => { const leaf = node.closest('.leaf'); if (leaf && !leaf.scrollTop) leaf.scrollTop = node.getBoundingClientRect().top - leaf.getBoundingClientRect().top - Math.min(420, innerHeight * .5); }); }
</script>
{#snippet coming()}{#each ahead as a (a.text)}<li class="ahead"><time class="nums">{a.at}</time><i></i><div class="cell"><Plate art={a.art} strength={.55}><div class="line">{#if a.who}<Face person={people[a.who[0]]} size={40} dot={false} />{/if}<span class="two"><strong>{a.text}</strong><span>{a.line}</span></span></div></Plate></div></li>{/each}{/snippet}
{#snippet nowRow()}<li class="now" use:here><time class="nums">8:46</time><i></i><h2>Now</h2><div class="cell">{#each now as n (n.id)}<div animate:flip={moves.flip} in:moves.pop out:moves.fold><NoteCell note={n} time /></div>{:else}<p in:moves.pop>Nothing is waiting for you</p>{/each}</div></li>{/snippet}
<div class="tabs" class:hub={!full}><SegmentedControl label="Show" value={tab} onchange={v => tab = v} options={[{ value: 'all', label: 'All' }, { value: 'friends', label: 'Friends' }, { value: 'library', label: 'Library' }, { value: 'goals', label: 'Goals' }]} /></div>
{#key tab}<div class="tab" in:moves.arrive={{ y: 16 }}>
  <ol class:full>
    {#if full}{@render nowRow()}{/if}
    {#each before as n (n.id)}<li class:new={fresh.has(n.id) || !n.seen} animate:flip={moves.flip} in:moves.pop out:moves.fold={{ gap: 10 }}><time class="nums">{n.at}</time><i></i><div class="cell"><NoteCell note={n} />
      <span class="away"><Button actionSize="small" iconShape="circle" contentSpec={{ icon: 'close', label: `Remove, ${n.text}` }} onclick={() => talk.drop(n)} /></span></div></li>{/each}
    {#if !full}{@render nowRow()}{/if}
    {#if !full && tab === 'all'}{@render coming()}{/if}
  </ol>
  {#if full && tab === 'all'}<Group title="Coming up"><ol>{@render coming()}</ol></Group>{/if}
  {#if tab === 'goals'}<Goals />{/if}</div>{/key}
<style>
  .tabs { position: sticky; top: 80px; z-index: 4; justify-self: start; max-width: 100%; } .hub::before { content: ''; position: absolute; z-index: -1; inset: -104px calc(-1 * var(--hub-gutter)) -20px; width: var(--hub-width); max-width: 100vw; backdrop-filter: blur(16px); background: rgb(0 0 0 / .4); mask-image: linear-gradient(#000 78%, transparent), linear-gradient(to right, transparent, #000 38%); mask-composite: intersect; pointer-events: none; } .tab { display: grid; gap: var(--group-gap); min-width: 0; } ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; } li { display: grid; grid-template-columns: 38px 9px minmax(0, 1fr); gap: 10px; align-items: center; position: relative; } li::before { content: ''; position: absolute; left: 52px; top: -10px; bottom: 0; width: 1px; background: rgb(255 255 255 / .28); } li:first-child::before { top: 50%; } .ahead::before { background: repeating-linear-gradient(rgb(255 255 255 / .4) 0 2px, transparent 2px 7px); }
  time { font: 650 12px/16px var(--font-sans); text-align: end; color: var(--quiet-ink); white-space: nowrap; } i { position: relative; width: 9px; height: 9px; border-radius: 50%; background: #fff; box-shadow: 0 0 0 4px rgb(0 0 0 / .5); } .new i { background: var(--accent); box-shadow: 0 0 0 4px color-mix(in srgb, var(--accent) 30%, transparent); } .new time { color: #fff; } .ahead i { background: #000; box-shadow: inset 0 0 0 2px rgb(255 255 255 / .7), 0 0 0 4px rgb(0 0 0 / .5); }
  .cell { position: relative; min-width: 0; } .away { position: absolute; right: 10px; top: 50%; translate: 0 -50%; opacity: 0; transition: opacity var(--action-feedback); } .away:focus-within { opacity: 1; } @media (hover: hover) { .cell:hover .away { opacity: 1; } } .cell:has(:global(.end > *)) .away { display: none; }
  .now { align-items: start; margin-block: 8px; } .now::before { bottom: auto; height: 34px; } .full > .now::before { content: none; } .now > time { color: var(--invite-gold); font-weight: 800; line-height: 32px; } .now > i { margin-top: 12px; background: var(--invite-gold); box-shadow: 0 0 0 5px rgb(255 188 41 / .24); } .now .cell { grid-column: 1 / -1; display: grid; gap: var(--hub-gap); } h2 { font: 850 24px/32px var(--font-sans); letter-spacing: -.03em; } p { font: var(--title); color: var(--quiet-ink); padding: 8px 0 8px 67px; }
  .line { display: flex; align-items: center; gap: 12px; min-height: 56px; padding: 8px 12px; box-sizing: border-box; } .two { flex: 1; text-shadow: 0 1px 6px rgb(0 0 0 / .5); }
</style>
