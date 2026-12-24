<!-- The pill as one living shape. It stays a capsule and only changes its width, for as long as what it says fits in one.
     Too much to say, or you rest on it, and it grows downwards. A second thing splits off as its own drop.
     Two skins, one behaviour: solid black, or Coast's glass with the artwork seeping in. The shape itself is system/Living.svelte. -->
<script lang="ts">
  import { tick, untrack } from 'svelte'; import { flip } from 'svelte/animate'; import Face from '../../system/Face.svelte'; import Faces from '../../system/Faces.svelte'; import Count from '../../system/Count.svelte'; import Living, { melting } from '../../system/Living.svelte'; import { makeMoves } from '../../system/feel';
  import { people, wide } from '../shared/data'; import { clock } from '../sidebar/system/hub.svelte'; import NoteCell from './NoteCell.svelte'; import Line from './Line.svelte'; import Big from './Big.svelte'; import Lead from './Lead.svelte'; import Swipe from './Swipe.svelte'; import type { Note } from './note.svelte'; import { useTalk } from './talk.svelte';
  let { phone, glass }: { phone: boolean; glass: boolean } = $props(); const talk = useTalk();
  const moves = makeMoves({ response: .46, bounce: .24, travel: 14, step: 24, page: 'push' }), melt = melting(moves);
  let view = $state(innerWidth), list = $state(false), over = $state(false), held = $state(false), keys = $state(false), box: HTMLElement;
  const n = $derived(talk.front), others = $derived(talk.up.filter(x => x !== n)), next = $derived(others[0]), talking = $derived(!!n), many = $derived(list && talk.up.length > 1), beside = $derived(talking && talk.right && !phone);
  const hidden = $derived(!talking && (talk.right || talk.watching) || phone && talk.finding), cap = $derived((phone ? view - 32 : Math.max(300, Math.min(440, view - (beside ? 800 : 400)))) - (next && !many ? 56 : 0));
  const big = $derived(!!n && (n.id === 'party' && !!n.act || !!n.badge)), count = $derived(talk.notes.find(x => x.open && x.seconds));
  // What is in it says how big it would like to be.
  let rest = $state({ w: 48, h: 48 }), said = $state<{ of?: Note; w: number; h: number }>({ w: 48, h: 48 }), all = $state({ w: 0, h: 0 });
  const size = $derived(many ? all.h ? { w: all.w, h: all.h } : undefined : n ? said.of === n ? said : undefined : rest.w ? rest : undefined);
  const split = $derived(!!next && !many && !hidden);
  $effect(() => { if (talk.up.length < 2) list = false; if (!n) { over = false; keys = false; } }); let was: Note | undefined; $effect(() => { if (n !== was) { was = n; held = false; } });
  $effect(() => { const on = over || keys || held; const now = n; untrack(() => talk.pin = on ? now : undefined); });
  // Answering takes the button away, so the keyboard goes to what is left of it.
  function left(e: FocusEvent) { if (!keys || e.relatedTarget) { keys = false; return; } setTimeout(() => { if (box?.contains(document.activeElement)) return; const on = document.activeElement === document.body && n ? [...box.querySelectorAll<HTMLElement>('.now .hit')].pop() : undefined; if (on) on.focus(); else keys = false; }, 200); }
  async function spread(e: MouseEvent) { list = true; talk.linger(); if (!e.detail) { await tick(); box.querySelector<HTMLElement>('.all button')?.focus(); } }
  // Rest a finger on it to see the rest, as a pointer does by being there.
  let hold: ReturnType<typeof setTimeout>, x = 0, y = 0, swallow = false;
  function press(e: PointerEvent) { swallow = false; if (e.pointerType === 'mouse' || !n || many) return; x = e.clientX; y = e.clientY; clearTimeout(hold); hold = setTimeout(() => { held = swallow = true; talk.linger(); }, 320); }
