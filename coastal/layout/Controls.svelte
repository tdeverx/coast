<!--
  What someone can do with what has the whole screen, for the pill of a `Chat`. Small it says how far it is, or during an intro and the like how far that is, with the way past it. Grown it is all of it in one low
  row: play, the line with its name and times over it, and the buttons. What those open comes out over the pill. The jump back comes out
  before the line and the jump on after it while someone is at it, and the line for the volume out of its button, over what stands beside it.
-->
<script lang="ts">
  import { tick } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { MediaQuery } from 'svelte/reactivity';
  import Button from '../elements/Button.svelte';
  import { hops, left as leftOf, partAt, place, type Skippable } from '../elements/playing';
  import { clock } from '../elements/note';
  import Scrubber from '../elements/Scrubber.svelte';
  import Slider from '../elements/Slider.svelte';
  import Surface from '../elements/Surface.svelte';
  import Text from '../elements/Text.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { pointed } from '../materials/pointed';
  import { Drop, type Held } from './hands.svelte';
  import Swap from '../materials/Swap.svelte';
  import { waits } from '../tokens/hands';
  import { screen } from '../tokens/screen';

  let { player, all = false, past, at = 'right', social = false, leaves = false }: {
    /** What is playing, and what can be done with it. */
    player: Held;
    /** All of it, or only how far it is. */
    all?: boolean;
    /** What can be skipped now, from `skippable`. Small, it has the place of the time: its name, a line of its own, what is left of it and the way past it. */
    past?: Skippable;
    /** The side the pill stands at. Play is at the other end. */
    at?: 'right' | 'left' | 'middle';
    /** The chat and the reactions stand at its end, so it leaves room for those. */
    social?: boolean;
    /** The button to stop or leave stands at its end too, grown, and needs its room. */
    leaves?: boolean;
  } = $props();
  const { share, focus, follow } = useMotion();
  const playing = $derived(player.playing), hands = $derived(player.hands), host = $derived(player.host), pages = $derived(player.pages ?? []), song = $derived(playing.kind === 'song'), book = $derived(playing.kind === 'book'), plays = $derived(!host && !book);
  const line = $derived(host ? `${host} has the controls` : playing.line ?? partAt(playing, playing.at));
  const rest = $derived(leftOf(playing));
  const flips = $derived(hands.full !== undefined && !(screen.phone && social && pages.length > 1));
  // The jumps are there while a pointer that means it is at the line or at them, with a moment to get from one to the other. A finger and the keyboard cannot point, so for those they stay. The steps between songs always do.
  const finger = new MediaQuery('hover: none');
  let beside = $state(false), near = $state(false);
  const wanted = $derived(beside || hands.pointing !== undefined || hands.moving !== undefined), leaps = $derived(!book || !!(player.onback || player.onskip)), jumps = $derived(!host && leaps && (song || finger.current || near));
  // From one to the next the keyboard is nowhere for a moment, and they have to outlast that, or it would go to something that is just leaving.
  $effect(() => { if (hands.keys) return void (near = true); const to = wanted, timer = setTimeout(() => { near = to; }, to ? waits.opens : waits.leaves); return () => clearTimeout(timer); });
  // The button for the sound is pressed: glass with its line has grown out of the middle of it, over it and the buttons beside it. It goes back in when the pointer leaves, and by a press anywhere else or Escape.
  const sound = new Drop<true>(), loud = $derived(sound.out);
  let left = $state(false);
  const hush = () => sound.set(undefined);
  $effect(() => { if (!loud || !left || hands.holds) return; const timer = setTimeout(hush, waits.leaves); return () => clearTimeout(timer); });
  const around: Attachment<HTMLElement> = (node) => {
    const stop = new AbortController(), { signal } = stop;
    window.addEventListener('pointerdown', ({ target }) => { if (!node.contains(target as Node)) hush(); }, { signal, capture: true });
    node.addEventListener('focusout', ({ relatedTarget }) => { if (relatedTarget && !node.contains(relatedTarget as Node)) hush(); }, { signal });
    // Dragged and held still, it would go to rest with the hand still on it.
    const lets = () => { hands.holds = false; };
    node.addEventListener('pointerdown', () => { hands.holds = true; window.addEventListener('pointerup', lets, { signal, once: true }); window.addEventListener('pointercancel', lets, { signal, once: true }); }, { signal });
    node.addEventListener('keydown', (event) => { if (event.key !== 'Escape' || !loud) return; event.preventDefault(); event.stopPropagation(); node.querySelector<HTMLElement>('.mute button')?.focus(); hush(); }, { signal });
    // A press on the glass beside its line takes hold of the line, at that place along it.
    node.addEventListener('pointerdown', (event) => {
      const glass = node.querySelector('.loud'), line = node.querySelector<HTMLElement>('.loud [data-lg-slider]'), on = event.target as Element;
      if (!event.isTrusted || !glass?.contains(on) || !line || line.contains(on) || on.closest('button')) return;
      const box = line.getBoundingClientRect();
      line.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: event.pointerId, pointerType: event.pointerType, isPrimary: event.isPrimary, button: event.button, buttons: event.buttons, clientX: Math.min(box.right, Math.max(box.left, event.clientX)), clientY: box.top + box.height / 2 }));
    }, { signal });
    const off = pointed(node, (over) => { left = !over; });
    return () => { stop.abort(); off(); lets(); };
  };
  const go = (by: number) => player.onseek(Math.min(playing.length, Math.max(0, playing.at + by)));
  /** A page that closes gives the keyboard back to its button. */
  function turn(id: string, { currentTarget }: MouseEvent) { const button = currentTarget as HTMLElement; hands.page = hands.page === id ? undefined : id; void tick().then(() => button.isConnected && button.matches(':focus-visible') && button.focus()); }
  const track: Attachment<HTMLElement> = (node) => { const to = hands; to.line = node; return () => { if (to.line === node) to.line = undefined; }; };
