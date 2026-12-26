<!--
  What someone can do with what has the whole screen, for the pill of a `Chat`. Small it says how far it is. Grown it is all of it in one low
  row: play and the steps, the line with its name and times over it, and the buttons. What those open comes out over the pill.
-->
<script lang="ts">
  import { tick } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Button from '../elements/Button.svelte';
  import { clock } from '../elements/note';
  import { hops } from '../elements/playing';
  import Scrubber from '../elements/Scrubber.svelte';
  import Slider from '../elements/Slider.svelte';
  import Text from '../elements/Text.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import type { Held } from './hands.svelte';
  import Swap from '../materials/Swap.svelte';
  import { screen } from '../tokens/screen';

  let { player, all = false, at = 'right', social = false }: {
    /** What is playing, and what can be done with it. */
    player: Held;
    /** All of it, or only how far it is. */
    all?: boolean;
    /** The side the pill stands at. Play is at the other end. */
    at?: 'right' | 'left' | 'middle';
    /** The chat and the reactions stand at its end, so it leaves room for those. */
    social?: boolean;
  } = $props();
  const { share, focus } = useMotion();
  const playing = $derived(player.playing), hands = $derived(player.hands), host = $derived(player.host), pages = $derived(player.pages ?? []), song = $derived(playing.kind === 'song');
  const line = $derived(host ? `${host} has the controls` : playing.line ?? playing.chapters?.findLast((one) => one.at <= playing.at)?.title);
  const left = $derived(clock(playing.length - playing.at));
  // The button for the sound is pressed: it has grown into what its line stands in. A press anywhere else or Escape makes it a button again.
  let loud = $state(false);
  const around: Attachment<HTMLElement> = (node) => {
    const stop = new AbortController(), { signal } = stop;
    window.addEventListener('pointerdown', ({ target }) => { if (!node.contains(target as Node)) loud = false; }, { signal, capture: true });
    node.addEventListener('focusout', ({ relatedTarget }) => { if (relatedTarget && !node.contains(relatedTarget as Node)) loud = false; }, { signal });
    // Dragged and held still, it would go to rest with the hand still on it.
    const lets = () => { hands.holds = false; };
    node.addEventListener('pointerdown', () => { hands.holds = true; window.addEventListener('pointerup', lets, { signal, once: true }); window.addEventListener('pointercancel', lets, { signal, once: true }); }, { signal });
    node.addEventListener('keydown', (event) => { if (event.key !== 'Escape' || !loud) return; event.preventDefault(); event.stopPropagation(); loud = false; }, { signal });
    return () => { stop.abort(); lets(); };
  };
  const go = (by: number) => player.onseek(Math.min(playing.length, Math.max(0, playing.at + by)));
  /** A page that closes gives the keyboard back to its button. */
  function turn(id: string, { currentTarget }: MouseEvent) { const button = currentTarget as HTMLElement; hands.page = hands.page === id ? undefined : id; void tick().then(() => button.isConnected && button.matches(':focus-visible') && button.focus()); }
  const track: Attachment<HTMLElement> = (node) => { const to = hands; to.line = node; return () => { if (to.line === node) to.line = undefined; }; };
</script>

