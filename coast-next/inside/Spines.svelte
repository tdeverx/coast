<!-- 6. Seasons as spines on a shelf. One is taken out and lies open at what is in it, the rest stay where they are. Lying on top of each other on a phone. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Blurred, Cell, Shade, Text, screen } from '../../coastal';
  import { useMotion } from '../../coastal/materials/linked.svelte';
  import Does from './Does.svelte';
  import { count, mine, placesOf, stateWords, storyOf, type Inside } from './data.svelte';
  import { up } from './up.svelte';
  let { inside }: { inside: Inside } = $props();
  const { follow, focus } = useMotion(), list = untrack(() => placesOf(inside));
  // What has no seasons stands on the shelf itself, each part a spine.
  const alone = untrack(() => inside.groups.length === 1), groups = untrack(() => alone ? inside.groups[0]!.parts.map((part) => ({ name: part.name, n: part.n, art: part.tall ?? part.art ?? undefined, wide: part.art ?? undefined, parts: [part] })) : inside.groups);
  let open = $state(untrack(() => { const at = list[mine.at(inside)]!; return alone ? at.i : at.g; }));
  const key = (event: KeyboardEvent) => { if (event.defaultPrevented || up.now) return; const far = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: screen.phone ? 1 : 0, ArrowUp: screen.phone ? -1 : 0 }[event.key]; if (!far) return; event.preventDefault(); open = Math.min(groups.length - 1, Math.max(0, open + far)); };
  const many = $derived(groups.length > 10);
</script>

<svelte:window onkeydown={key} />
<div class="shelf" class:phone={screen.phone} class:many>
  {#each groups as group, g (group.name)}{@const is = g === open}{@const seen = group.parts.filter((part) => mine.state(part) === 'seen').length}{@const here = group.parts.some((part) => mine.state(part) !== 'missing')}
    <section class="spine" data-corner style:--n={alone ? 3.5 : group.parts.length} {@attach follow('--open', () => (is ? 1 : 0), 'push', '')} aria-label={group.name}>
      <div class="art" data-grey={here ? undefined : ''}>{#if group.art}<img src={is ? (group.wide ?? group.art) : group.art} alt="" draggable="false" data-cover="out" />{:else if inside.back}<Blurred art={inside.back} />{:else}<Shade glow={inside.tint} />{/if}</div>
      <span class="dim"></span>
      <button type="button" data-hit aria-expanded={is} aria-label={group.name} onclick={() => { open = g; }}></button>
      <div class="foot"><Shade edge="bottom" words /></div>
      <div class="title" {@attach focus(() => !is, 'push')}><Text role="title" counts>{group.n}</Text>{#if (alone || inside.kind === 'comic')}<span class="name"><Text lines={1}>{group.name}</Text></span>{/if}</div>
      <div class="in" inert={!is} {@attach focus(() => is, 'push')}>
        <div class="veil"><Shade /></div>
        <div class="all">
          <div class="head"><Text role="long" as="h2">{group.name}</Text><Text quiet>{alone ? stateWords(inside, group.parts[0]!) : `${count(group.parts.length, inside.one, inside.many)}, ${here ? `${seen} ${inside.kind === 'album' ? 'heard' : inside.kind === 'comic' ? 'read' : 'seen'}` : 'not in your library'}`}</Text></div>
          {#if alone}<div class="one">{#if storyOf(inside, group.parts[0]!)}<Text as="p" role="read" long>{storyOf(inside, group.parts[0]!)}</Text>{/if}<Does {inside} part={group.parts[0]!} /></div>{:else if is || !many}<div class="list">{#each list.filter((one) => (alone ? one.i === g : one.g === g)) as place (place.part.id)}<div data-line={place.part.id}><Cell number={place.part.n} label={place.part.name} value={stateWords(inside, place.part)} onclick={() => up.open({ inside, list, at: place.i })} /></div>{/each}</div>{/if}
        </div>
      </div>
    </section>
  {/each}
</div>

<style>
  .shelf { display: flex; gap: var(--space-nest); height: 100svh; padding: var(--reach-blur) var(--space-edge) var(--space-edge); overflow: hidden; pointer-events: auto; }
  .spine { --open: 0; --corner: var(--radius); --side: var(--size-control); position: relative; flex: calc(1 + var(--open) * 7) 1 0; min-width: 0; overflow: hidden; background: var(--fill-quiet); } /* by hand: an open one is as wide as a good half of the shelf */
  .many { gap: var(--space-tight); }
  .many .spine { flex-grow: calc(1 + var(--open) * 13); --corner: var(--space-nest); } /* by hand: the same, with many beside it */
  .art { position: absolute; inset: 0; }
  .dim { position: absolute; inset: 0; background: var(--canvas); opacity: calc((1 - var(--open)) * var(--opacity-off)); pointer-events: none; }
  .title { position: absolute; inset: auto 0 var(--space-gap); display: grid; justify-items: center; gap: var(--space-nest); pointer-events: none; opacity: 0; visibility: hidden; }
  .name { order: -1; writing-mode: vertical-rl; rotate: 180deg; max-height: calc(1.5 * var(--size-panel)); }
  .foot { position: absolute; inset: 50% 0 0; pointer-events: none; opacity: calc(1 - var(--open)); }
  .one { display: grid; gap: var(--space-gap); padding-inline: var(--space-edge); min-width: min(var(--size-panel), 100vw - 2 * var(--space-edge)); }
  .phone .foot { display: none; }
  .in, .veil { position: absolute; inset: 0; }
  .in { opacity: 0; visibility: hidden; }
  .all { position: absolute; inset: 0; display: flex; flex-direction: column; gap: var(--space-gap); padding: var(--space-edge) 0 0; }
  .head { flex: none; display: grid; gap: var(--space-tight); padding-inline: var(--space-edge); white-space: nowrap; }
  .list { flex: 1; min-height: 0; min-width: min(var(--size-panel), 100vw - 2 * var(--space-edge)); overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none; padding: 0 var(--space-nest) var(--space-nest); }
  .phone { flex-direction: column; height: auto; min-height: 100svh; overflow: visible; }
  .phone .spine { flex: none; height: calc(var(--height-row) + var(--open) * (min(var(--n) * var(--height-row), 9 * var(--height-row)) + var(--size-control))); }
  .phone .title { inset: 0 auto 0 var(--space-gap); display: flex; align-items: center; }
  .phone .name { order: 1; writing-mode: initial; rotate: none; }
</style>