</script>
<svelte:window bind:innerWidth={view} onpointermove={e => { if (Math.hypot(e.clientX - x, e.clientY - y) > 8) clearTimeout(hold); }} onpointerup={() => clearTimeout(hold)} onpointercancel={() => clearTimeout(hold)} />
<!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
<div class="isle" class:hidden class:talking inert={hidden} bind:this={box} style={moves.css} style:right={beside ? '424px' : undefined}
  onpointerenter={e => { if (talking && e.pointerType === 'mouse') talk.paused = over = true; }} onpointermove={e => { if (talking && !over && e.pointerType === 'mouse') talk.paused = over = true; }} onpointerleave={() => { talk.paused = over = list = false; }} onpointerdown={press} oncontextmenu={e => { if (held) e.preventDefault(); }}
  onclickcapture={e => { if (swallow) { swallow = false; e.stopPropagation(); e.preventDefault(); } }} onfocusin={e => { if ((e.target as HTMLElement).matches(':focus-visible')) keys = true; }} onfocusout={left}>
  <Living {size} {glass} {split} lifted={talking} radius={many ? 24 : undefined} onmove={w => { if (!talking) talk.pill = w; }} drop={next && !many ? second : undefined}><div class="now">
    {#if many}<div class="all" bind:offsetWidth={all.w} bind:offsetHeight={all.h} style:width={`${Math.min(392, cap)}px`} in:melt out:melt={{ out: true }}>{#each talk.up.slice(0, 6) as x (x.id)}<div animate:flip={moves.flip} in:moves.arrive={{ y: -14 }}><NoteCell note={x} live /></div>{/each}</div>
    {:else if n}{#key n}<div class="fill" in:melt out:melt={{ out: true }}><Swipe asks={!!n.answer} ongo={right => n.answer ? n.reply(right) : talk.lower(n)}>
        {#if big}<div class="fill" out:melt={{ out: true }}><Big note={n} {glass} {cap} onsize={(w, h) => said = { of: n, w, h }} /></div>{:else}<div class="fill" in:melt><Line note={n} {glass} {cap} open={over || keys || held} onsize={(w, h) => said = { of: n, w, h }} /></div>{/if}</Swipe></div>{/key}
    {:else}<div class="rest" bind:offsetWidth={rest.w} bind:offsetHeight={rest.h} in:melt out:melt={{ out: true }}>
      <button class="hit" type="button" aria-label={talk.unread ? `Open your hub, ${talk.unread} new` : 'Open your hub'} onclick={() => talk.open()}></button>
      {#if count && !talk.joined}<button class="part" type="button" aria-label={`${count.text}, ${clock(count.seconds!)} left`} onclick={() => talk.raise(count)} in:moves.pop><Face person={people[count.who![0]]} size={36} dot={false} /><b class="nums">{clock(count.seconds!)}</b></button>{/if}
      {#if talk.joined}<span class="part" in:moves.pop><img class="film" src={wide('night-ferry')} alt="" />{#if !phone}<Faces list={[people.joss, people.devi]} size={28} />{/if}</span>{/if}
      {#if talk.music}<span class="part" in:moves.pop><img src={wide(talk.music.id)} alt="" /><span class="beat" class:playing={talk.music.playing} aria-hidden="true">{#each [0, 1, 2, 3] as i}<i style:--i={i}></i>{/each}</span></span>{/if}
      {#if talk.unread}{#key talk.unread}<span class="n" class:plain={!glass} in:moves.pop={{ from: 1.4 }}><Count value={talk.unread} /></span>{/key}{/if}<Face person={{ ...talk.me, status: talk.status }} size={36} /></div>{/if}
  </div></Living>
</div>
{#snippet second()}<button class="next" type="button" aria-label={`Show all ${talk.up.length}, next is ${next?.text}`} onclick={spread}>{#key next}{#if next}<span in:melt out:melt={{ out: true }}><Lead note={next} /></span>{/if}{/key}{#if others.length > 1}<em in:moves.pop><Count value={`+${others.length - 1}`} /></em>{/if}</button>{/snippet}
<style>
  .isle { position: fixed; z-index: 24; top: 20px; right: 20px; transition: right var(--move), opacity var(--action-feedback), transform var(--move); transform-origin: 100% 0; -webkit-touch-callout: none; user-select: none; } .hidden { opacity: 0; transform: scale(.7); pointer-events: none; }
  .now { position: absolute; inset: 0; border-radius: inherit; } .fill, .fill > :global(.swipe), .fill > :global(.swipe > .slide) { position: absolute; inset: 0; } .fill { transform-origin: 100% 0; }
  .rest { position: absolute; right: 0; top: 0; display: flex; align-items: center; gap: 12px; height: 48px; width: max-content; padding-inline: 6px; box-sizing: border-box; transform-origin: 100% 50%; } .hit { position: absolute; inset: 0; border: 0; background: none; cursor: pointer; border-radius: 99px; } .rest > :global(:not(.hit, .part)) { position: relative; pointer-events: none; }
  .part { position: relative; display: flex; align-items: center; gap: 8px; border: 0; padding: 0; background: none; color: #fff; } span.part { pointer-events: none; } button.part { cursor: pointer; } b { font: var(--title); padding-right: 2px; } img { width: 36px; height: 36px; border-radius: 50%; object-fit: cover; display: block; } .film { width: 52px; border-radius: 99px; }
  .n { padding-left: 8px; } .part + .n { padding-left: 0; } .n :global(.count) { background: var(--accent); color: #0a1024; } .plain { margin-right: -4px; } .plain :global(.count) { background: none; color: #fff; font: var(--title); padding-inline: 4px; min-width: 16px; }
  .beat { display: flex; align-items: center; gap: 3px; height: 20px; padding-right: 2px; } .beat i { width: 3px; height: 100%; border-radius: 9px; background: #fff; scale: 1 .24; } .playing i { animation: beat .9s calc(var(--i) * -.37s) ease-in-out infinite alternate; } @keyframes beat { 0% { scale: 1 .22; } 40% { scale: 1 .85; } 70% { scale: 1 .4; } 100% { scale: 1 1; } }
  .next { position: absolute; inset: 0; padding: 0; border: 0; border-radius: 50%; background: none; color: #fff; cursor: pointer; } .next > span { position: absolute; inset: 6px; overflow: clip; border-radius: 50%; } em { position: absolute; left: -6px; top: -5px; z-index: 1; } em :global(.count) { background: var(--accent); color: #0a1024; box-shadow: 0 0 0 2px #0b0e15; }
  .all { position: absolute; right: 0; top: 0; display: grid; gap: 6px; padding: 6px; box-sizing: border-box; transform-origin: 100% 0; } .all :global(.live::before) { content: none; } .all :global(.live) { box-shadow: none; }
  @media (max-width: 767px) { .isle { right: 16px; top: 16px; } } @media (prefers-reduced-motion: reduce) { .playing i { animation: none; } }
</style>