{#snippet step(back: boolean)}
  {#if song}<Button bare material="none" icon={back ? 'skipBack' : 'skip'} label={back ? 'Previous song' : 'Next song'} disabled={!!host || !(back ? player.onback : player.onskip)} onclick={back ? player.onback : player.onskip} />
  {:else}<Button bare material="none" icon={back ? 'rewind' : 'forward'} label={back ? `Back ${hops.back} seconds` : `Forward ${hops.on} seconds`} disabled={!!host} onclick={() => go(back ? -hops.back : hops.on)} />{/if}
{/snippet}
{#snippet where()}<div class="line">
  <div class="lead">
    <div class="names"><Swap fit="high" id={playing.id} what={playing}>{#snippet children(what)}<div class="name"><Text as="h2" lines={1}>{what.title}</Text>{#if line}<Text role="small" quiet lines={1}>{line}</Text>{/if}</div>{/snippet}</Swap></div>
    <Text counts>{clock(playing.at)}</Text><Text quiet counts>−{left}</Text>
  </div>
  <div {@attach track}><Scrubber tall label={playing.title} at={playing.at} length={playing.length} chapters={playing.chapters} disabled={!!host} onseek={player.onseek} bind:moving={hands.moving} bind:pointing={hands.pointing} /></div>
</div>{/snippet}

<!-- Play, the chat and the reactions stand over the room this leaves for them, small and grown. -->
{#if all}<div class="all" data-at={at}>
  {#if screen.narrow}{@render where()}{/if}
  <div class="row" data-at={at}>
    <div class="first">
      <span class="hole"></span>
      <div class="some">{@render step(true)}{@render step(false)}</div>
      {#if !screen.narrow}{@render where()}{/if}
    </div>
    <div class="some">
      {#each pages as { id, icon, label } (id)}<Button bare material="none" {icon} {label} pressed={hands.page === id} onclick={(event) => turn(id, event)} />{/each}
      {#if player.volume !== undefined}<div class="volume" {@attach around} {@attach share('--loud', () => loud, 'push')}>
        <div class="loud" inert={!loud} {@attach focus(() => loud, 'push')}><Slider label="Volume" bind:value={() => (player.muted ? 0 : player.volume!), (to) => player.onvolume?.(to)} says={(to) => `${Math.round(to)} percent`} /></div>
        <Button bare material="none" icon={player.muted || !player.volume ? 'muted' : 'volume'} label={!loud ? 'Volume' : player.muted ? 'Sound on' : 'Mute'} open={loud} onclick={() => { if (loud) player.onmute?.(); else loud = true; }} />
      </div>{/if}
      {#if hands.full !== undefined && !(screen.phone && social && pages.length > 1)}<Button bare material="none" icon="fullscreen" label={hands.full ? 'Leave full screen' : 'Full screen'} pressed={hands.full} onclick={hands.flip} />{/if}
      {#if !(screen.phone && social)}<Button bare material="none" icon="exit" label={host ? 'Leave' : 'Stop'} onclick={player.onstop} />{/if}
    </div>
    {#if social}<span class="hole both"></span>{/if}
  </div>
</div>
{:else}<div class="row rest" data-at={at}><span class="hole"></span><span class="time"><Text counts>{clock(playing.at)}</Text><Text quiet counts>−{left}</Text></span>{#if social}<span class="hole both"></span>{/if}</div>{/if}

<style>
  .row, .some, .volume { display: flex; align-items: center; }
  .row { --outer-height: var(--size-control); justify-content: space-between; }
  .row[data-at='left'] { flex-direction: row-reverse; }
  /* One control high at rest, as every other pill, with less round what is nested in it. */
  .rest { --outer-height: calc(var(--size-control) - 2 * var(--space-tight)); gap: var(--space-nest); height: calc(var(--size-control) - 2 * var(--space-nest)); margin-inline: calc(-1 * var(--space-tight)); }
  .time { --share: 100%; display: flex; gap: var(--space-nest); padding-inline: var(--space-nest); }
  .hole { flex: none; width: var(--outer-height); }
  .both { width: calc(2 * var(--outer-height) + var(--space-tight)); }
  /* As wide as it gets, which is what the glass goes to. What is in it goes along with the glass on its way there: play and all that follows it with the one end, the buttons with the other. */
  .all { --full: calc(min(var(--width-wide), 100vw - 2 * var(--space-edge)) - 2 * var(--space-nest)); display: grid; justify-items: end; width: var(--full); }
  .all[data-at='left'] { justify-items: start; }
  .all[data-at='middle'] { justify-items: center; }
  .all > :global(*) { width: var(--wide, var(--full)); }
  .all > .row { justify-content: end; }
  .first { flex: 1 1 0; display: flex; align-items: center; align-self: stretch; min-width: 0; overflow-x: clip; }
  [data-at='left'] > .first { flex-direction: row-reverse; }
  /* It is there to be read, so all of the ink stays although the glass can be pressed. */
  .line { --share: 100%; position: relative; flex: 1; min-width: 0; padding-inline: var(--space-gap); }
  /* As high as the pill, so the line is easy to hit. */
  .first .line { align-self: stretch; align-content: center; margin-block: calc(-1 * var(--space-nest)); }
  .all > .line { margin-block-start: calc(-1 * var(--space-nest)); padding-block-start: var(--space-nest); }
  /* What is left of it goes out of sight where its name would have too little room. */
  .lead { display: flex; flex-wrap: wrap; align-items: end; column-gap: var(--space-nest); max-height: 1lh; overflow: hidden; }
  .name { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: var(--space-nest); max-height: 1lh; overflow: hidden; }
  .names { flex: 1 1 var(--width-least); min-width: 0; }
  /* Its name comes first. What is said about it takes what is left, and is left out where that is too little to read. */
  .name > :global(:last-child:not(:first-child)) { flex: 1 1 var(--width-least); }
  /* The button's own circle, that grows to hold the line too. */
  .volume { --loud: 0; position: relative; }
  .volume::before { content: ''; position: absolute; inset: 0; border-radius: var(--radius-round); background: color-mix(in srgb, var(--fill-quiet) calc(100% * var(--loud)), transparent); }
  /* by hand: the button and a line beside it */
  .loud { width: calc(max(0, var(--loud)) * 2.5 * var(--size-control)); padding-inline-start: calc(max(0, var(--loud)) * var(--space-gap)); opacity: 0; visibility: hidden; }
</style>
