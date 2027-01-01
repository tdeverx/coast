<!-- 7. Only names, large, one under the other like the contents of a book. The one at the middle of the screen is lit and its picture stands behind it. -->
<script lang="ts">
  import { onMount, tick, untrack } from 'svelte';
  import { Shade, Swap, Text, screen } from '../../coastal';
  import Picture from './Picture.svelte';
  import { mine, placesOf, stateWords, type Inside } from './data.svelte';
  import { up } from './up.svelte';
  let { inside }: { inside: Inside } = $props();
  const list = untrack(() => placesOf(inside)); let at = $state(untrack(() => mine.at(inside))), body = $state<HTMLElement>();
  const now = $derived(list[at]!), line = () => innerHeight * (screen.phone ? 0.62 : 0.5); // by hand: where the eye is, under the picture on a phone
  const all = () => [...body!.querySelectorAll<HTMLElement>('[data-name]')];
  const follow = () => { const y = line(), nodes = all(); let lo = 0, hi = nodes.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (nodes[mid]!.getBoundingClientRect().top <= y) lo = mid; else hi = mid - 1; } at = lo; };
  const show = (i: number, smooth = true) => { const box = all()[i]?.getBoundingClientRect(); if (box) scrollTo({ top: scrollY + box.top + box.height / 2 - line(), behavior: smooth ? 'smooth' : 'instant' }); };
  onMount(() => { void tick().then(() => show(at, false)); });
  const key = (event: KeyboardEvent) => { if (event.defaultPrevented || up.now) return; const far = { ArrowDown: 1, ArrowUp: -1 }[event.key]; if (far) { event.preventDefault(); show(Math.min(list.length - 1, Math.max(0, at + far)), false); } else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); const g = now.g + (event.key === 'ArrowRight' ? 1 : -1), to = list.findIndex((one) => one.g === g); if (to >= 0) show(to, false); } else if (event.key === 'Enter') open(now.i); };
  const open = (i: number) => up.open({ inside, list, at: i });
</script>

<svelte:window onscroll={follow} onkeydown={key} />
<div class="behind" class:phone={screen.phone}><Swap what={now} id={now.part.id} by="fade">{#snippet children({ part })}<div class="picture"><Picture {inside} {part} top={inside.shape !== 'wide'} /></div>{/snippet}</Swap>{#if screen.phone}<Shade edge="bottom" words solid />{:else}<Shade edge="left" words solid /><Shade edge="bottom" />{/if}</div>
<div class="contents" class:phone={screen.phone} bind:this={body}>
  {#each inside.groups as group, g (group.name)}
    <section aria-label={group.name}>
      {#if inside.groups.length > 1}<div class="group"><Text role="title" quiet as="h2">{group.name}</Text></div>{/if}
      <div class="names">{#each list.filter((one) => one.g === g) as place (place.part.id)}
        <button type="button" data-name class:on={place.i === at} onclick={() => (place.i === at ? open(place.i) : show(place.i))}><span class="n"><Text quiet counts>{place.part.n}</Text></span><span class="name"><Text role="long">{place.part.name}</Text>{#if place.i === at}<Text quiet>{stateWords(inside, place.part)}</Text>{/if}</span></button>
      {/each}</div>
    </section>
  {/each}
</div>

<style>
  .behind { position: fixed; inset: 0; }
  .behind.phone { inset-block-end: 48%; } /* by hand: the picture above, the names where the thumb is */
  .behind > :global(.swap) { position: absolute; inset: 0; }
  .picture { position: absolute; inset: 0; }
  .contents { position: relative; display: grid; gap: var(--space-section); padding: 50svh var(--space-edge); pointer-events: auto; }
  section { display: grid; grid-template-columns: var(--size-dial) minmax(0, 1fr); align-items: start; }
  section:not(:has(.group)) { grid-template-columns: minmax(0, 1fr); }
  .group { position: sticky; top: calc(50svh - 0.5lh); }
  .names { display: grid; max-width: var(--width-wide); }
  button { display: flex; align-items: baseline; gap: var(--space-gap); padding: var(--space-nest) 0; border: 0; background: none; color: inherit; text-align: start; cursor: pointer; opacity: var(--opacity-off); transition: opacity var(--motion); }
  button:hover { opacity: var(--opacity-rest); }
  button.on { opacity: 1; }
  .n { flex: none; width: var(--space-edge); text-align: end; }
  .name { display: grid; text-wrap: balance; }
  .phone section { grid-template-columns: minmax(0, 1fr); }
  .phone .group { position: static; padding-block: var(--space-nest); }
  .contents.phone { padding: 60svh var(--space-edge) 40svh; mask-image: none; }
</style>
