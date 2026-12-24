<!--
  What someone can do with what has the whole screen, for the pill of a `Chat`. Small it says how far it is, with room for play in its middle.
  Grown it is the line and everything else, and what a button opens takes the place of the line. Play never leaves its place meanwhile.
-->
<script lang="ts">
  import { tick } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Button from '../elements/Button.svelte';
  import { clock } from '../elements/note';
  import Scrubber from '../elements/Scrubber.svelte';
  import Slider from '../elements/Slider.svelte';
  import Text from '../elements/Text.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import type { Held } from './hands.svelte';
  import { pointed } from '../materials/pointed';
  import Swap from '../materials/Swap.svelte';
  import { screen } from '../tokens/screen';

  let { player, all = false, at = 'right', count = 0, onchat }: {
    /** What is playing, and what can be done with it. */
    player: Held;
    /** All of it, or only how far it is. */
    all?: boolean;
    /** The side the pill stands at. Play is as far from there small as grown. */
    at?: 'right' | 'left' | 'middle';
    /** How many have been said and not seen. */
    count?: number;
    /** Someone wants to write. Without it there is nobody to talk to. */
    onchat?: () => void;
  } = $props();
  const { share, focus } = useMotion();
  const playing = $derived(player.playing), hands = $derived(player.hands), host = $derived(player.host), pages = $derived(player.pages ?? []), song = $derived(playing.kind === 'song');
  const chapterAt = (seconds: number) => playing.chapters?.findLast((one) => one.at <= seconds)?.title;
  const line = $derived(host ? `${host} has the controls` : playing.line ?? chapterAt(playing.at));
  const left = $derived(clock(playing.length - playing.at)), open = $derived(pages.find(({ id }) => id === hands.page));
  const aim = $derived(hands.moving ?? hands.pointing);
  let aimed = $state(0), near = $state(false);
  $effect.pre(() => { if (aim !== undefined) aimed = aim; });
  const chapter = $derived(chapterAt(aimed)), loud = $derived(near || hands.keys);
  const aiming: Attachment<HTMLElement> = (node) => { node.style.setProperty('--at', String(playing.length ? aimed / playing.length : 0)); };
  const go = (by: number) => player.onseek(Math.min(playing.length, Math.max(0, playing.at + by)));
  /** A page that closes gives the keyboard back to its button. */
  function turn(id: string, { currentTarget }: MouseEvent) { const button = currentTarget as HTMLElement; hands.page = hands.page === id ? undefined : id; void tick().then(() => button.isConnected && button.matches(':focus-visible') && button.focus()); }
</script>

