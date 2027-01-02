<!--
  11. In words. The page is one sentence about you, and every word in it that matters opens what is behind it.
  A part that is pointed at is said by the sentence itself, in full, so nothing has a label of its own. Pressed, it stays: then the whole sentence is about that.
-->
<script lang="ts">
  import { Cutout, Text, screen } from '../../../coastal';
  import Pic from '../../../coastal/graphs/Pic.svelte';
  import Scores from '../../../coastal/graphs/Scores.svelte';
  import Words from '../../../coastal/graphs/Words.svelte';
  import Years from '../../../coastal/graphs/Years.svelte';
  import { useAside } from '../../../coastal/graphs/aside.svelte';
  import { aside } from '../../../coastal/graphs/draw';
  import type { On } from '../../../coastal/graphs/forms';
  import { range } from '../../item-stats/lib/draw';
  import { useFoot } from '../foot';
  import Notes from '../lib/Notes.svelte';
  import Stand from '../lib/Stand.svelte';
  import { average, days, friends, items, kinds, lasted, months, most, picture, plays, starred, time, titles, years, type Play } from '../lib/data';
  import { tiled } from '../lib/lay';
  import { Button } from '../../../coastal';

  type Keep = { year?: number; month?: number; item?: number; kind?: string; genre?: string; slot?: number; stars?: number; who?: number };
  type By = keyof Keep;
  const of: Record<By, (one: Play) => string | number | undefined> = { year: ({ year }) => year, month: ({ month }) => month, item: ({ item }) => item, kind: ({ item }) => items[item]!.kind, genre: ({ item }) => items[item]!.genre, slot: ({ day, hour }) => day * 24 + hour, stars: ({ item }) => items[item]!.stars, who: ({ who }) => who };
  const only = (keep: Keep, but?: By) => { const all = (Object.entries(keep) as [By, unknown][]).filter(([by, is]) => is !== undefined && by !== but); return plays.filter((one) => all.every(([by, is]) => of[by](one) === is)); };

  type Word = 'year' | 'hours' | 'titles' | 'kind' | 'when' | 'genre' | 'stars' | 'who';
  let keep = $state.raw<Keep>({ year: 2026 }), open = $state<Word>('titles'), at = $state<number>();
  /** What a part of each drawing stands for. */
  const by = $derived<By>(({ year: 'year', hours: keep.year ? 'month' : 'year', titles: 'item', kind: 'kind', when: 'slot', genre: 'genre', stars: 'stars', who: 'who' } as const)[open]);
  const under = $derived(only(keep, by));
  const parts = $derived.by(() => {
    const all = most(under, of[by]);
    if (by === 'year') return years.flatMap((key) => all.filter((one) => one.key === key));
    if (by === 'month') return range(12).flatMap((key) => all.filter((one) => one.key === key));
    if (by === 'stars') return range(10).flatMap((i) => all.filter((one) => one.key === (i + 1) / 2));
    if (by === 'genre') return all.sort((a, b) => (a.key < b.key ? -1 : 1));
    return all;
  });
  const kept = $derived(parts.findIndex(({ key }) => key === keep[by])), held = $derived(kept < 0 || (by === 'year' && open === 'year' && kept >= 0) ? undefined : kept);
  const shown = $derived<Keep>(at !== undefined && parts[at] ? { ...keep, [by]: parts[at]!.key } : keep), now = $derived(only(shown));
  const press = (to: number | undefined) => { if (to === undefined || !parts[to]) return; const { key } = parts[to]!; keep = { ...keep, [by]: keep[by] === key ? undefined : key, ...(by === 'year' ? { month: undefined } : {}) }; at = undefined; };
  const go = (to: Word) => { at = undefined; open = to; };

  const spoken = ['midnight', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'noon'];
  const when = (slot: number) => { const day = days[Math.floor(slot / 24)]!, hour = slot % 24; return hour === 0 ? `${day}s at midnight` : hour === 12 ? `${day}s at noon` : `${day} ${hour < 6 ? 'nights' : hour < 12 ? 'mornings' : hour < 18 ? 'afternoons' : 'evenings'} at ${spoken[hour % 12 || 12]}`; };
  const short = (name: string) => (name.length > 30 ? `${name.slice(0, 28).trimEnd()}…` : name);
  /** What the sentence says, each word with the picture of what is behind it. */
  const says = $derived.by(() => {
    const top = <K extends string | number>(how: (one: Play) => K | undefined) => most(now, how)[0]?.key, kind = top(of.kind), genre = top(of.genre), slot = top(of.slot) as number, who = top(({ who }) => who), many = new Set(now.map(({ item }) => item)).size;
    const used: number[] = [], art = (all: Play[]) => { const one = picture(all, used) ?? picture(all); if (one) used.push(one.key); return one?.art; }, where = (how: By, is: unknown) => now.filter((one) => of[how](one) === is);
    return {
      year: { text: shown.year ? `${shown.month === undefined ? '' : `${months[shown.month]} `}${shown.year}` : 'eight years', art: art(now) },
      hours: { text: lasted(time(now)), art: art(now) },
      titles: { text: shown.item === undefined ? titles(many) : short(items[shown.item]!.name), art: art(now) },
      kind: { text: kinds.find(({ value }) => value === kind)!.many, art: art(where('kind', kind)) },
      genre: { text: String(genre).toLowerCase(), art: art(where('genre', genre)) },
      when: { text: when(slot), art: art(where('slot', slot)) },
      stars: { text: starred(average(now)), art: art(now.filter(({ item }) => items[item]!.stars >= 4)) ?? art(now) },
      who: who === undefined ? undefined : { text: friends[who]!.name, art: art(where('who', who)) },
    };
  });
  const art = $derived(says.year.art);
  /** The sentence never pushes what is under it about: it keeps the room of the most it had to say. */
  let high = $state(0), room = $state(0), was = 0;
  const keeps = (node: HTMLElement) => { const eye = new ResizeObserver(() => { if (innerWidth !== was) { was = innerWidth; room = 0; } high = node.offsetHeight; if (high > room) room = high; }); eye.observe(node); return () => eye.disconnect(); };
  const filtered = $derived(Object.entries(keep).some(([by, is]) => by !== 'year' && is !== undefined) || keep.year !== 2026);
  const names: Partial<Record<Word, string>> = { year: 'Every year', hours: 'The hours', titles: 'Every title', kind: 'What it was', when: 'When it was', genre: 'The genres', stars: 'Your stars', who: 'Who was there' };
  const back = useAside();
  useFoot(foot);
