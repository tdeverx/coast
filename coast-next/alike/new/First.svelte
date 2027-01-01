<!-- 6. A year of what you both saw: yours over the line of months, theirs under it, and a thread from one to the other. The flatter the thread, the longer the other one took. -->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import { Avatar, Page, Section, Segmented, Text, screen } from '../../../coastal';
  import { pointed } from '../../../coastal/materials/pointed';
  import { resized } from '../../../coastal/materials/resized';
  import { useField, type Spot } from '../field.svelte';
  import { useFoot } from '../foot.svelte';
  import Of from '../Of.svelte';
  import { many, type Both, type Pair } from '../taste.svelte';
  import Says from './Says.svelte';
  let { pair, part = false }: { pair: Pair; /** One part of a page, under a title of its own. */ part?: boolean } = $props();
  let size = $state.raw({ w: 0, h: 0 }), at = $state<string>(), who = $state('all'), fresh = true;
  const field = useField();
  onDestroy(field.stop);
  const months = Array.from({ length: 12 }, (_, i) => new Date(2026, i, 1).toLocaleDateString('en-GB', { month: 'short' }));
  const gap = ({ days }: Both) => days[pair.who]! - days.you!;
  const all = $derived(pair.both.filter(({ kind }) => kind !== 'game').slice(0, screen.phone ? 12 : 22)), early = $derived(all.filter((one) => gap(one) < 0)), late = $derived(all.filter((one) => gap(one) > 0));
  const counts = (one: Both) => who === 'all' || (who === 'them' ? gap(one) < 0 : gap(one) > 0);
  /** What is over the year and under it on a page of its own, and the line of months in the middle of the rest. */
  const head = $derived(part ? 0 : screen.phone ? 180 : 200), across = (h: number) => head + (h - head - (part ? 0 : 92)) / 2;
  const spots = $derived.by(() => {
    const { w, h } = size, out = new Map<string, Spot>();
    if (!w) return out;
    const edge = part ? 0 : screen.phone ? 16 : 24, lead = screen.phone ? 52 : 56, middle = across(h), room = middle - head - 64, wide = screen.phone ? 30 : 48, high = wide * 1.5;
    // Everything on its own day. Where two would lie on each other the next goes further from the line.
    for (const side of ['you', 'them'] as const) {
      const ends: number[] = [];
      for (const one of all.toSorted((a, b) => a.days[side === 'you' ? 'you' : pair.who]! - b.days[side === 'you' ? 'you' : pair.who]!)) {
        const day = one.days[side === 'you' ? 'you' : pair.who]!, x = edge + lead + (day / 365) * (w - 2 * edge - lead - wide), rows = Math.max(1, Math.floor((room + 4) / (high + 4)));
        let row = ends.findIndex((end) => end <= x); if (row < 0) row = ends.length < rows ? ends.length : ends.indexOf(Math.min(...ends)); ends[row] = x + wide + 4;
        out.set(`${side} ${one.id}`, [x, side === 'you' ? middle - 64 - high - row * (high + 4) : middle + 64 + row * (high + 4), wide, high, 0, counts(one) ? 1 : 0.2]);
      }
    }
    return out;
  });
  const middle = $derived(size.h ? across(size.h) : 0);
  const thread = (id: string) => { const a = spots.get(`you ${id}`), b = spots.get(`them ${id}`); if (!a || !b) return ''; const x = a[0] + a[2] / 2, y = a[1] + a[3], to = b[0] + b[2] / 2, end = b[1]; return `M${x} ${y}C${x} ${middle} ${to} ${middle} ${to} ${end}`; };
  const one = $derived(all.find(({ id }) => id === at));
  const took = (days: number) => (days < 14 ? many(days, 'day') : days < 60 ? many(Math.round(days / 7), 'week') : many(Math.round(days / 30.5), 'month'));
  const tell = (title: Both) => (gap(title) ? `${gap(title) < 0 ? pair.who : 'You'} first, ${gap(title) < 0 ? 'you' : pair.who} ${took(Math.abs(gap(title)))} later` : 'On the same day');
  const longest = $derived(all.toSorted((a, b) => Math.abs(gap(b)) - Math.abs(gap(a)))), close = $derived(all.filter((title) => Math.abs(gap(title)) <= 14));
  const leads = $derived(early.length >= late.length);
  $effect(() => { if (!size.w) return; field.go(spots, (id) => all.findIndex((title) => id.endsWith(` ${title.id}`)) * 0.01, fresh ? new Map([...spots].map(([id, [x, y, w, h]]) => [id, [x, y + (id.startsWith('you') ? 60 : -60), w, h, 0, 0] as const])) : undefined); fresh = false; });
  // svelte-ignore state_referenced_locally (a part stays one)
  if (!part) useFoot(foot);
