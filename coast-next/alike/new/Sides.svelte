<!-- 1. Everything the two of you have seen is there once, as its cover: on your side, on theirs, or in the middle. Another question, and the same covers go to where they answer it. -->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import { Avatar, Page, Segmented, Stack, Swap, Text, screen } from '../../../coastal';
  import { pointed } from '../../../coastal/materials/pointed';
  import { resized } from '../../../coastal/materials/resized';
  import { useField } from '../field.svelte';
  import { useFoot } from '../foot.svelte';
  import { many, said5, type Pair, type Title } from '../taste.svelte';
  import { byKind, bySide, byStars, type Laid } from './lay';
  import Says from './Says.svelte';
  let { pair }: { pair: Pair } = $props();

  const ways = [{ value: 'seen', label: 'Seen' }, { value: 'stars', label: 'Stars' }, { value: 'kinds', label: 'Kinds' }];
  let way = $state('seen'), at = $state<Title>(), size = $state.raw({ w: 0, h: 0 }), fresh = true;
  const field = useField();
  onDestroy(field.stop);
  const all = $derived([...pair.both, ...pair.onlyYou, ...pair.onlyThem]);
  const laid = $derived.by((): Laid => {
    const { w, h } = size;
    if (!w) return { spots: new Map(), labels: [] };
    const edge = screen.phone ? 16 : 24, top = screen.phone ? 172 : 196, box = { x: edge, y: top, w: w - 2 * edge, h: h - top - 92 };
    return way === 'seen' ? bySide(pair, box, screen.phone) : way === 'stars' ? byStars(pair, box, screen.phone) : byKind(pair, box, screen.phone);
  });
  const both = $derived(pair.both.length), loved = $derived(pair.both.filter(({ you, them }) => you >= 4.5 && them >= 4.5).length), same = $derived(pair.both.filter(({ apart }) => apart <= 0.5).length);
  const kind = $derived([...Map.groupBy(pair.both, ({ genre }) => genre)].sort((a, b) => b[1].length - a[1].length)[0]);
  const top = $derived<[string, string]>(way === 'seen' ? [`${both} in common`, `${pair.onlyYou.length} only you, ${pair.onlyThem.length} only ${pair.who}`] : way === 'stars' ? [pair.alike === undefined ? many(both, 'title') : `${pair.alike}% alike`, pair.alike === undefined ? 'Five you both gave stars, and Coast can say how alike you are' : `${same} of ${both} within half a star, ${loved} you both love`] : [kind?.[0] ?? 'Nothing yet', `What you share the most of: ${many(kind?.[1].length ?? 0, 'title')}`]);
  const about = ({ stars }: Title) => { const you = stars.you, them = stars[pair.who]; return you !== undefined && them !== undefined ? `You gave it ${said5(you)}, ${pair.who} ${them}` : you !== undefined ? `You gave it ${said5(you)}, new to ${pair.who}` : `${pair.who} gave it ${said5(them!)}, new to you`; };
  const order = $derived(new Map(all.map(({ id }, i) => [id, i])));
  $effect(() => {
    if (!size.w) return;
    const { spots } = laid;
    // The first time each comes from the side of whoever has seen it.
    field.go(spots, (id) => order.get(id)! * 0.006, fresh ? new Map([...spots].map(([id, [x, y, w, h]]) => { const { stars } = all.find((title) => title.id === id)!, side = stars.you === undefined ? 1 : stars[pair.who] === undefined ? -1 : 0; return [id, [x + side * size.w * 0.3, y + (side ? 0 : 60), w, h, 0, 0] as const]; })) : undefined);
    fresh = false;
  });
  useFoot(foot);
</script>

{#snippet foot()}<Segmented label="Sorted by" options={ways} value={way} onchange={(to) => { at = undefined; way = to; }} />{/snippet}
{#snippet hero()}<div class="sides" class:some={!!at} {@attach (node) => resized(() => { size = { w: node.clientWidth, h: node.clientHeight }; }, node)}>
  <Says big={at ? at.name : top[0]} line={at ? about(at) : top[1]} />
  <Swap id={`${way} ${size.w}`} what={laid}>{#snippet children({ labels, line })}<div class="labels">
    {#if line}<svg aria-hidden="true"><line x1={line[0]} y1={line[1]} x2={line[2]} y2={line[3]} /></svg>{/if}
    {#each labels as { id, x, y, text, line, who, to = 'left' } (id)}<div class="label" data-to={to} style:left="{x}px" style:top="{y}px"><Stack across gap="nest">{#if who}<Avatar name={who === 'you' ? 'You' : pair.who} art={who === 'you' ? pair.you.art : pair.face.art} />{/if}{#if text}<Stack gap="tight"><Text>{text}</Text>{#if line}<Text quiet>{line}</Text>{/if}</Stack>{/if}</Stack></div>{/each}
  </div>{/snippet}</Swap>
  {#each all as title (title.id)}{@const spot = laid.spots.get(title.id)}
    <button type="button" aria-label={`${title.name}. ${about(title)}`} class:at={at === title} disabled={!spot?.[5]} style:z-index={at === title ? 100 : 90 - order.get(title.id)!} {@attach field.keep(title.id)} {@attach (node) => pointed(node, (is) => { if (is) at = title; else if (at === title) at = undefined; })} onclick={() => { at = title; }} onfocus={({ currentTarget }) => { if (currentTarget.matches(':focus-visible')) at = title; }} onblur={() => { if (at === title) at = undefined; }}><span class="face" data-corner><img src={title.tall} alt="" draggable="false" /><i></i></span></button>
  {/each}
</div>{/snippet}
<Page {hero} />

<style>
  .sides { position: relative; height: 100svh; overflow: hidden; }
  button { position: absolute; top: 0; left: 0; padding: 0; border: 0; background: none; cursor: pointer; container-type: size; opacity: 0; }
  button:disabled { pointer-events: none; }
  /* by hand: a small cover has a smaller corner, by its own width */
  .face { --corner: clamp(var(--space-tight), 14cqmin, var(--radius)); --side: 100cqmin; position: absolute; inset: 0; overflow: hidden; background: var(--fill-quiet); }
  img { width: 100%; height: 100%; object-fit: cover; display: block; }
  i { position: absolute; inset: 0; transition: background var(--motion); }
  .some button:not(.at) i { background: var(--fill-shade); }
  .labels, svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  line { stroke: var(--fill-ahead); stroke-width: var(--size-thread); stroke-linecap: round; }
  .label { position: absolute; width: max-content; white-space: nowrap; }
  .label[data-to='middle'] { translate: -50%; text-align: center; }
  .label[data-to='right'] { translate: -100%; text-align: right; }
</style>
