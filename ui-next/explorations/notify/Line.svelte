<!-- One note inside the capsule. It says the first line, rolls to the second and comes back, so it can stay one line high.
     Rest on it and both lines stand under each other. A first line too long for the capsule does the same by itself. -->
<script lang="ts">
  import { untrack } from 'svelte'; import Button from '../../components/Button.svelte'; import { reduced, useMoves } from '../../system/feel'; import { wide } from '../shared/data'; import { clock } from '../sidebar/system/hub.svelte'; import Lead from './Lead.svelte'; import type { Note } from './note.svelte'; import { useTalk } from './talk.svelte';
  let { note: n, glass, cap, open, onsize }: { note: Note; glass: boolean; cap: number; open: boolean; onsize: (w: number, h: number) => void } = $props(); const talk = useTalk(), moves = useMoves();
  let a = $state(0), b = $state(0), end = $state(0), turn = $state(false);
  const group = $derived(Math.min(3, n.who?.length ?? 1)), lead = $derived(36 + (group - 1) * 14), line = $derived(n.work ? undefined : n.line);
  const room = $derived(cap - lead - end - 44), long = $derived(a > room), both = $derived((open || long) && !!line), rows = $derived(long ? 2 : 1), second = $derived(turn && !both && !!line);
  const words = $derived(Math.min(room, both ? Math.max(a, Math.min(b, Math.max(a, 220))) : second ? b : a)), high = $derived(both ? rows === 2 ? 78 : 62 : rows === 2 ? 62 : 48), pad = $derived((high - 36) / 2 - (high > 48 ? 1 : 0)), left = $derived(high > 48 ? Math.max(12, Math.min(pad, 14)) : 6);
  $effect(() => { if (a) onsize(Math.ceil(left + lead + 10 + words + (end ? 8 + end + (high > 48 ? 12 : 8) : 16)), high); });
  $effect(() => { void n.text; const l = n.line; untrack(() => turn = false); if (!l || n.work || reduced()) return; const on = setTimeout(() => turn = true, 1900), off = setTimeout(() => turn = false, 4300); return () => { clearTimeout(on); clearTimeout(off); }; });
  const roll = (_: Element, { out = false }: { out?: boolean } = {}) => ({ duration: reduced() ? 0 : out ? 160 : moves.duration * .8, css: (t: number) => `opacity:${Math.min(1, t * 1.6)};filter:blur(${(1 - Math.min(1, t * 1.6)) * 6}px)` });
</script>
<button class="hit" type="button" aria-label={[n.text, n.line].filter(Boolean).join(', ')} onclick={e => talk.press(n, e)}></button>
{#if glass && n.art}<img class="art" src={wide(n.art)} alt="" />{/if}
<div class="line" style:padding-left={`${left}px`} style:padding-right={end ? `${high > 48 ? 12 : 8}px` : '16px'}>
  <Lead note={n} group />
  <span class="say">{#key n.text}<span class="both" in:roll out:roll={{ out: true }} style:--rows={rows}>
    <strong class:wrap={long} style:max-width={`${room}px`} style:transform={`translateY(calc(-50% + ${both ? -9 : second ? -20 : 0}px))`} class:off={second}>{n.text}</strong>
    {#if line}<span class="more" class:alone={second} style:max-width={`${room}px`} style:transform={`translateY(calc(-50% + ${both ? rows * 10 : second ? 0 : 20}px))`} class:off={!both && !second}>{line}</span>{/if}</span>{/key}</span>
  <span class="end" bind:offsetWidth={end}>
    {#if n.answer}<Button actionSize="small" iconShape="circle" contentSpec={{ icon: 'check', label: `Accept, ${n.text}` }} onclick={() => n.reply(true)} /><Button actionSize="small" iconShape="circle" contentSpec={{ icon: 'close', label: `Decline, ${n.text}` }} onclick={() => n.reply(false)} />
    {:else if n.act}{#if n.seconds}<b class="nums">{clock(n.seconds)}</b>{/if}<Button actionSize="small" contentSpec={{ text: n.act.text }} onclick={() => n.run()} />{#if n.holds}<Button actionSize="small" iconShape="circle" contentSpec={{ icon: 'close', label: 'Leave it' }} onclick={() => talk.lower(n)} />{/if}
    {:else if n.undo}<Button actionSize="small" contentSpec={{ text: 'Undo' }} onclick={() => n.back()} />
    {:else if n.work}<b class="nums">{n.work.done} of {n.work.of}</b>
    {:else if n.steps}<span class="steps" role="img" aria-label={`Step ${n.steps} of 3`}>{#each [1, 2, 3] as s}<i class:on={s <= n.steps}></i>{/each}</span>{/if}
  </span>
</div>
<span class="rule" aria-hidden="true"><strong bind:offsetWidth={a}>{n.text}</strong><span bind:offsetWidth={b}>{line ?? ''}</span></span>
<style>
  .hit { position: absolute; inset: 0; border: 0; background: none; cursor: pointer; border-radius: inherit; } .line { position: absolute; inset: 0; display: flex; align-items: center; box-sizing: border-box; pointer-events: none; transition: padding var(--move); } .line :global(button) { pointer-events: auto; }
  .say { position: relative; flex: 1; min-width: 0; align-self: stretch; margin-left: 10px; overflow-x: clip; overflow-y: visible; } .both { position: absolute; inset: 0; } .both > * { position: absolute; left: 0; top: 50%; width: max-content; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; transition: transform var(--move), opacity var(--action-feedback), filter var(--action-feedback); }
  strong { font: var(--title); color: #fff; } .both > .wrap { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; } .more { font: 550 13px/16px var(--font-sans); color: rgb(255 255 255 / .74); } .alone { color: #fff; } .off { opacity: 0; filter: blur(5px); }
  .end { flex: none; display: flex; align-items: center; gap: 4px; margin-left: 8px; } b { font: var(--title); padding-inline: 2px 6px; } .steps { display: flex; gap: 4px; padding-right: 6px; } .steps i { width: 14px; height: 4px; border-radius: 9px; background: rgb(255 255 255 / .3); } .steps .on { background: #fff; }
  .art { position: absolute; inset: 0 0 0 34%; width: 66%; height: 100%; object-fit: cover; pointer-events: none; mask-image: linear-gradient(to right, transparent, rgb(0 0 0 / .1) 22%, rgb(0 0 0 / .5) 60%, rgb(0 0 0 / .9) 92%); } .art ~ .line { text-shadow: 0 1px 6px rgb(0 0 0 / .55); }
  .rule { position: absolute; visibility: hidden; pointer-events: none; white-space: nowrap; display: grid; justify-items: start; width: max-content; } .rule span { font: 550 13px/16px var(--font-sans); }
</style>