</script>

{#snippet word(which: Word)}{@const one = says[which]}{#if one}<span class="word" class:open={open === which}><Cutout large text={one.text} art={one.art} onclick={() => go(which)} /></span>{/if}{/snippet}
{#snippet plain(text: string)}<span class="plain">{text}</span>{/snippet}
{#snippet foot()}{#if filtered}<Button icon="close" label="All of 2026" onclick={() => { keep = { year: 2026 }; at = undefined; }} />{/if}{/snippet}

{#snippet bars({ h, box, phone, tokens }: On, on?: number)}
  {@const top = Math.max(...parts.map(({ min }) => min))}{@const gap = phone ? tokens.tight : tokens.nest}{@const foot = tokens.edge}{@const w = (box.w - gap * (parts.length - 1)) / parts.length}
  {#each parts as { key, min }, i (key)}
    {@const mine = most(under.filter((one) => of[by](one) === key), ({ item }) => item)}{@const first = mine.slice(0, 5)}{@const all = (min / top) * (h - foot)}{@const x = box.x + i * (w + gap)}
    {@const tops = first.reduce<number[]>((sum, one) => [...sum, (sum.at(-1) ?? 0) + one.min], [])}{@const whole = tops.at(-1)!}
    <button class="bar comes" tabindex="-1" aria-hidden="true" {@attach back(() => aside(on, i))} data-corner data-at={i} style:left="{x}px" style:bottom="{foot}px" style:width="{w}px" style:height="{all}px" style:--side="{Math.min(w, all)}px" style:--n={i / parts.length}>{#each first as one (one.key)}<img src={w > 150 ? (items[one.key]!.wide ?? items[one.key]!.art) : items[one.key]!.art} alt="" draggable="false" style:height="{(one.min / whole) * 100}%" />{/each}</button>
    <Words x={x + w / 2} y={h - foot / 2} middle text={by === 'month' ? months[Number(key)]!.slice(0, phone ? 1 : 3) : String(key).slice(phone ? 2 : 0)} role="small" n={i / parts.length} aside={aside(on, i)} />
  {/each}
{/snippet}
{#snippet wall({ h, box, phone, tokens }: On, on?: number)}
  {@const gap = tokens.tight / 2}
  {#each tiled(parts.map(({ min }) => min), { x: box.x, y: 0, w: box.w, h }) as { x, y, w, h: high }, i (parts[i]!.key)}{@const one = items[Number(parts[i]!.key)]!}<Pic art={w > high * 1.2 && one.wide ? one.wide : one.art} x={x + gap} y={y + gap} w={Math.max(1, w - 2 * gap)} h={Math.max(1, high - 2 * gap)} corner={Math.min(w, high) < 60 || phone ? tokens.tight : tokens.nest} at={i} n={i / parts.length} aside={aside(on, i)} />{/each}
{/snippet}
{#snippet split({ h, box, phone, tokens }: On, on?: number)}
  {@const all = time(under)}{@const gap = tokens.tight}{@const least = phone ? 0 : 28}{@const free = (phone ? h : box.w) - gap * (parts.length - 1) - least * parts.length}
  {#each parts as { key, min }, i (key)}
    {@const long = least + (min / all) * free}{@const from = parts.slice(0, i).reduce((sum, one) => sum + least + (one.min / all) * free + gap, 0)}{@const one = picture(under.filter((one) => of.kind(one) === key))}{@const label = kinds.find(({ value }) => value === key)!.label}
    {@const fits = phone ? long > 30 : long > label.length * 13 + 40}
    <Pic art={one?.art} x={phone ? box.x : box.x + from} y={phone ? from : 0} w={phone ? box.w : long} h={phone ? long : h} at={i} n={i / parts.length} dim={fits ? (phone ? 'words' : 'bottom') : undefined} aside={aside(on, i)} />
    {#if fits}<Words x={phone ? box.x + box.w / 2 : box.x + from + long / 2} y={phone ? from + long / 2 : h - tokens.edge - 6} middle text={label} role="title" n={i / parts.length} aside={aside(on, i)} />{/if}
  {/each}
{/snippet}
{#snippet week({ h, box, phone, tokens }: On, on?: number)}
  {@const side = phone ? 20 : 48}{@const foot = tokens.edge}{@const across = (box.w - side) / 24}{@const down = (h - foot) / 7}{@const top = Math.max(...parts.map(({ min }) => min))}{@const most = Math.min(across, down) * 0.56}
  {@const dot = (key: number, min: number) => ({ cx: box.x + side + ((key % 24) + 0.5) * across, cy: (Math.floor(key / 24) + 0.5) * down, r: Math.max(1.5, most * Math.sqrt(min / top)) })}
  <svg class="shapes comes" aria-hidden="true">
    <clipPath id="week-all">{#each parts as { key, min } (key)}<circle {...dot(Number(key), min)} />{/each}</clipPath>
    <g class="all" class:far={on !== undefined}><image href={art} x={box.x + side} y="0" width={box.w - side} height={h - foot} preserveAspectRatio="xMidYMid slice" clip-path="url(#week-all)" /></g>
    {#if on !== undefined && parts[on]}{@const one = dot(Number(parts[on].key), parts[on].min)}<clipPath id="week-one"><circle {...one} r={Math.max(one.r, 6)} /></clipPath><image href={art} x={box.x + side} y="0" width={box.w - side} height={h - foot} preserveAspectRatio="xMidYMid slice" clip-path="url(#week-one)" /><circle class="round" {...one} r={Math.max(one.r, 6) + 3} />{/if}
    {#each parts as { key }, i (key)}<rect class="hit" data-at={i} x={box.x + side + (Number(key) % 24) * across} y={Math.floor(Number(key) / 24) * down} width={across} height={down} />{/each}
  </svg>
  {#each days as day, i (day)}<Words x={box.x + side / 2 - (phone ? 4 : 8)} y={(i + 0.5) * down} middle text={day.slice(0, phone ? 1 : 3)} role="small" />{/each}
  {#each range(phone ? 4 : 8) as i (i)}{@const hour = i * (phone ? 6 : 3)}<Words x={box.x + side + (hour + 0.5) * across} y={h - foot / 2} middle text={String(hour).padStart(2, '0')} role="small" />{/each}
{/snippet}
{#snippet named({ h, box, phone }: On, on?: number)}
  {@const top = Math.max(...parts.map(({ min }) => min))}{@const least = phone ? 13 : 18}{@const size = (min: number, most: number) => least + most * Math.pow(min / top, 0.7)}
  {@const fits = (most: number) => { let x = 0, line = 0, high = 0; for (const { key, min } of parts) { const own = size(min, most), w = own * String(key).length * 0.62 + 20; if (w > box.w) return false; if (x + w > box.w) { high += line; x = 0; line = 0; } x += w; line = Math.max(line, own * 1.16); } return high + line <= h; }}
  {@const most = range(110).map((i) => 220 - i * 2).find(fits) ?? 10}
  <div class="named" style:left="{box.x}px" style:width="{box.w}px" style:height="{h}px">{#each parts as { key, min }, i (key)}<span class="comes" {@attach back(() => aside(on, i))} data-at={i} style:--n={i / parts.length} style:font-size="{size(min, most)}px" style:background-image="url({JSON.stringify(picture(under.filter((one) => of.genre(one) === key))!.art)})">{key}</span>{/each}</div>
{/snippet}
{#snippet piles({ h, box, phone, tokens }: On, on?: number)}
  {@const foot = tokens.edge}{@const across = box.w / 10}{@const w = Math.min(across - (phone ? 2 : tokens.gap), (h - foot) * 0.3)}{@const high = w * 1.4}{@const each = parts.map(({ key }) => most(under.filter((one) => of.stars(one) === key), ({ item }) => item))}{@const step = Math.min(w * 0.3, (h - foot - high) / Math.max(1, ...each.map((all) => all.length - 1)))}
  {#each range(10) as s (s)}<Words x={box.x + (s + 0.5) * across} y={h - foot / 2} middle text={String((s + 1) / 2)} role="small" />{/each}
  {#each parts as { key }, i (key)}{@const x = box.x + (Number(key) * 2 - 0.5) * across - w / 2}
    {#each each[i]!.toReversed() as one, j (one.key)}<Pic art={items[one.key]!.art} x={x + ((one.key * 7) % 5) - 2} y={h - foot - high - (each[i]!.length - 1 - j) * step} {w} h={high} corner={phone ? tokens.tight : tokens.nest} at={i} n={(each[i]!.length - j) / 60} />{/each}<span class="over" class:shaded={aside(on, i)} style:left="{x - 4}px" style:width="{w + 8}px" style:height="{h - foot}px"></span>
  {/each}
{/snippet}

<div class="page">
  <div class="sentence" style:min-height="{room}px" aria-live="polite"><h1 {@attach keeps}>
    {@render plain('In')} {@render word('year')} {@render plain('you spent')} {@render word('hours')} {@render plain('on')} {@render word('titles')}{#if !says.titles.text.endsWith('…')}{@render plain('.')}{/if}
    {#if shown.item === undefined}{@render plain(keep.kind || shown.kind ? 'Only' : 'Mostly')} {@render word('kind')}{@render plain(',')} {@render plain(shown.genre ? 'only' : 'mostly')} {@render word('genre')}{@render plain(',')} {@render plain(shown.slot === undefined ? 'mostly on' : 'only on')}{:else}{@render plain('Mostly on')}{/if} {@render word('when')}{@render plain('.')}
    {@render plain('You gave')} {@render word('stars')}{#if shown.item === undefined && shown.stars === undefined}{' '}{@render plain('on average')}{/if}{@render plain(', and')} {#if says.who}{@render word('who')} {@render plain(shown.who === undefined ? 'was there the most.' : 'was there.')}{:else}{@render plain('nobody else was there.')}{/if}
  </h1></div>
  <div class="under" class:phone={screen.phone}>{#key `${open} ${by}`}<Stand label="{names[open]}, {says.hours.text}" bind:at count={parts.length} onpick={press}>{#snippet children(on)}{@const lit = on.at ?? held}
    {#if open === 'year'}<Years on={{ ...on, at: lit }} form={{ as: 'years', says: { big: '', line: '' }, parts: parts.map(({ key }) => ({ big: '', line: '', text: String(key), art: picture(under.filter(({ year }) => year === key))?.art })) }} />
    {:else if open === 'hours'}{@render bars(on, lit)}{:else if open === 'titles'}{@render wall(on, lit)}{:else if open === 'kind'}{@render split(on, lit)}{:else if open === 'when'}{@render week(on, lit)}
    {:else if open === 'genre'}{@render named(on, lit)}
    {:else if open === 'stars'}{@render piles(on, lit)}
    {:else}<Scores on={{ ...on, at: lit }} form={{ as: 'scores', says: { big: '', line: '' }, parts: parts.slice(0, 6).map(({ key, min }) => ({ big: '', line: '', who: friends[Number(key)]!, much: `${Math.round(min / 60)}` })) }} />{/if}
  {/snippet}</Stand>{/key}</div>
  <Notes flows needs="Needs nothing new. Games from Steam only count in the hours and titles of all time, since Steam keeps no days." widget="As a widget: the sentence alone, or one word and what it opens." />
</div>

<style>
  .page { pointer-events: auto; display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-gap); min-height: 100svh; box-sizing: border-box; align-content: start; padding: calc(2 * var(--space-edge) + var(--size-control)) 0 calc(2 * var(--space-edge)); }
  .page > :global(.notes) { margin-inline: var(--space-edge); }
  .sentence { margin-inline: var(--space-edge); }
  h1 { margin: 0; font: var(--text-hero); line-height: 1.32; letter-spacing: var(--tracking-tight); } /* by hand: as high as a large `Cutout`, so plain and cut words share their lines */
  .plain { position: relative; top: -0.1em; opacity: var(--opacity-off); } /* by hand: on the foot of the cut words */
  .word { white-space: normal; }
  .open { border-bottom: var(--size-thread) solid var(--ink); }
  .under { height: calc(100svh - 620px); min-height: 400px; }
  .under.phone { min-height: 420px; }
  .bar { position: absolute; display: flex; flex-direction: column; overflow: hidden; padding: 0; border: 0; background: var(--fill-quiet); --corner: var(--space-nest); }
  .bar img { display: block; width: 100%; object-fit: cover; object-position: 50% 30%; }
  .named { position: absolute; display: flex; flex-wrap: wrap; align-items: baseline; align-content: space-evenly; justify-content: space-between; column-gap: var(--space-gap); }
  .named span { font: var(--text-hero-long); letter-spacing: var(--tracking-tight); color: color-mix(in srgb, var(--ink) 30%, transparent); background: center / cover; background-clip: text; -webkit-background-clip: text; } /* by hand: as much ink over the picture as a `Cutout` has */
  .word :global(.leads:not(:last-child)) { margin-inline-end: 0.1em; } /* by hand: the rest of a space */
  /* Over a whole pile, since covers that lie on each other would shine through one another. */
  .over { position: absolute; top: 0; background: var(--fill-shade); opacity: 0; pointer-events: none; transition: opacity var(--motion); }
  .shaded { opacity: 1; }
  .all { transition: opacity var(--motion); }
  .all.far { opacity: var(--opacity-off); }
  .round { fill: none; stroke: var(--ink); stroke-width: var(--size-line); }
</style>