</script>

{#snippet foot()}<Segmented label="Who was first" options={[{ value: 'all', label: 'Everything' }, { value: 'you', label: 'You first' }, { value: 'them', label: `${pair.who} first` }]} value={who} onchange={(to) => { who = to; }} />{/snippet}
{#snippet drawn()}<div class="year" class:part class:some={!!at} {@attach (node) => resized(() => { size = { w: node.clientWidth, h: node.clientHeight }; }, node)}>
  {#if !part}<Says big={one ? one.name : leads ? `${pair.who} gets there first` : 'You get there first'} line={one ? tell(one) : `${Math.max(early.length, late.length)} of ${all.length} you both saw in 2026`} />{/if}
  <svg aria-hidden="true">{#each all as title (title.id)}{#if counts(title)}<path d={thread(title.id)} class:at={at === title.id} />{/if}{/each}</svg>
  <div class="months" style:top="{middle}px">{#each months as month (month)}<Text quiet>{screen.phone ? month[0] : month}</Text>{/each}</div>
  {#if size.w}{#each [['you', pair.you], ['them', pair.face]] as const as [side, face] (side)}<div class="who" style:top="{middle + (side === 'you' ? -1 : 1) * (screen.phone ? 86 : 100)}px"><Avatar name={face.name} art={face.art} /></div>{/each}{/if}
  {#each all as title (title.id)}{#each ['you', 'them'] as side (side)}<button type="button" aria-label={`${title.name}, ${side === 'you' ? 'you' : pair.who}. ${tell(title)}`} class:at={at === title.id} {@attach field.keep(`${side} ${title.id}`)} {@attach (node) => pointed(node, (is) => { if (is) at = title.id; else if (at === title.id) at = undefined; })} onclick={() => { at = title.id; }} onfocus={({ currentTarget }) => { if (currentTarget.matches(':focus-visible')) at = title.id; }}><span class="face" data-corner><img src={title.tall} alt="" draggable="false" /><i></i></span></button>{/each}{/each}
</div>{/snippet}
{#snippet named()}<Text role="title">{one ? one.name : leads ? `${pair.who} gets there first` : 'You get there first'}</Text><Text quiet>{one ? tell(one) : `${Math.max(early.length, late.length)} of ${all.length} you both saw in 2026`}</Text>{/snippet}
{#if part}<Section title="Who got there first" says={named} end={foot} list="whole">{@render drawn()}</Section>{:else}<Page hero={drawn}>
  {#if close.length}<Section title="At about the same time">{#each close as title (title.id)}<Of of={title} line={tell(title)} />{/each}</Section>{/if}
  <Section title="It took a while">{#each longest.slice(0, 8) as title (title.id)}<Of of={title} line={tell(title)} />{/each}</Section>
</Page>{/if}

<style>
  .year { position: relative; height: 100svh; overflow: hidden; }
  /* by hand: three rows of covers on either side of the months */
  .part { height: 600px; }
  .part .months { inset-inline: var(--size-control) 0; }
  .part .who { left: 0; }
  button { position: absolute; top: 0; left: 0; padding: 0; border: 0; background: none; cursor: pointer; container-type: size; opacity: 0; }
  button.at { z-index: 2; }
  /* by hand: a small cover has a smaller corner, by its own width */
  .face { --corner: clamp(var(--space-tight), 14cqmin, var(--radius)); --side: 100cqmin; position: absolute; inset: 0; overflow: hidden; background: var(--fill-quiet); }
  img { width: 100%; height: 100%; object-fit: cover; display: block; }
  i { position: absolute; inset: 0; transition: background var(--motion); }
  .some button:not(.at) i { background: var(--fill-shade); }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  path { fill: none; stroke: var(--fill-ahead); stroke-width: var(--size-line); }
  path.at { stroke: var(--ink); stroke-width: var(--size-thread); }
  .months { position: absolute; inset-inline: calc(var(--space-edge) + var(--size-control)) var(--space-edge); translate: 0 -50%; display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; text-align: center; }
  .who { position: absolute; left: var(--space-edge); translate: 0 -50%; }
</style>