</script>

{#snippet step(back: boolean)}
  {#if song}<Button bare material="none" icon={back ? 'skipBack' : 'skip'} label={back ? 'Previous song' : 'Next song'} disabled={!!host || !(back ? player.onback : player.onskip)} onclick={back ? player.onback : player.onskip} />
  {:else if book}<Button bare material="none" icon={back ? 'left' : 'right'} label={back ? 'Previous chapter' : 'Next chapter'} disabled={!!host || !(back ? player.onback : player.onskip)} onclick={back ? player.onback : player.onskip} />
  {:else}<Button bare material="none" icon={back ? 'rewind' : 'forward'} label={back ? `Back ${hops.back} seconds` : `Forward ${hops.on} seconds`} disabled={!!host} onclick={() => go(back ? -hops.back : hops.on)} />{/if}
{/snippet}
{#snippet jump(back: boolean)}<div class="jump" inert={!jumps} {@attach share('--near', () => jumps, 'push')}><div class="in" {@attach focus(() => jumps, 'push')}>{@render step(back)}</div></div>{/snippet}
{#snippet where()}<div class="line">
  <div class="lead">
    <div class="names"><Swap fit="high" id={playing.id} what={playing}>{#snippet children(what)}<div class="name"><Text as="h2" lines={1}>{what.title}</Text>{#if line}<Text role="small" quiet lines={1}>{line}</Text>{/if}</div>{/snippet}</Swap></div>
    <Text counts>{place(playing.kind, playing.at)}</Text><Text quiet counts>{rest}</Text>
  </div>
  <!-- Someone else has the controls: where it is and what is left stay, the line to go along it does not. -->
  {#if !host}<div {@attach track}><Scrubber tall kind={playing.kind} label={playing.title} at={playing.at} length={playing.length} chapters={playing.chapters} segments={playing.segments} disabled={!!host} onseek={player.onseek} bind:moving={hands.moving} bind:pointing={hands.pointing} /></div>{/if}
</div>{/snippet}

<!-- Play, the chat and the reactions stand over the room this leaves for them, small and grown. -->
{#if all}<div class="all" data-at={at}>
  {#if screen.narrow}{@render where()}{/if}
  <div class="row" data-at={at}>
    <div class="first">
      {#if plays}<span class="hole"></span>{/if}
      <div class="mid" inert={loud} {@attach (node) => pointed(node, (over) => { beside = over; })}>
        {@render jump(true)}
        {#if !screen.narrow}{@render where()}{/if}
        {@render jump(false)}
      </div>
    </div>
    <div class="some">
      {#each pages as { id, icon, label, menu }, i (id)}<span class="by" inert={loud} {@attach focus(() => !loud || i < pages.length - 1, 'push')}>{#if menu}<Button bare material="none" {icon} {label} {menu} />{:else}<Button bare material="none" {icon} {label} pressed={hands.page === id} onclick={(event) => turn(id, event)} />{/if}</span>{/each}
      {#if player.volume !== undefined}<div class="volume" {@attach around} {@attach share('--loud', () => loud, 'push')}>
        <div class="mute"><Button bare material="none" icon={player.muted || !player.volume ? 'muted' : 'volume'} label="Volume" open={loud} onclick={() => { left = false; sound.set(true); }} /></div>
        {#if sound.what}<div class="loud" inert={!loud} {@attach focus(() => loud, 'push', { gone: sound.joined })}><Surface material="glass" shape="round"><div class="level"><Button bare material="none" icon={player.muted || !player.volume ? 'muted' : 'volume'} label={player.muted ? 'Sound on' : 'Mute'} onclick={() => player.onmute?.()} /><Slider label="Volume" bind:value={() => (player.muted ? 0 : player.volume!), (to) => player.onvolume?.(to)} says={(to) => `${Math.round(to)} percent`} /></div></Surface></div>{/if}
      </div>{/if}
      {#if flips}<span class="by" inert={loud} {@attach focus(() => !loud, 'push')}><Button bare material="none" icon="fullscreen" label={hands.full ? 'Leave full screen' : 'Full screen'} pressed={hands.full} onclick={hands.flip} /></span>{/if}
    </div>
    {#if social || leaves}<span class="hole" data-more={Number(social) * 2 + Number(leaves)}></span>{/if}
  </div>
</div>
{:else if past}<div class="row rest past" data-at={at}>
  <span class="hole"></span>
  <div class="run"><Text lines={1}>{past.name}</Text><span class="way" aria-hidden="true" data-lg-ignore {@attach follow('--done', () => Math.min(1, Math.max(0, (playing.at - past.start) / (past.end - past.start))), 'push', '')}><i></i></span><Text quiet counts>{clock(Math.max(0, past.end - playing.at))}</Text></div>
  <Button bare icon="skip" label={past.label} tinted onclick={() => player.onseek(past.end)} />
  {#if social}<span class="hole" data-more="2"></span>{/if}
</div>
{:else}<div class="row rest" data-at={at}>{#if plays}<span class="hole"></span>{/if}<span class="time"><Text counts>{place(playing.kind, playing.at)}</Text><Text quiet counts>{rest}</Text></span>{#if social}<span class="hole" data-more="2"></span>{/if}</div>{/if}

<style>
  .row, .some, .volume { display: flex; align-items: center; }
  .row { --outer-height: var(--size-control); justify-content: space-between; }
  .row[data-at='left'] { flex-direction: row-reverse; }
  /* One control high at rest, as every other pill, with less round what is nested in it. */
  .rest { --outer-height: calc(var(--size-control) - 2 * var(--space-tight)); gap: var(--space-nest); height: calc(var(--size-control) - 2 * var(--space-nest)); margin-inline: calc(-1 * var(--space-tight)); }
  .time { --share: 100%; display: flex; gap: var(--space-nest); padding-inline: var(--space-nest); }
  /* As wide as a panel, or as a phone has room for, so its line says something. */
  .past { width: calc(min(var(--size-panel), 100vw - 2 * var(--space-edge)) - 2 * var(--space-nest) + 2 * var(--space-tight)); }
  .run { --share: 100%; flex: 1; min-width: 0; display: flex; align-items: center; gap: var(--space-nest); padding-inline: var(--space-nest); }
  .way { --done: 0; flex: 1; min-width: 0; height: var(--space-tight); border-radius: var(--radius-round); overflow: clip; background: var(--fill-quiet); }
  .way i { display: block; height: 100%; width: calc(100% * var(--done)); border-radius: inherit; background: var(--ink); }
  .hole { flex: none; width: var(--outer-height); }
  /* Room for as many buttons as stand at its end, with the space between them. */
  .hole[data-more='2'] { width: calc(2 * var(--outer-height) + var(--space-tight)); }
  .hole[data-more='3'] { width: calc(var(--outer-height) + 2 * (var(--outer-height) + var(--space-tight))); }
  /* As wide as it gets, which is what the glass goes to. What is in it goes along with the glass on its way there: play and all that follows it with the one end, the buttons with the other. */
  .all { --full: calc(min(var(--width-wide), 100vw - 2 * var(--space-edge)) - 2 * var(--space-nest)); display: grid; justify-items: end; width: var(--full); }
  .all[data-at='left'] { justify-items: start; }
  .all[data-at='middle'] { justify-items: center; }
  .all > :global(*) { width: var(--wide, var(--full)); }
  .all > .row { justify-content: end; }
  .first { flex: 1 1 0; display: flex; align-items: center; align-self: stretch; min-width: 0; }
  [data-at='left'] > .first { flex-direction: row-reverse; }
  /* The line with a jump at each of its ends, back before it and on after it, whichever side play stands on. */
  .mid { flex: 1 1 0; display: flex; align-items: center; align-self: stretch; min-width: 0; }
  /* Nothing at rest, so the line has their room. As high as the pill, so a pointer gets there from the line whichever way it goes. */
  .jump { --near: 0; flex: none; display: grid; grid-template-columns: minmax(0, 1fr); place-items: center; align-self: stretch; width: calc(max(0, var(--near)) * var(--size-control)); margin-block: calc(-1 * var(--space-nest)); pointer-events: auto; }
  .jump > .in { opacity: 0; visibility: hidden; }
  /* The line keeps its own room beside a jump too, so what is seen of the row stands equally far apart all along it: a sign has as much round it in its button. */
  /* It is there to be read, so all of the ink stays although the glass can be pressed. */
  /* Only the line is cut off at its sides while the pill grows. A jump beside it comes out of a blur, which reaches past its own room. */
  .line { --share: 100%; position: relative; flex: 1; min-width: 0; padding-inline: var(--space-gap); overflow-x: clip; }
  /* As high as the pill, so the line is easy to hit. */
  .first .line { align-self: stretch; align-content: center; margin-block: calc(-1 * var(--space-nest)); }
  .all > .line { margin-block-start: calc(-1 * var(--space-nest)); padding-block-start: var(--space-nest); }
  /* What is left of it goes out of sight where its name would have too little room. */
  .lead { display: flex; flex-wrap: wrap; align-items: end; column-gap: var(--space-nest); max-height: 1lh; overflow: hidden; }
  .name { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: var(--space-nest); max-height: 1lh; overflow: hidden; }
  .names { flex: 1 1 var(--width-least); min-width: 0; }
  /* Its name comes first. What is said about it takes what is left, and is left out where that is too little to read. */
  .name > :global(:last-child:not(:first-child)) { flex: 1 1 var(--width-least); }
  /* The glass grows out of the middle of the button and lies over what stands beside it, which stays where it is. `--past` is how far it comes out at each side. */
  .volume { --loud: 0; --past: calc(var(--width-least) / 2 + var(--space-gap)); --out: max(0, var(--loud)); position: relative; }
  .loud { position: absolute; inset: 0 calc(-1 * var(--out) * var(--past)); pointer-events: auto; opacity: 0; visibility: hidden; }
  /* The button for the sound is a circle in the round end of the glass, as close to its edge all round. The line takes the rest. */
  .level { display: flex; align-items: center; flex: 1; min-width: 0; margin-inline-start: calc(-1 * var(--space-gap)); }
  /* While it is out nothing else in the row takes a press, so one that misses its line never lands on what lies under the glass. */
  /* What lies right under the glass goes out of sight meanwhile, or it would show through the line. */
  .by { display: flex; opacity: 0; visibility: hidden; }
  /* At the end of the pill nothing stands for it to lie over, so it makes that room itself. */
  .volume:last-child { margin-inline-end: calc(var(--out) * var(--past)); }
</style>
