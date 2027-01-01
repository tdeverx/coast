<!-- 10. A line through the whole show: pick a story, someone or a habit, and only what belongs to it is left, from every season, with a map of where that is. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Text, screen } from '../../coastal';
  import { useMotion } from '../../coastal/materials/linked.svelte';
  import Picture from './Picture.svelte';
  import { count, mine, placesOf, placeWords, stateWords, threadsOf, type Inside } from './data.svelte';
  import { held, near, useTurn } from './turn.svelte';
  import { up } from './up.svelte';
  let { inside }: { inside: Inside } = $props();
  const { arrive } = useMotion(), list = untrack(() => placesOf(inside)), threads = untrack(() => threadsOf(inside)); let which = $state(0), wide = $state(innerWidth);
  const thread = $derived(threads[which]!), parts = $derived(thread.ids.map((id) => list.find(({ part }) => part.id === id)!).filter(Boolean));
  const w = $derived(screen.phone ? wide - 72 : inside.shape === 'wide' ? 460 : 260), gap = $derived(screen.phone ? 8 : 16), turn = useTurn({ count: () => parts.length, step: () => w + gap, free: true });
  const now = $derived(parts[Math.min(turn.at, parts.length - 1)]!), on = $derived(new Set(thread.ids));
  const pick = (i: number) => { which = i; turn.set(0); };
  const key = (event: KeyboardEvent) => { if (event.defaultPrevented || up.now) return; const far = { ArrowRight: 1, ArrowLeft: -1 }[event.key]; if (far) turn.by(far); else if (event.key === 'ArrowDown') pick((which + 1) % threads.length); else if (event.key === 'ArrowUp') pick((which - 1 + threads.length) % threads.length); else if (event.key === 'Enter') open(); else return; event.preventDefault(); };
  const open = (from?: HTMLElement) => up.open({ inside, list: parts, at: turn.at, name: thread.name, from: () => from });
  $effect(() => { void w; untrack(() => turn.again()); });
</script>

<svelte:window bind:innerWidth={wide} onkeydown={key} />
<div class="all">
  <div class="names">{#each threads as one, i (one.name)}<Button label={one.name} pressed={i === which} passed={i !== which} material={i === which ? 'glass' : 'none'} onclick={() => pick(i)} />{/each}</div>
  {#key which}
    <div class="row" data-shape={inside.shape} style:--wide="{w}px" role="group" aria-label={thread.name} {@attach held({ x: turn })}>
      {#each near(parts, turn.at, 4) as { one, i } (one.part.id)}
        <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (the arrow keys and Enter do the same) -->
        <div class="card" {@attach turn.place(i, (off, node) => { const start = screen.phone ? 20 : 24; node.style.transform = `translate3d(${(start + off * (w + gap)).toFixed(2)}px, 0, 0)`; node.style.opacity = (off < 0 ? Math.max(0, 1 + off * 0.7) : 1).toFixed(3); })} onclick={(event) => { if (i === turn.at) open((event.currentTarget as HTMLElement).firstElementChild as HTMLElement); else turn.go(i); }}>
          <div class="art" data-corner {@attach arrive()}><Picture {inside} part={one.part} /></div>
          <Text lines={1}>{one.part.name}</Text><Text role="small" quiet lines={1}>{placeWords(inside, one)}, {stateWords(inside, one.part).toLowerCase()}</Text>
        </div>
      {/each}
    </div>
  {/key}
  <div class="map" role="group" aria-label="Where in {inside.name}">
    <div class="line">{#each inside.groups as group (group.name)}<div class="group" style:flex-grow={group.parts.length}><div class="marks">{#each group.parts as part (part.id)}<button type="button" tabindex="-1" aria-label={part.name} disabled={!on.has(part.id)} class:in={on.has(part.id)} class:on={part === now.part} class:seen={mine.state(part) === 'seen'} onclick={() => turn.go(thread.ids.indexOf(part.id))}></button>{/each}</div>{#if inside.groups.length > 1}<Text role="small" quiet counts lines={inside.kind === 'show' ? undefined : 1}>{screen.phone && inside.groups.length > 10 && group.n % 5 && group.n > 1 ? '\u00a0' : inside.kind === 'comic' ? group.name : group.n}</Text>{/if}</div>{/each}</div>
    <Text quiet>{count(parts.length, inside.one, inside.many)} of {list.length}{inside.groups.length > 1 ? `, over ${count(new Set(parts.map(({ g }) => g)).size, inside.group, inside.group === 'story' ? 'stories' : `${inside.group}s`)}` : ''}</Text>
  </div>
</div>

<style>
  .all { display: grid; align-content: center; grid-template-columns: minmax(0, 1fr); gap: var(--space-section); min-height: 100svh; padding-block: var(--reach-blur) var(--space-edge); overflow: hidden; pointer-events: auto; }
  .names { display: flex; gap: var(--space-nest); overflow-x: auto; scrollbar-width: none; padding-inline: var(--space-edge); margin-block: calc(-1 * var(--space-nest)); padding-block: var(--space-nest); }
  .names > :global(*) { flex: none; }
  .row { --shape: var(--shape-wide); position: relative; height: calc(var(--wide) / (16 / 9) + var(--height-row)); touch-action: pan-y; cursor: grab; }
  .row[data-shape='square'] { --shape: var(--shape-square); height: calc(var(--wide) + var(--height-row)); }
  .row[data-shape='poster'] { --shape: var(--shape-poster); height: calc(var(--wide) * 1.5 + var(--height-row)); }
  .card { position: absolute; inset: 0 auto auto 0; display: grid; gap: var(--space-tight); width: var(--wide); will-change: transform; }
  .art { --corner: var(--radius); --side: var(--wide); position: relative; aspect-ratio: var(--shape); overflow: hidden; margin-block-end: var(--space-tight); }
  .map { display: grid; gap: var(--space-gap); padding-inline: var(--space-edge); }
  .line { display: flex; gap: var(--space-nest); }
  .group { display: grid; gap: var(--space-tight); flex: 1 1 0; min-width: 0; }
  .marks { display: flex; align-items: center; height: var(--space-edge); }
  .marks button { position: relative; flex: 1 1 0; min-width: 0; height: 100%; padding: 0; border: 0; background: none; }
  .marks button::before { content: ''; position: absolute; inset: 0; margin: auto 0; height: var(--size-thread); background: var(--ink); opacity: var(--opacity-shimmer); transition: height var(--motion), opacity var(--motion); }
  .marks .in { cursor: pointer; }
  .marks .in::before { height: var(--space-gap); opacity: var(--opacity-rest); border-radius: var(--radius-round); margin-inline: max(0px, 50% - var(--space-tight)); }
  .marks .on::before { height: var(--space-edge); opacity: 1; }
</style>
