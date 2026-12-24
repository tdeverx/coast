<!--
  The controls of what has the whole screen, in one piece of glass. At rest it is a small pill: play, and how far it is. Pointed at or tapped, the
  same glass grows into the line and everything else, and what a button opens stands in it too. Play never leaves its place.
-->
<script lang="ts">
  import { tick, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Button from '../elements/Button.svelte';
  import type { IconName } from '../elements/Icon.svelte';
  import { clock } from '../elements/note';
  import type { Playing } from '../elements/playing';
  import Scrubber from '../elements/Scrubber.svelte';
  import Slider from '../elements/Slider.svelte';
  import Surface from '../elements/Surface.svelte';
  import Text from '../elements/Text.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { pointed } from '../materials/pointed';
  import { resized } from '../materials/resized';
  import Swap from '../materials/Swap.svelte';
  import { screen } from '../tokens/screen';

  type Part = { id: string; icon: IconName; label: string; content: Snippet };
  let { playing, line, host, shown, keys = false, pages = [], page = $bindable(), volume = $bindable(), muted = $bindable(false), full, moving = $bindable(), pointing = $bindable(), grown = $bindable(false), broad = $bindable(0), onplay, ongo, onseek, onback, onskip, onstop, onfull }: {
    /** What is playing. */
    playing: Playing;
    /** Under its title: the chapter, or who has the controls. */
    line?: string;
    /** Who has the controls, when that is someone else. */
    host?: string;
    /** Out of sight it is small again, for the next time. */
    shown: boolean;
    /** The keyboard is in it, so all of it is there. */
    keys?: boolean;
    /** What opens in it, each with a button of its own. */
    pages?: Part[];
    /** The id of the one that is open. */
    page?: string;
    /** From 0 to 100. Without it there is no volume. */
    volume?: number;
    muted?: boolean;
    /** Whether the player has the whole display. Left out, there is no button for it. */
    full?: boolean;
    /** Where the line is dragged to, and what is pointed at on it, in seconds. */
    moving?: number; pointing?: number;
    /** All of it is there. */
    grown?: boolean;
    /** How wide it gets, in px, to know what has room beside it. */
    broad?: number;
    onplay: () => void;
    /** On or back by so many seconds. */
    ongo: (by: number) => void;
    onseek: (seconds: number) => void;
    onback?: () => void;
    onskip?: () => void;
    onstop: () => void;
    onfull?: () => void;
  } = $props();
  const { share, focus } = useMotion(), song = $derived(playing.kind === 'song');
  let over = $state(false), tapped = $state(false), loud = $state(false);
  // A song has nothing to hide.
  const all = $derived(shown && (song || over || tapped || keys || !!page || moving !== undefined));
  $effect(() => { grown = all; });
  $effect(() => { if (!shown) { tapped = false; page = undefined; } });

  const left = $derived(clock(playing.length - playing.at)), open = $derived(pages.find(({ id }) => id === page));
  const aim = $derived(moving ?? pointing);
  let aimed = $state(0);
  $effect.pre(() => { if (aim !== undefined) aimed = aim; });
  const chapter = $derived(playing.chapters?.findLast((one) => one.at <= aimed)?.title);
  const aiming: Attachment<HTMLElement> = (node) => { node.style.setProperty('--at', String(playing.length ? aimed / playing.length : 0)); };
  const most: Attachment<HTMLElement> = (node) => resized(() => { broad = node.offsetWidth; }, node);
  /** A page that closes gives the keyboard back to its button. */
  function turn(id: string, { currentTarget }: MouseEvent) { const button = currentTarget as HTMLElement; page = page === id ? undefined : id; void tick().then(() => button.isConnected && button.matches(':focus-visible') && button.focus()); }
</script>

{#snippet step(back: boolean)}
  {#if song}<Button bare material="none" icon={back ? 'skipBack' : 'skip'} label={back ? 'Previous song' : 'Next song'} disabled={!!host || !(back ? onback : onskip)} onclick={back ? onback : onskip} />
  {:else}<Button bare material="none" icon={back ? 'rewind' : 'forward'} label={back ? 'Back 10 seconds' : 'Forward 30 seconds'} disabled={!!host} onclick={() => ongo(back ? -10 : 30)} />{/if}
{/snippet}

<div class="stand">
  <div class="most" {@attach most}></div>
  <div {@attach (node) => pointed(node, (is) => { over = is; })}>
    <Surface material="glass" size="panel" shape="pill" nest holds interactive={!all} label="Controls" expanded={all} onclick={() => { tapped = true; }}>
      <div class="in">
        <Swap id={all ? 'all' : 'rest'} what={{ all }} fit>{#snippet children({ all })}
          {#if all}<div class="all">
            <div class="top"><Swap fit="high" id={open?.id ?? 'line'} what={{ open }}>{#snippet children({ open })}
              {#if open}<div class="page" role="group" aria-label={open.label}>{@render open.content()}</div>
              {:else}<div class="line">
                <div class="lead" {@attach focus(() => aim === undefined, 'carry')}>
                  <div class="names"><Swap fit="high" id={playing.id} what={playing}>{#snippet children(what)}<Text as="h2" lines={1}>{what.title}</Text>{#if line}<Text role="small" quiet lines={1}>{line}</Text>{/if}{/snippet}</Swap></div>
                  <Text counts>{clock(playing.at)}</Text><Text quiet counts>−{left}</Text>
                </div>
                <div class="aim" aria-hidden="true" {@attach aiming}><div {@attach focus(() => aim !== undefined, 'carry')}><Text counts>{clock(aimed)}</Text>{#if chapter}<Text quiet lines={1}>{chapter}</Text>{/if}</div></div>
                <Scrubber label={playing.title} at={playing.at} length={playing.length} chapters={playing.chapters} disabled={!!host} {onseek} bind:moving bind:pointing />
              </div>{/if}
            {/snippet}</Swap></div>
            <div class="row" class:small={screen.phone}>
              <div class="side">
                {#each pages as { id, icon, label } (id)}<Button bare material="none" {icon} {label} pressed={page === id} onclick={(event) => turn(id, event)} />{/each}
              </div>
              {@render step(true)}<span class="hole"></span>{@render step(false)}
              <div class="side end">
                {#if volume !== undefined}<div class="volume" {@attach (node) => pointed(node, (is) => { loud = is; })}>
                  <div class="loud" inert={!loud && !keys} {@attach share('--loud', () => loud || keys, 'carry')} {@attach focus(() => loud || keys, 'carry')}><Slider label="Volume" bind:value={() => (muted ? 0 : volume!), (to) => { volume = to; muted = false; }} says={(to) => `${Math.round(to)} percent`} /></div>
                  <Button bare material="none" icon={muted || !volume ? 'muted' : 'volume'} label={muted ? 'Sound on' : 'Mute'} onclick={() => { muted = !muted; }} />
                </div>{/if}
                {#if onfull}<Button bare material="none" icon="fullscreen" label={full ? 'Leave full screen' : 'Full screen'} pressed={full} onclick={onfull} />{/if}
                <Button bare material="none" icon="stop" label={host ? 'Leave' : 'Stop'} onclick={onstop} />
              </div>
            </div>
          </div>
          {:else}<div class="rest" data-ends><Text counts>{clock(playing.at)}</Text><span class="hole"></span><Text quiet counts>−{left}</Text></div>{/if}
        {/snippet}</Swap>
        <div class="play" {@attach share('--all', () => all, 'push')}><Button bare icon={playing.paused ? 'play' : 'pause'} label={playing.paused ? 'Play' : 'Pause'} disabled={!!host} onclick={onplay} /></div>
      </div>
    </Surface>
  </div>
</div>

<style>
  .stand {
    --most: min(2 * var(--size-panel), 100vw - 2 * var(--space-edge));
    /* What is in it, without the space round that. */
    --inside: calc(var(--most) - 2 * var(--space-nest));
    display: grid;
    justify-items: center;
    padding-block-end: max(var(--space-edge), env(safe-area-inset-bottom));
  }
  .stand > div { pointer-events: auto; }
  .most { width: var(--most); height: 0; visibility: hidden; }
  .in { position: relative; display: grid; justify-items: center; }
  /* One control high at rest, as every other pill. Both times are as wide, so play is in the middle, where it stays. */
  .rest { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; justify-items: center; gap: var(--space-nest); height: calc(var(--size-control) - 2 * var(--space-nest)); }
  .hole { flex: none; width: calc(var(--size-control) - 2 * var(--space-tight)); }
  .all { width: var(--inside); }
  .all .hole { width: var(--size-control); }
  /* It is there to be read, so all of the ink stays although the glass can be pressed. */
  .line, .rest { --share: 100%; }
  .line { position: relative; padding: var(--space-nest) var(--space-gap) 0; }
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
  .row { margin-block-start: var(--space-nest); }
  .side { flex: 1 1 0; }
  /* On a phone they stand side by side, or there is no room for all of them. */
  .row:not(.small) { gap: var(--space-gap); }
  .row:not(.small) .side { gap: var(--space-nest); }
  .end { justify-content: end; }
  .volume { display: flex; align-items: center; }
  .loud { --loud: 0; width: calc(max(0, var(--loud)) * 2 * var(--size-control)); opacity: 0; visibility: hidden; }
  /* Over the hole in the row. At rest it is as much smaller as the pill is lower. */
  .play { --all: 0; --less: calc((1 - var(--all)) * var(--space-tight)); --outer-height: calc(var(--size-control) - 2 * var(--less)); position: absolute; bottom: calc(-1 * var(--less)); }
</style>
