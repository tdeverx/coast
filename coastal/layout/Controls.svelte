<!--
  The one bar for whatever goes along something, for the pill of a `Chat`: a film, a song or a book that has the whole screen, and a movie, a show, a collection or a world while someone is on its page. On a page it is always
  all there. Over a film small it says how far it is, or during an intro and the like how far that is, with the way past it. Grown it is all of it in one low
  row: play, the line with its name and times over it, and the buttons. What those open comes out over the pill. The jump back comes out
  before the line and the jump on after it while someone is at it, and the line for the volume out of its button, over what stands beside it.
-->
<script lang="ts">
  import { tick, untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { MediaQuery } from 'svelte/reactivity';
  import Button from '../elements/Button.svelte';
  import { hops, left as leftOf, partAt, place, type Place, type Skippable } from '../elements/playing';
  import { clock } from '../elements/note';
  import Segmented from '../elements/Segmented.svelte';
  import Scrubber from '../elements/Scrubber.svelte';
  import Slider from '../elements/Slider.svelte';
  import Surface from '../elements/Surface.svelte';
  import Text from '../elements/Text.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { pointed } from '../materials/pointed';
  import { resized } from '../materials/resized';
  import Along from './Along.svelte';
  import { Drop, pass, type Held } from './hands.svelte';
  import Jump from './Jump.svelte';
  import { moves, waits } from '../tokens/hands';
  import { screen } from '../tokens/screen';

  let { player, all = false, past, at = 'right', social = false, leaves = false }: {
    /** What is playing, or what the page goes along, and what can be done with it. */
    player: Held;
    /** All of it, or only how far it is. */
    all?: boolean;
    /** What can be skipped now, from `skippable`. Small, it has the place of the time: its name, a line of its own, what is left of it and the way past it. Grown, the way past it comes out after the jump on, and its name stands beside the title. */
    past?: Skippable;
    /** The side the pill stands at, which it grows from. What is in it stands in the same order everywhere: play first, the buttons last. */
    at?: 'right' | 'left' | 'middle';
    /** The chat and the reactions stand at its end, so it leaves room for those. */
    social?: boolean;
    /** The button to stop or leave stands at its end too, grown, and needs its room. */
    leaves?: boolean;
  } = $props();
  const { share, focus, follow } = useMotion();
  const playing = $derived(player.playing), hands = $derived(player.hands), host = $derived(player.host), pages = $derived(player.pages ?? []), song = $derived(playing.kind === 'song'), book = $derived(playing.kind === 'book'), going = $derived(playing.kind === 'page' ? playing : undefined), plays = $derived(going ? !!player.play : !host && !book);
  /** What stands over the line. On a page that goes along with a hand, and with what is on the screen. */
  const now = $derived<Place>(playing.kind === 'page' ? playing.what(hands.moving ?? playing.look ?? playing.at)
    : { id: playing.id, name: playing.title, line: host ? `${host} has the controls` : past?.name ?? playing.line ?? partAt(playing, playing.at), at: place(playing.kind, playing.at), rest: leftOf(playing) });
  let drags = false;
  $effect(() => { const to = hands.moving; if (to === undefined && !drags) return; drags = to !== undefined; untrack(() => going && player.onlook?.(to)); });
  // The way past an intro and the like, for as long as that is on.
  const over = new Drop<Skippable>();
  $effect.pre(() => { const now = all ? past : undefined; untrack(() => over.set(now)); });
  // The jumps are there while a pointer that means it is at the line or at them, with a moment to get from one to the other. A finger and the keyboard cannot point, so for those they stay. The steps between songs always do.
  const finger = new MediaQuery('hover: none');
  let beside = $state(false), near = $state(false);
  // A page with choices of its own: they come out of its button while it is open, and the line makes room for them. On a narrow screen the jumps and the whole display do too.
  const chooser = $derived(pages.find(({ choices }) => choices?.length)), choosing = new Drop<true>(), picks = $derived(choosing.out), makes = $derived(picks && screen.narrow);
  $effect.pre(() => { const on = !!chooser && hands.page === chooser.id; untrack(() => choosing.set(on || undefined)); });
  let pickers = $state(0);
  const wanted = $derived(beside || hands.pointing !== undefined || hands.moving !== undefined), leaps = $derived(!(book || going) || !!(player.onback || player.onskip)), jumps = $derived(!makes && !host && leaps && (song || finger.current || screen.narrow || near));
  // On a phone there is only so much room: while the way past is there, the whole display goes, and with the chat in the pill the jump on too, which goes the same way.
  const crowds = $derived(screen.phone && over.out), backs = $derived(jumps && !(crowds && social && pages.length > 1)), ons = $derived(jumps && !(crowds && social));
  // Between those it goes to the next chapter, and comes and goes with the jumps as one of them.
  const ahead = $derived(playing.kind === 'film' ? playing.chapters?.find(({ at }) => at > playing.at) : undefined), skips = $derived(jumps && !!ahead && !over.out && !(screen.phone && social));
  const flips = $derived(!makes && hands.full !== undefined && !(screen.phone && social && pages.length > 1) && !(crowds && (social || pages.length > 1)));
  // What is seen stands equally far apart: a button of glass is all of its circle, one without is only its sign. On a narrow screen the row has all of the width, so what is left of that goes evenly between them.
  let sizes = $state.raw({ width: 0, control: 0, icon: 0, gap: 0, nest: 0 });
  const between = $derived.by(() => {
    if (!screen.narrow || !sizes.width) return sizes.gap;
    const round = Number(plays) + 2 * Number(social) + Number(leaves) + Number(over.out), broad = makes ? pickers : 0, signs = Number(backs) + Number(ons) + Number(skips) + pages.length - Number(makes) + Number(player.volume !== undefined) + Number(flips);
    // Where a sign stands at an end and no glass it stays clear of the round corner: all of what is between two before the first one, half of it after the last.
    const bare = Number(!plays) + Number(!(social || leaves)) / 2;
    return (sizes.width - round * sizes.control - broad - signs * sizes.icon) / Math.max(1, round + signs + Number(makes) - 1 + bare);
  });
  $effect(() => { if (between) hands.between = between; });
  // How far the volume comes out at the side of the end buttons, where it stops short of the first of them, and at the side of the line, which makes the room that lacks there.
  const spread = $derived.by(() => {
    const { control, icon, gap, nest } = sizes, clear = (signs: number) => signs * (icon + between) + (icon - control) / 2 + between - nest;
    const half = control + gap, ends = Math.max(0, Math.min(half, clear(Number(flips)))), line = 2 * half - ends;
    return { ends, line, room: Math.max(0, line - clear(pages.length)) };
  });
  /** What chooses comes out of its button the same way, to both sides of it. */
  const splits = $derived.by(() => {
    const { control, icon, nest } = sizes, clear = (signs: number) => signs * (icon + between) + (icon - control) / 2 + between - nest;
    const half = Math.max(0, (pickers - control) / 2), ends = Math.max(0, Math.min(half, clear(Number(player.volume !== undefined) + Number(flips)))), line = 2 * half - ends;
    return { ends, line, room: screen.narrow ? 0 : Math.max(0, line - clear(0)) };
  });
  const room: Attachment<HTMLElement> = (node) => resized(() => {
    const style = getComputedStyle(node), size = (name: string) => parseFloat(style.getPropertyValue(name));
    sizes = { width: node.offsetWidth, control: size('--size-control'), icon: size('--size-icon'), gap: size('--space-gap'), nest: size('--space-nest') };
  }, node);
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
  /** From one to the next, back and on. A film goes by seconds instead. */
  const steps = $derived(song ? [`Previous ${playing.one ?? 'song'}`, `Next ${playing.one ?? 'song'}`] : book ? ['Previous chapter', 'Next chapter'] : going ? [`Previous ${going.one ?? 'one'}`, `Next ${going.one ?? 'one'}`] : undefined);
  const go = (by: number) => player.onseek(Math.min(playing.length, Math.max(0, playing.at + by)));
  /** A page that closes gives the keyboard back to its button. */
  function turn(id: string, { currentTarget }: MouseEvent) { const button = currentTarget as HTMLElement, box = button.getBoundingClientRect(); hands.spot = box.left + box.width / 2 - (button.closest('.all')?.getBoundingClientRect().left ?? 0) + sizes.nest; hands.page = hands.page === id ? undefined : id; void tick().then(() => button.isConnected && button.matches(':focus-visible') && button.focus()); }
  /** The panel stands over the middle of it. */
  const spots: Attachment<HTMLElement> = (node) => resized(() => {
    pickers = node.offsetWidth;
    const all = node.closest('.all'), many = node.closest('.many');
    if (!all || !many) return;
    const box = many.getBoundingClientRect();
    hands.spot = untrack(() => box.left + box.width / 2 - all.getBoundingClientRect().left + sizes.nest + (screen.narrow ? 0 : (splits.ends - splits.line) / 2));
  }, node);
  /** The one that is on, pressed again, sends the panel away. */
  const again = ({ clientX }: PointerEvent) => {
    const id = hands.page, was = chooser?.choice;
    window.addEventListener('pointerup', (event) => { if (Math.abs(event.clientX - clientX) <= moves.drags) setTimeout(() => { if (hands.page === id && chooser?.choice === was) hands.page = undefined; }); }, { once: true });
  };
  const track: Attachment<HTMLElement> = (node) => { const to = hands; to.line = node; return () => { if (to.line === node) to.line = undefined; }; };
</script>

{#snippet step(back: boolean)}
  {#if steps}<Button bare material="none" icon={back ? 'skipBack' : 'skip'} label={steps[back ? 0 : 1]} disabled={!!host || !(back ? player.onback : player.onskip)} onclick={back ? player.onback : player.onskip} />
  {:else}<Button bare material="none" icon={back ? 'rewind' : 'forward'} label={back ? `Back ${hops.back} seconds` : `Forward ${hops.on} seconds`} disabled={!!host} onclick={() => go(back ? -hops.back : hops.on)} />{/if}
{/snippet}
{#snippet jump(back: boolean)}<Jump shown={back ? backs : ons}>{@render step(back)}</Jump>{/snippet}
{#snippet where()}<Along id={now.id} name={now.name} line={now.line} at={now.at} rest={now.rest} over={screen.narrow}>
  <!-- Someone else has the controls: where it is and what is left stay, the line to go along it does not. -->
  {#if !host}<div {@attach track}><Scrubber tall kind={playing.kind === 'page' ? undefined : playing.kind} label={playing.title} at={playing.at} look={going && (going.look ?? going.at)} step={going && (going.step ?? 1)} says={going && ((to) => going.what(to).name)} length={playing.length} chapters={playing.chapters} segments={playing.segments} disabled={!!host} onseek={player.onseek} bind:moving={hands.moving} bind:pointing={hands.pointing} /></div>{/if}
</Along>{/snippet}

<!-- Play, the chat and the reactions stand over the room this leaves for them, small and grown. -->
{#if all}<div class="all" data-at={at} {@attach room} {@attach follow('--between', () => between || undefined, 'push')}>
  {#if screen.narrow}{@render where()}{/if}
  <div class="row">
    <div class="first" class:bare={!plays}>
      {#if plays}<span class="hole"></span>{/if}
      <div class="mid" inert={loud} {@attach (node) => pointed(node, (over) => { beside = over; })}>
        {@render jump(true)}
        {#if !screen.narrow}{@render where()}{/if}
        {@render jump(false)}
        {#if playing.kind === 'film'}<Jump shown={skips}><Button bare material="none" icon="skip" label="Next chapter" onclick={() => ahead && player.onseek(ahead.at)} /></Jump>{/if}
        {#if over.what}<Jump round shown={over.out} off={loud} gone={over.joined}><Button bare icon="skip" label={over.what.label} tinted onclick={() => pass(player, over.what!)} /></Jump>{/if}
      </div>
    </div>
    <div class="some" {@attach follow('--room', () => (loud ? spread.room : picks ? splits.room : 0), 'push')}>
      {#each pages as { id, icon, label, menu, onclick, pressed, disabled, choices, choice, onchoose }, i (id)}{#if choices?.length}<div class="many" inert={loud} {@attach share('--picks', () => makes, 'push')} {@attach follow('--pickers', () => pickers || undefined, 'push', 'px')} {@attach follow('--aside', () => (screen.narrow ? 0 : splits.ends - splits.line), 'push')} {@attach focus(() => !loud || i < pages.length - 2, 'push')}>
        <div class="opens" inert={picks} {@attach focus(() => !picks, 'push')}><Button bare material="none" {icon} {label} {disabled} open={picks} onclick={(event) => turn(id, event)} /></div>
        {#if choosing.what}<div class="picks" inert={!picks} onpointerdowncapture={again} {@attach spots} {@attach focus(() => picks, 'push', { gone: choosing.joined })}><Segmented {label} bare out={picks} options={choices} bind:value={() => choice ?? '', (to) => onchoose?.(to)} /></div>{/if}
      </div>{:else}<span class="by" inert={loud} {@attach focus(() => !loud || i < pages.length - 2, 'push')}>{#if menu}<Button bare material="none" {icon} {label} {menu} {pressed} {disabled} />{:else if onclick}<Button bare material="none" {icon} {label} {pressed} {disabled} {onclick} />{:else}<Button bare material="none" {icon} {label} pressed={hands.page === id} onclick={(event) => turn(id, event)} />{/if}</span>{/if}{/each}
      {#if player.volume !== undefined}<div class="volume" inert={picks && !screen.narrow} {@attach follow('--left', () => spread.line, 'push')} {@attach follow('--right', () => spread.ends, 'push')} {@attach around} {@attach share('--loud', () => loud, 'push')}>
        <div class="mute" {@attach focus(() => !picks || screen.narrow, 'push')}><Button bare material="none" icon={player.muted || !player.volume ? 'muted' : 'volume'} label="Volume" open={loud} onclick={() => { left = false; sound.set(true); }} /></div>
        {#if sound.what}<div class="loud" inert={!loud} {@attach focus(() => loud, 'push', { gone: sound.joined })}><Surface material="glass" shape="round"><div class="level"><Button bare material="none" icon={player.muted || !player.volume ? 'muted' : 'volume'} label={player.muted ? 'Sound on' : 'Mute'} onclick={() => player.onmute?.()} /><Slider label="Volume" bind:value={() => (player.muted ? 0 : player.volume!), (to) => player.onvolume?.(to)} says={(to) => `${Math.round(to)} percent`} /></div></Surface></div>{/if}
      </div>{/if}
      {#if hands.full !== undefined}<Jump shown={flips} off={loud || (picks && !screen.narrow)}><Button bare material="none" icon="fullscreen" label={hands.full ? 'Leave full screen' : 'Full screen'} pressed={hands.full} onclick={hands.flip} /></Jump>{/if}
    </div>
    {#if social || leaves}<span class="hole ends" data-more={Number(social) * 2 + Number(leaves)}></span>{/if}
  </div>
</div>
{:else if past}<div class="row rest past">
  <span class="hole"></span>
  <div class="run"><Text lines={1}>{past.name}</Text><span class="way" aria-hidden="true" data-lg-ignore {@attach follow('--done', () => Math.min(1, Math.max(0, (playing.at - past.start) / (past.end - past.start))), 'push', '')}><i></i></span><Text quiet counts>{clock(Math.max(0, past.end - playing.at))}</Text></div>
  <Button bare icon="skip" label={past.label} tinted onclick={() => pass(player, past)} />
  {#if social}<span class="hole" data-more="2"></span>{/if}
</div>
{:else}<div class="row rest">{#if plays}<span class="hole"></span>{/if}<span class="time"><Text counts>{now.at}</Text><Text quiet counts>{now.rest}</Text></span>{#if social}<span class="hole" data-more="2"></span>{/if}</div>{/if}

<style>
  .row, .some, .volume { display: flex; align-items: center; }
  .row { --outer-height: var(--size-control); justify-content: space-between; }
  /* One control high at rest, as every other pill, with less round what is nested in it. */
  .rest { --outer-height: calc(var(--size-control) - 2 * var(--space-tight)); gap: var(--space-nest); height: var(--size-control-small); margin-inline: calc(-1 * var(--space-tight)); }
  .time { --share: 100%; display: flex; gap: var(--space-nest); padding-inline: var(--space-nest); }
  /* As wide as a panel, or as a phone has room for, so its line says something. */
  .past { width: calc(min(var(--size-panel), var(--width-page)) - 2 * var(--space-nest) + 2 * var(--space-tight)); }
  .run { --share: 100%; flex: 1; min-width: 0; display: flex; align-items: center; gap: var(--space-nest); padding-inline: var(--space-nest); }
  .way { --done: 0; flex: 1; min-width: 0; height: var(--space-tight); border-radius: var(--radius-round); overflow: clip; background: var(--fill-quiet); }
  .way i { display: block; height: 100%; width: calc(100% * var(--done)); border-radius: inherit; background: var(--ink); }
  .hole { flex: none; width: var(--outer-height); }
  /* Room for as many buttons as stand at its end, with the space between them. */
  .hole[data-more='2'] { width: calc(2 * var(--outer-height) + var(--space-tight)); }
  .ends[data-more='2'] { width: calc(2 * var(--size-control) + var(--between)); }
  .ends[data-more='3'] { width: calc(var(--size-control) + 2 * (var(--size-control) + var(--between))); }
  /* Each has half of the space between two on both sides of what is seen of it. A sign has room round it in its button already. */
  .first > .hole { margin-inline-end: calc(var(--between) / 2); }
  .ends { margin-inline-start: calc(var(--between) / 2); }
  .by, .volume { margin-inline: var(--sign); }
  .first.bare { padding-inline: calc(var(--between) / 2) 0; }
  /* As wide as it gets, which is what the glass goes to. What is in it goes along with the glass on its way there: play and all that follows it with the one end, the buttons with the other. */
  .all { --between: var(--space-gap); --sign: calc((var(--between) - (var(--size-control) - var(--size-icon))) / 2); --full: calc(var(--broad, min(var(--width-wide), var(--width-page))) - 2 * var(--space-nest)); display: grid; justify-items: end; width: var(--full); }
  .all[data-at='left'] { justify-items: start; }
  .all[data-at='middle'] { justify-items: center; }
  .all > :global(*) { width: var(--wide, var(--full)); }
  .all > .row { justify-content: end; min-height: var(--size-control); }
  .first { flex: 1 1 0; display: flex; align-items: center; align-self: stretch; min-width: 0; }
  /* The line with a jump at each of its ends, back before it and on after it. */
  .mid { flex: 1 1 0; display: flex; align-items: center; align-self: stretch; min-width: 0; }
  /* The glass grows out of the middle of the button and lies over what stands beside it, which stays where it is. */
  .volume { --loud: 0; --left: 0px; --right: 0px; --out: max(0, var(--loud)); position: relative; }
  .loud { position: absolute; inset: 0 calc(-1 * var(--out) * var(--right)) 0 calc(-1 * var(--out) * var(--left)); pointer-events: auto; opacity: 0; visibility: hidden; }
  /* The button for the sound is a circle in the round end of the glass, as close to its edge all round. The line takes the rest. */
  .level { display: flex; align-items: center; flex: 1; min-width: 0; margin-inline-start: calc(-1 * var(--space-gap)); }
  /* As wide as its button. What comes out of that lies over what stands beside it, and on a narrow screen the row makes room for it. */
  .many { --picks: 0; --pickers: 0px; --aside: 0px; --out: max(0, var(--picks)); position: relative; flex: none; height: var(--size-control); width: calc(var(--size-control) + var(--out) * (var(--pickers) - var(--size-control))); margin-inline: calc(var(--sign) + var(--out) * (var(--between) / 2 - var(--sign))); }
  .picks { left: calc((100% + var(--aside) - var(--pickers)) / 2); }
  .opens { left: calc((100% - var(--size-control)) / 2); }
  .opens, .picks { position: absolute; top: 0; opacity: 0; visibility: hidden; }
  /* While it is out nothing else in the row takes a press, so one that misses its line never lands on what lies under the glass. */
  /* What lies right under the glass goes out of sight meanwhile, or it would show through the line. */
  .by { display: flex; opacity: 0; visibility: hidden; }
  .mute { opacity: 0; visibility: hidden; }
  /* What it lacks at the side of the line it takes from there. */
  .some { --room: 0px; margin-inline-start: var(--room); }
</style>
