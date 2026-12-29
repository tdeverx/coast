<!-- The queue, one under the other. Dragged by its grip or anywhere on it, one goes before or after another. Whoever may not change it sees the same without the grips. -->
<script lang="ts">
  import { Button, Icon, Lazy, Media, Scroll, Stack, Surface, Text } from '../../coastal';
  import type { Demo, Item } from './demo.svelte';
  import More from './More.svelte';
  import { useOrder } from './order.svelte';
  let { demo }: { demo: Demo } = $props();
  const order = useOrder((id, by) => demo.move(id, by));
  let list = $state<HTMLElement>();
  // It opens at what plays, and what was played is there to scroll back to.
  $effect(() => { void demo.on; const row = list?.querySelector<HTMLElement>('[data-now]'), scroller = row?.closest<HTMLElement>('.scroll'); if (row && scroller) scroller.scrollTop = row.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop; });
</script>

{#snippet more()}<More {demo} />{/snippet}
{#snippet row(one: Item, state: string)}
  {@const next = state === 'next' && demo.may}
  <div class="row" class:next class:held={order.held === one.id} data-now={state === 'now' || undefined} {@attach next && order.item(one.id)}>
    <Surface material="line" nest="tight" holds={demo.may} label={demo.may ? (state === 'now' ? `${one.name}, playing` : `Play ${one.name}`) : undefined} onclick={demo.may ? () => demo.play(one.id) : undefined}>
      <span class="in" class:past={state === 'past'} data-ends>
        <Media size="control" shape={demo.song ? 'square' : 'wide'} art={one.art} name="" />
        <span class="words"><Text lines={1}>{one.name}</Text><Text role="small" quiet lines={1}>{state === 'now' ? 'Playing' : one.line}</Text></span>
        {#if next}<span class="does" data-still><Button bare size="small" material="none" icon="close" label={`Take out ${one.name}`} onclick={(event) => { event.stopPropagation(); demo.out(one.id); }} /></span>
          <button class="grip" type="button" data-grip aria-label={`Move ${one.name}`} aria-keyshortcuts="ArrowUp ArrowDown" onkeydown={order.keys(one.id)} onclick={(event) => event.stopPropagation()}><Icon name="menu" /></button>{/if}
      </span>
    </Surface>
  </div>
{/snippet}

<div class="queue" bind:this={list}>
  <div class="head" data-ends><Text role="small" quiet>{demo.says}</Text>{#if demo.may}<Button bare size="small" material="none" icon="plus" label="Add" menu={more} />{/if}</div>
  <Scroll label="Queue"><Lazy label="Queue" gap="tight" items={demo.items} key={({ id }) => id}>{#snippet children(one)}{@render row(one, demo.state(one))}{/snippet}</Lazy></Scroll>
</div>

<style>
  .queue { display: grid; grid-template-columns: minmax(0, 1fr); }
  .head { display: flex; align-items: center; justify-content: space-between; min-height: var(--size-control); }
  .row { position: relative; }
  .next { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
  .held { z-index: 1; }
  .in { display: flex; align-items: center; gap: var(--space-nest); width: 100%; min-width: 0; }
  .past { opacity: var(--opacity-rest); }
  .words { display: grid; flex: 1; min-width: 0; text-align: start; }
  .grip { display: grid; place-items: center; width: var(--size-control-small); height: var(--size-control-small); padding: 0; border: 0; pointer-events: auto; background: none; color: inherit; opacity: var(--opacity-rest); cursor: grab; touch-action: none; }
  .held .grip { cursor: grabbing; }
  /* The way out is there for a hand on the line or the keyboard in it. A finger finds it always. */
  @media (hover: hover) { .does { opacity: 0; } .row:hover .does, .row:focus-within .does { opacity: 1; } }
</style>
