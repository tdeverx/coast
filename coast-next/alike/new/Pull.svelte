<!-- 5. Every theme as its name, cut out of what you both saw of it, and pulled over to whoever likes it more. In the middle it is yours together. One that is picked shows its titles under it. -->
<script lang="ts">
  import { Avatar, Cutout, Empty, Page, Section, Stack, Text, screen } from '../../../coastal';
  import { pointed } from '../../../coastal/materials/pointed';
  import { useMotion } from '../../../coastal/materials/linked.svelte';
  import Of from '../Of.svelte';
  import { one, wideOf, type Pair } from '../taste.svelte';
  import Says from './Says.svelte';
  let { pair, part = false }: { pair: Pair; /** One part of a page, under a title of its own. */ part?: boolean } = $props();
  const { follow } = useMotion();
  /** by hand: the ten with the most behind them, so that all of them are on the page at once */
  const all = $derived(pair.themes.sort((a, b) => b.titles.length - a.titles.length).slice(0, 10).sort((a, b) => (part ? Math.abs(a.lean) - Math.abs(b.lean) : a.lean - b.lean))), most = $derived(Math.max(1, ...all.map(({ lean }) => Math.abs(lean))));
  const ours = $derived(all.toSorted((a, b) => b.you + b.them - Math.abs(b.lean) * 2 - a.you - a.them + Math.abs(a.lean) * 2)[0]);
  let near = $state<string>(), picked = $state<string>(), ready = $state(false);
  const shown = $derived(all.find(({ id }) => id === near)), open = $derived(all.find(({ id }) => id === picked) ?? ours);
  /** They begin in the middle and are pulled from there. */
  $effect(() => { const wait = setTimeout(() => { ready = true; }); return () => clearTimeout(wait); });
  const artOf = (titles: Pair['themes'][number]['titles']) => wideOf(titles.toSorted((a, b) => (b.stars.you ?? 0) + (b.stars[pair.who] ?? 0) - (a.stars.you ?? 0) - (a.stars[pair.who] ?? 0))[0]!);
  const side = (lean: number) => (Math.abs(lean) < 0.25 ? 'Both of you' : lean > 0 ? `More ${pair.who}` : 'More you');
</script>

{#snippet drawn()}<div class="pull" class:part>
  {#if !part}<Says big={shown ? shown.name : ours?.name ?? 'Too early to say'} id={shown?.id ?? 'all'} line={shown ? `${side(shown.lean)}. You give it ${one(shown.you)}, ${pair.who} ${one(shown.them)}` : ours ? `What you two share most. Left is more you, right is more ${pair.who}` : undefined} />{/if}
  {#if all.length}
    <div class="ends"><Avatar name="You" art={pair.you.art} /><Avatar name={pair.who} art={pair.face.art} /></div>
    <div class="themes">{#each all as { id, name, lean, titles } (id)}<div class="theme" {@attach follow('--at', () => (ready ? 50 + (lean / most) * 50 : 50), 'carry', '')} {@attach (node) => pointed(node, (is) => { if (is) near = id; else if (near === id) near = undefined; })}><Cutout large={!part || !screen.phone} text={name} art={artOf(titles)} aside={!!near && near !== id} onclick={() => { picked = id; }} /></div>{/each}</div>
  {:else}<div class="empty"><Empty icon="star" title={`You and ${pair.who} have ${pair.both.length} titles in common`} line="Two themes you both gave stars twice, and something can be pulled." /></div>{/if}
</div>{/snippet}
{#snippet named()}<Text role="title">{shown?.name ?? 'Tug of war'}</Text><Text quiet>{shown ? `${side(shown.lean)}. You give it ${one(shown.you)}, ${pair.who} ${one(shown.them)}` : `Left is more you, right is more ${pair.who}`}</Text>{/snippet}
{#snippet about()}
  {#if open}{#snippet says()}<Cutout text={open.name} art={artOf(open.titles)} /><Text quiet>{side(open.lean)}</Text>{/snippet}
    <Section title={open.name} {says} shown={open.id}>{#each open.titles as title (title.id)}{@const you = title.stars.you}{@const them = title.stars[pair.who]}<Of of={title} line={you === undefined ? `${pair.who} ${them}, new to you` : them === undefined ? `You ${you}, new to ${pair.who}` : `You ${you}, ${pair.who} ${them}`} />{/each}</Section>{/if}
{/snippet}
{#if part}<Stack gap="section"><Section title="Tug of war" says={named} list="whole">{@render drawn()}</Section>{@render about()}</Stack>{:else}<Page hero={drawn}>{@render about()}</Page>{/if}

<style>
  .pull { position: relative; display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-gap); min-height: var(--size-hero); padding: calc(3 * var(--space-edge) + 4 * var(--size-control)) var(--space-edge) 0; }
  .part { min-height: 0; padding: 0; }
  .ends { display: flex; justify-content: space-between; }
  .themes { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-nest); }
  /* Its own place in what is left of the line: all the way over, it ends where the page does. */
  .theme { --at: 50; position: relative; width: max-content; max-width: 100%; left: calc(var(--at) * 1%); translate: calc(var(--at) * -1%); }
  .empty { display: grid; place-items: center; }
</style>
