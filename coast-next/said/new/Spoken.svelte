<!-- Concept piece, not in the kit: 6 and 7. The episode itself, and what friends said while it ran. `spoken` says it like a subtitle, `line` stands it over its minute. -->
<script lang="ts">
  import { Avatar, Bubble, Group, Media, Shade, Swap, Text } from '../../../coastal';
  import { pointed } from '../../../coastal/materials/pointed';
  import { line, MINUTES, type Episode } from '../said';
  let { episode, as, bare = false, onclick }: { episode: Episode; as: 'spoken' | 'line'; /** On its own page: without the still. */ bare?: boolean; onclick: () => void } = $props();
  let at = $state(0);
  const one = $derived(episode.comments[at]!), x = $derived(one.at / MINUTES);
</script>

<div class="all" data-as={as} class:bare data-corner={bare ? undefined : ''}>
  {#if !bare}<img src={episode.art} alt="" draggable="false" /><Shade edge="bottom" />{/if}
  {#if as === 'spoken'}
    <button class="says" type="button" {onclick}><Swap id={one.id} what={one}>{#snippet children(now)}<span class="words"><Text role="title">{now.text}</Text></span>{/snippet}</Swap></button>
  {:else}
    <div class="over" style:--at={x}><Swap id={one.id} what={one}>{#snippet children(now)}<Group down><Bubble line={line(now)} lines={3} {onclick} /></Group>{/snippet}</Swap></div>
  {/if}
  <div class="faces" role="group" aria-label="Who said something">
    {#if as === 'line'}<span class="track"></span>{/if}
    {#each episode.comments as { id, from, on, at: minute }, i (id)}<button class="face" type="button" style:--at={minute / MINUTES} aria-label={on ? from.name : `${from.name}, minute ${minute}`} aria-pressed={i === at} onclick={() => (at = i)} {@attach (node) => pointed(node, (is) => { if (is) at = i; })}><Avatar {...from} /></button>{/each}
  </div>
</div>
<div class="under" class:center={bare && as === 'spoken'}>{#if !bare}<Text>{episode.n}. {episode.name}</Text>{/if}<Text quiet counts>{one.on ? one.from.name : `${one.from.name}, ${one.at} min in`}</Text></div>

<style>
  .all { --corner: var(--radius); --side: var(--size-panel); position: relative; flex: none; width: calc(1.5 * var(--size-panel)); aspect-ratio: var(--shape-wide); overflow: hidden; }
  [data-as='line'] { width: 100%; height: var(--size-panel); aspect-ratio: auto; }
  [data-as="line"] > img { object-position: top; }
  .all > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  button { padding: 0; border: 0; background: none; color: inherit; font: inherit; cursor: pointer; }
  .says { position: absolute; inset: auto var(--space-section) calc(var(--space-edge) + var(--size-control)); }
  .words { display: block; text-align: center; text-wrap: balance; text-shadow: 0 0 var(--space-nest) var(--canvas); }
  .faces { --outer-height: var(--size-control-small); position: absolute; }
  [data-as='spoken'] .faces { inset: auto 0 var(--space-gap); display: flex; justify-content: center; gap: var(--space-nest); }
  [data-as='line'] .faces { inset: auto var(--space-section) var(--space-edge); height: var(--size-control-small); }
  .track { position: absolute; inset: calc(50% - var(--size-thread) / 2) calc(-1 * var(--space-edge)) auto; height: var(--size-thread); border-radius: var(--radius-round); background: var(--fill-ahead); }
  .face { border-radius: 50%; opacity: var(--opacity-shade); transition: opacity var(--motion), scale var(--motion); }
  [data-as='line'] .face { position: absolute; left: calc(var(--at) * 100%); translate: -50%; opacity: 1; }
  .face[aria-pressed='true'] { opacity: 1; scale: 1.25; }
  /* Over its minute, and never past either side. */
  .over { position: absolute; bottom: calc(var(--space-edge) + var(--size-control) + var(--space-gap)); left: calc(var(--space-edge) + var(--at) * (100% - 2 * var(--space-edge) - var(--size-panel))); width: var(--size-panel); container-type: inline-size; min-height: var(--size-control); }
  .under { display: grid; gap: var(--space-tight); padding-top: var(--space-nest); }
  .bare { width: 100%; height: calc(var(--height-row) + var(--size-control) + var(--space-gap)); aspect-ratio: auto; overflow: visible; }
  .bare .says { inset: 0 0 auto; }
  .bare[data-as='spoken'] .faces { bottom: 0; }
  .bare[data-as='line'] { height: calc(2 * var(--height-row)); }
  .bare[data-as='line'] .faces { inset-inline: calc(var(--size-control) / 2); bottom: 0; }
  .bare .track { inset-inline: calc(-1 * var(--size-control) / 2); }
  .bare .over { bottom: calc(var(--size-control) + var(--space-nest)); left: calc(var(--at) * (100% - var(--size-panel))); }
  .center { justify-items: center; }
</style>
