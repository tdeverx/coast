<!-- The whole show as one band of stills, and everyone standing on the episode they are at. What you have not seen yet is out of focus, and pointing at it only says who is there. -->
<script lang="ts">
  import { Avatar, Swap, Text } from './kit';
  import { nearScreen } from '../../coastal/materials/near';
  type Stop = { id: string; name: string; art: string; season: number; at: number }; type Who = { name: string; face?: string; at: number };
  let { all, who, you, onopen }: { all: Stop[]; who: Who[]; you: number; onopen: (id: string) => void } = $props();
  let on = $state<number>();
  const shown = $derived(on ?? you), stop = $derived(all[shown]!), here = $derived(who.filter(({ at }) => at === shown).map(({ name }) => name));
  const says = $derived(here.length ? `${here.length > 1 ? `${here.slice(0, -1).join(', ')} and ${here.at(-1)}` : here[0]!} ${here.length > 1 || here[0] === 'You' ? 'are' : 'is'} here` : `Season ${stop.season}, episode ${stop.at}`);
  let seen = $state(false); const near = (node: HTMLElement) => nearScreen(node, (is) => { if (is) seen = true; });
</script>
<div class="standing" role="presentation" onpointerleave={() => (on = undefined)} {@attach near}>
  <div class="band">{#each all as one, i (one.id)}{@const those = who.filter(({ at }) => at === i)}
    <button class:on={shown === i} class:far={i > you} class:first={i > 0 && all[i - 1]!.season !== one.season} aria-label={one.name} onpointerenter={() => (on = i)} onfocus={() => (on = i)} onclick={() => onopen(one.id)}>
      <span class="heads">{#each those as person, k (person.name)}<span class="head" class:me={person.name === 'You'} style:--k={k}><Avatar name={person.name} art={person.face} /></span>{/each}</span>
      <span class="slice" data-corner>{#if seen}<img src={one.art} alt="" draggable="false" />{/if}</span>
    </button>{/each}</div>
  <Swap id={String(shown)} what={{ name: shown > you ? `Season ${stop.season}, episode ${stop.at}` : stop.name, line: shown > you && !here.length ? 'Not seen yet' : says }}>{#snippet children({ name, line })}<Text>{name}</Text><Text role="small" quiet>{line}</Text>{/snippet}</Swap>
</div>
<style>
  .standing { display: grid; gap: var(--space-nest); width: calc(100vw - var(--space-edge) - max(var(--space-edge), var(--end, 0px))); padding-top: calc(var(--size-control) * 1.6); }
  .band { display: flex; gap: 3px; height: var(--size-card); }
  button { position: relative; flex: 1; min-width: 0; padding: 0; border: 0; background: none; color: inherit; cursor: pointer; transition: flex-grow 420ms cubic-bezier(.2,.8,.2,1); }
  button.first { margin-inline-start: var(--space-gap); } button.on { flex-grow: 9; }
  .slice { --corner: calc(var(--radius) / 2); --side: calc(var(--radius) * 1.5); position: absolute; inset: 0; overflow: hidden; background: var(--fill-quiet); }
  img { position: absolute; top: 0; left: 50%; translate: -50% 0; height: 100%; width: calc(var(--size-card) * 1.7778); max-width: none; object-fit: cover; transition: filter var(--motion), scale 500ms ease; } .far img { filter: blur(12px) brightness(.55); scale: 1.15; }
  .heads { position: absolute; z-index: 1; bottom: calc(100% - var(--size-control) * 0.36); left: 50%; }
  .head { position: absolute; left: 0; bottom: calc(var(--k) * var(--size-control) * 0.72); translate: -50% 0; border-radius: 50%; box-shadow: 0 0 0 3px var(--canvas); z-index: calc(9 - var(--k)); transition: scale var(--motion), bottom var(--motion); transform-origin: 50% 100%; }
  .me { box-shadow: 0 0 0 3px var(--ink); } .on .head { scale: 1.2; }
  @media (max-width: 700px) { .band { gap: 1px; } button.first { margin-inline-start: var(--space-tight); } button.on { flex-grow: 14; } }
</style>
