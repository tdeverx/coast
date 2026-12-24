<!-- The button that opens the hub. In the Pill take it is also where Coast speaks: it grows into the note, and back into you.
     In the other takes it only counts. -->
<script lang="ts">
  import Plate from '../../system/Plate.svelte'; import Face from '../../system/Face.svelte'; import Faces from '../../system/Faces.svelte'; import Count from '../../system/Count.svelte'; import { flip } from 'svelte/animate'; import { useMoves } from '../../system/feel'; import { people, wide } from '../shared/data'; import NoteCell from './NoteCell.svelte'; import { useTalk } from './talk.svelte';
  let { phone }: { phone: boolean } = $props(); const talk = useTalk(), moves = useMoves(); let w = $state(0), h = $state(0), fan = $state(false), keys = $state(false);
  const wide_ = $derived(fan || keys && talk.up.length > 1), up = $derived(talk.way === 'pill' ? talk.up : []), talking = $derived(up.length > 0), beside = $derived(talking && talk.right && !phone), hidden = $derived(!talking && (talk.right || talk.watching) || phone && talk.finding);
  const rows = $derived(wide_ ? up.slice(0, 5) : up.slice(0, 1)), more = $derived(up.length - rows.length);
  $effect(() => { if (up.length < 2) fan = false; if (!up.length) keys = false; }); $effect(() => { if (w && !talking) talk.pill = w; });
</script>
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="pill" class:hidden class:talking inert={hidden} style:width={w ? `${w}px` : undefined} style:height={h ? `${h}px` : undefined} style:right={beside ? '424px' : undefined}
  onpointerenter={e => { if (talking && e.pointerType === 'mouse') { talk.paused = true; fan = up.length > 1; } }} onpointerleave={() => { if (talk.way === 'pill') talk.paused = false; fan = false; }} onfocusin={e => { if ((e.target as HTMLElement).matches(':focus-visible')) keys = true; }} onfocusout={() => keys = false}>
  {#if talking}<div class="said" class:several={wide_} bind:offsetWidth={w} bind:offsetHeight={h} in:moves.pop={{ from: .94 }}>
      {#each rows as n (n.id)}<div animate:flip={moves.flip} in:moves.arrive={{ y: -14 }}><NoteCell note={n} live /></div>{/each}
      {#if more > 0}<button class="more" type="button" onclick={() => { fan = true; talk.linger(); }}>{more} more</button>{/if}</div>
  {:else}<Plate radius="24px" src={talk.joined ? wide('night-ferry') : undefined} strength={.8} label={talk.unread ? `Open your hub, ${talk.unread} new` : 'Open your hub'} onclick={() => talk.open()}><div class="in" bind:offsetWidth={w} bind:offsetHeight={h} in:moves.pop>
      {#if talk.joined}<span class="live"><img class="film" src={wide('night-ferry')} alt="" />{#if !phone}<Faces list={[people.joss, people.devi]} size={28} />{/if}</span>{/if}
      {#if talk.music && !(phone && talk.joined)}<span class="live"><img src={wide(talk.music.id)} alt="" />{#if !phone && !talk.joined}<strong>{talk.music.track}</strong>{/if}</span>{/if}
      <span class="you"><Face person={{ ...talk.me, status: talk.status }} size={36} />{#if talk.unread}{#key talk.unread}<span class="n" in:moves.pop={{ from: 1.5 }}><Count value={talk.unread} /></span>{/key}{/if}</span></div></Plate>{/if}
</div>
<style>
  .pill { position: fixed; z-index: 24; top: 20px; right: 20px; height: 48px; border-radius: 24px; transition: width var(--move), height var(--move), right var(--move), opacity var(--action-feedback), transform var(--move); transform-origin: 100% 0; } .pill::before { content: ''; position: absolute; inset: 0; border-radius: inherit; background: rgb(8 10 15 / .5); backdrop-filter: blur(20px) saturate(1.4); } .hidden { opacity: 0; transform: scale(.8); pointer-events: none; }
  .talking { overflow: clip; overflow-clip-margin: 1px; box-shadow: 0 20px 50px rgb(0 0 0 / .4); } .pill > :global(.plate) { overflow: clip; overflow-clip-margin: 8px; } .in { position: absolute; right: 0; top: 0; display: flex; align-items: center; gap: 12px; height: 48px; padding-inline: 6px; width: max-content; box-sizing: border-box; }
  .said { position: absolute; right: 0; top: 0; width: min(392px, calc(100vw - 32px)); display: grid; box-sizing: border-box; transition: padding var(--move); } .several { padding: 6px; gap: 6px; } .said :global(.live::before) { content: none; }
  .pill > :global(.plate > .glass) { display: none; } .said :global(.live) { box-shadow: none; } .more { height: 28px; margin-top: -2px; border: 0; background: none; font: var(--detail) !important; color: var(--quiet-ink); cursor: pointer; }
  .live { display: flex; align-items: center; gap: 10px; white-space: nowrap; } .live strong { font: var(--title); } img { width: 36px; height: 36px; border-radius: 50%; object-fit: cover; display: block; } .film { width: 52px; border-radius: 99px; } .you { position: relative; display: block; } .n { position: absolute; top: -5px; left: -8px; } .n :global(.count) { background: var(--accent); color: #0a1024; box-shadow: 0 0 0 2px #0b0e15; }
  @media (max-width: 767px) { .pill { right: 16px; top: 16px; } }
</style>