{#snippet chat()}{#if onchat}<span class="chat" data-talk><Button bare material="none" icon="chat" {count} label={count ? `Chat, ${count} new` : 'Chat'} onclick={onchat} /></span>{/if}{/snippet}
{#snippet step(back: boolean)}
  {#if song}<Button bare material="none" icon={back ? 'skipBack' : 'skip'} label={back ? 'Previous song' : 'Next song'} disabled={!!host || !(back ? player.onback : player.onskip)} onclick={back ? player.onback : player.onskip} />
  {:else}<Button bare material="none" icon={back ? 'rewind' : 'forward'} label={back ? 'Back 10 seconds' : 'Forward 30 seconds'} disabled={!!host} onclick={() => go(back ? -10 : 30)} />{/if}
{/snippet}
{#snippet opens()}{#each pages as { id, icon, label } (id)}<Button bare material="none" {icon} {label} pressed={hands.page === id} onclick={(event) => turn(id, event)} />{/each}{/snippet}
{#snippet exit()}<Button bare material="none" icon="exit" label={host ? 'Leave' : 'Stop'} onclick={player.onstop} />{/snippet}
{#snippet rest()}
  {#if player.volume !== undefined}<div class="volume" {@attach (node) => pointed(node, (is) => { near = is; })}>
    <div class="loud" inert={!loud} {@attach share('--loud', () => loud, 'carry')} {@attach focus(() => loud, 'carry')}><Slider label="Volume" bind:value={() => (player.muted ? 0 : player.volume!), (to) => player.onvolume?.(to)} says={(to) => `${Math.round(to)} percent`} /></div>
    <Button bare material="none" icon={player.muted || !player.volume ? 'muted' : 'volume'} label={player.muted ? 'Sound on' : 'Mute'} onclick={player.onmute} />
  </div>{/if}
  {#if hands.full !== undefined && !(screen.phone && onchat && pages.length > 1)}<Button bare material="none" icon="fullscreen" label={hands.full ? 'Leave full screen' : 'Full screen'} pressed={hands.full} onclick={hands.flip} />{/if}
{/snippet}
<!-- The button at the end of the pill stands over this. With nobody to talk to there is none. -->
{#snippet end()}{#if onchat}<span class="hole"></span>{:else}{@render exit()}{/if}{/snippet}

{#if all}<div class="all" data-at={at}>
  <div class="top"><Swap fit="high" id={open?.id ?? 'line'} what={{ open }}>{#snippet children({ open })}
    {#if open}<div class="page" role="group" aria-label={open.label}>{@render open.content()}</div>
    {:else}<div class="line">
      <div class="lead" {@attach focus(() => aim === undefined, 'carry')}>
        <div class="names"><Swap fit="high" id={playing.id} what={playing}>{#snippet children(what)}<Text as="h2" lines={1}>{what.title}</Text>{#if line}<Text role="small" quiet lines={1}>{line}</Text>{/if}{/snippet}</Swap></div>
        <Text counts>{clock(playing.at)}</Text><Text quiet counts>−{left}</Text>
      </div>
      <div class="aim" aria-hidden="true" {@attach aiming}><div {@attach focus(() => aim !== undefined, 'carry')}><Text counts>{clock(aimed)}</Text>{#if chapter}<Text quiet lines={1}>{chapter}</Text>{/if}</div></div>
      <Scrubber label={playing.title} at={playing.at} length={playing.length} chapters={playing.chapters} disabled={!!host} onseek={player.onseek} bind:moving={hands.moving} bind:pointing={hands.pointing} />
    </div>{/if}
  {/snippet}</Swap></div>
  <div class="row" class:small={screen.phone}>
    {#if at === 'left'}{@render end()}{:else}<div class="side">{@render chat()}{@render opens()}{#if at === 'right'}{@render rest()}{#if onchat && !screen.phone}{@render exit()}{/if}{/if}</div>{/if}
    {@render step(true)}<span class="hole"></span>{@render step(false)}
    {#if at === 'right'}{@render end()}{:else}<div class="side end">{#if at === 'left'}{@render opens()}{/if}{@render rest()}{#if onchat && !screen.phone}{@render exit()}{/if}{#if at === 'left'}{@render chat()}{:else}{@render end()}{/if}</div>{/if}
  </div>
</div>
{:else}<div class="rest" class:alone={!onchat} data-at={at}>{@render chat()}<span class="time"><Text counts>{clock(playing.at)}</Text></span><span class="hole"></span><span class="time"><Text quiet counts>−{left}</Text></span>{#if onchat}<span class="hole"></span>{/if}</div>{/if}

<style>
  /* One control high, as every other pill. Both sides are as wide, so play is in the middle. */
  /* How far the middle of play is from the end: past two controls and what is between them. `Chat` puts it there. */
  .rest, .all { --after: calc(2.5 * var(--size-control) + 2 * var(--space-nest)); }
  .rest { --outer-height: calc(var(--size-control) - 2 * var(--space-tight)); display: flex; align-items: center; height: calc(var(--size-control) - 2 * var(--space-nest)); margin-inline: calc(-1 * var(--space-tight)); }
  .rest[data-at='left'] { flex-direction: row-reverse; }
  /* The rest of the way from play to the end, where the others stand once it has grown. */
  .time { --share: 100%; display: grid; justify-items: center; width: calc(var(--after) + var(--space-tight) - 1.5 * var(--outer-height)); }
  .alone .time { width: calc(var(--after) + var(--space-tight) - var(--outer-height) / 2); }
  .hole { flex: none; width: var(--outer-height); }
  .all { --outer-height: var(--size-control); width: calc(min(2 * var(--size-panel), 100vw - 2 * var(--space-edge)) - 2 * var(--space-nest)); }
  /* It is there to be read, so all of the ink stays although the glass can be pressed. */
  .line { --share: 100%; position: relative; padding: var(--space-nest) var(--space-gap) 0; }
  .lead { display: flex; align-items: end; gap: var(--space-gap); opacity: 0; visibility: hidden; }
  .names { flex: 1; min-width: 0; }
  /* Over the place on the line, and never past its ends. */
  .aim { --at: 0; position: absolute; inset: auto var(--space-gap) var(--space-gap); display: grid; justify-items: start; pointer-events: none; }
  .aim > div { opacity: 0; visibility: hidden; position: relative; left: calc(100% * var(--at)); translate: calc(-100% * var(--at)); display: flex; gap: var(--space-nest); }
  /* What stands in it stands side by side. */
  .page { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: var(--space-nest); padding: var(--space-nest) var(--space-nest) 0; }
  /* A row of cards starts where the line does, and runs on to the edge of the glass. */
  .page:has(> :global(section)) { margin-inline: calc(-1 * var(--space-nest)); padding-inline: 0; }
  .row, .side { display: flex; align-items: center; }
  .row { gap: var(--space-nest); margin-block-start: var(--space-nest); }
  .side { flex: 1 1 0; }
  /* On a phone they stand side by side, or there is no room for all of them. */
  .row:not(.small) .side { gap: var(--space-nest); }
  .end { justify-content: end; }
  .volume { display: flex; align-items: center; }
  .loud { --loud: 0; width: calc(max(0, var(--loud)) * 2 * var(--size-control)); opacity: 0; visibility: hidden; }
</style>
