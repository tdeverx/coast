<!-- 1. Everything of a year is there once, as its cover. Another question, and the same covers go to where they answer it. -->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import { Avatar, Page, Segmented, Stack, Swap, Text, screen } from '../../../coastal';
  import { resized } from '../../../coastal/materials/resized';
  import { pointed } from '../../../coastal/materials/pointed';
  import { clock, friends, hours, kindNames, long, titles, watches, dateOf, written, you, type Title } from '../data';
  import { useField } from '../field.svelte';
  import { useFoot } from '../foot';
  import Says from './Says.svelte';
  import { byDay, byFriend, byGenre, byHour, byStars, byTime, type Laid } from './lay';

  const ways = [{ value: 'time', label: 'Time' }, { value: 'stars', label: 'Stars' }, { value: 'hours', label: 'Hours' }, { value: 'year', label: 'Year' }, { value: 'genres', label: 'Genres' }, { value: 'friends', label: 'Friends' }];
  let way = $state('time'), at = $state<Title>(), size = $state.raw({ w: 0, h: 0 }), fresh = true;
  const field = useField();
  onDestroy(field.stop);
  const faces = new Map(friends.map(({ name, art }) => [name, art]));
  const laid = $derived.by((): Laid => {
    const { w, h } = size;
    if (!w) return { spots: new Map(), labels: [] };
    const edge = screen.phone ? 16 : 24, top = screen.phone ? 172 : 196, box = { x: edge, y: top, w: w - 2 * edge, h: h - top - 92 }, gap = screen.phone ? 4 : 8;
    if (way === 'time') return byTime(titles, { ...box, x: box.x - gap / 2, w: box.w + gap }, gap);
    if (way === 'stars') return byStars(titles, box, 4);
    if (way === 'hours') return byHour(titles, screen.phone ? box : { ...box, y: 84, h: h - 184 }, 4);
    if (way === 'year') return byDay(titles, box, 4, screen.phone);
    if (way === 'genres') return byGenre(titles, box);
    return byFriend(titles, box, 4, faces, you.art);
  });
  const average = titles.reduce((n, { stars }) => n + stars, 0) / titles.length;
  const all: Record<string, [string, string]> = { time: [`${Math.round(hours)} hours`, `${titles.length} titles this year`], stars: [average.toFixed(1), 'Your stars, on average'], hours: ['21:00', 'When most of it begins'], year: ['October', 'Your fullest month'], genres: ['Mystery', 'What you spent the most time on'], friends: ['Mira', 'Who you watched with most'] };
  // Read from the same covers, never made up beside them.
  const top = <K extends string | number>(of: (title: Title) => K | undefined) => { const sums = new Map<K, number>(); for (const title of titles) { const key = of(title); if (key !== undefined && key !== '') sums.set(key, (sums.get(key) ?? 0) + title.hours); } return [...sums].sort((a, b) => b[1] - a[1])[0]!; };
  all.hours![0] = clock(top(({ hour }) => Math.floor((hour + 24) % 24))[0]);
  const months = Array<number>(12).fill(0); for (const { day, minutes } of watches) months[dateOf(day).getMonth()]! += minutes / 60;
  const fullest = months.indexOf(Math.max(...months)); all.year = [written(fullest * 30.5 + 10, { month: 'long' }), `${Math.round(months[fullest]!)} hours, your fullest month`];
  all.genres = [top(({ genre }) => genre)[0], `${Math.round(top(({ genre }) => genre)[1])} hours, more than anything else`];
  all.friends = [top(({ friend }) => friend || undefined)[0], `${Math.round(top(({ friend }) => friend || undefined)[1])} hours together`];
  const about = ({ kind, hours, stars, hour, day, times, genre, friend }: Title) => [kindNames[kind], way === 'stars' ? `${stars} stars` : way === 'hours' ? `around ${clock(hour)}` : way === 'year' ? written(day, { day: 'numeric', month: 'long' }) : way === 'genres' ? genre : way === 'friends' ? (friend ? `with ${friend}` : 'on your own') : times > 1 ? `${times} times` : '', long(hours * 60)].filter(Boolean).join(', ');
  const order = [...titles].sort((a, b) => b.hours - a.hours).map(({ id }) => id);
  $effect(() => {
    if (!size.w) return;
    const { spots } = laid;
    // They come out of the middle the first time. After that each leaves from where it is.
    field.go(spots, (id) => order.indexOf(id) * 0.006, fresh ? new Map([...spots].map(([id, [x, y, w, h]]) => [id, [x + w / 2, y + h / 2 + 60, w * 0.4, h * 0.4, 0, 0] as const])) : undefined);
    fresh = false;
  });
  const turn = (to: string) => { at = undefined; way = to; };
  useFoot(foot);
</script>

{#snippet foot()}<Segmented label="Sorted by" options={ways} value={way} onchange={turn} />{/snippet}
{#snippet all_()}<div class="covers" class:some={!!at} {@attach (node) => resized(() => { size = { w: node.clientWidth, h: node.clientHeight }; }, node)}>
  <Says big={at ? at.name : all[way]![0]} line={at ? about(at) : all[way]![1]} />
  {#each titles as title (title.id)}{@const spot = laid.spots.get(title.id)}
    <button type="button" aria-label={`${title.name}, ${about(title)}`} class:at={at === title} style:z-index={at === title ? 100 : 72 - order.indexOf(title.id)} {@attach field.keep(title.id)} {@attach (node) => pointed(node, (is) => { if (is) at = title; else if (at === title) at = undefined; })} onclick={() => { at = title; }} onfocus={({ currentTarget }) => { if (currentTarget.matches(':focus-visible')) at = title; }}>
      <span class="face" data-corner><img src={spot && spot[2] > spot[3] ? title.wide : title.tall} alt="" draggable="false" /><i></i></span>
    </button>
  {/each}
  <Swap id={way + size.w} what={laid.labels}>{#snippet children(labels)}<div class="labels">{#each labels as { id, x, y, text, line, art, middle } (id)}
    <div class="label" class:middle style:left="{x}px" style:top="{y}px">{#if art}<Avatar name={text ?? ''} {art} />{/if}<Stack across gap="tight">{#if text}<Text>{text}</Text>{/if}{#if line}<Text quiet>{line}</Text>{/if}</Stack></div>
  {/each}</div>{/snippet}</Swap>
</div>{/snippet}
<Page hero={all_} />

<style>
  .covers { position: relative; height: 100svh; overflow: hidden; }
  button { position: absolute; top: 0; left: 0; padding: 0; border: 0; background: none; cursor: pointer; container-type: size; opacity: 0; }
  .face { --corner: clamp(var(--space-tight), 14cqmin, var(--radius)); --side: 100cqmin; position: absolute; inset: 0; overflow: hidden; background: var(--fill-quiet); transition: background var(--motion); }
  img { width: 100%; height: 100%; object-fit: cover; display: block; }
  i { position: absolute; inset: 0; transition: background var(--motion); }
  .some button:not(.at) i { background: var(--fill-shade); }
  .labels { position: absolute; inset: 0; }
  .label { z-index: 101; position: absolute; display: grid; gap: var(--space-tight); justify-items: start; white-space: nowrap; }
  .middle { translate: -50%; justify-items: center; }
</style>
