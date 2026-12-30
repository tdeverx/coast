<!-- 5. The year as its end credits. They roll by themselves until a hand takes over. Everything in them is something Coast knows. -->
<script lang="ts">
  import { onDestroy, onMount, untrack } from 'svelte';
  import { Button, Cutout, Heads, Page, Segmented, Shade, Stack, Swap, Text, scheme } from '../../../coastal';
  import { useLink } from '../../../coastal/materials/linked.svelte';
  import { TODAY, clock, dateOf, faceOf, long, onDay, watches, written, you, type Title } from '../data';
  import { useFoot } from '../foot';

  type Line = { name: string; line?: string; title?: Title };
  type Part = { role: string; lines: Line[]; faces?: string[] };
  const link = useLink();
  let of = $state('year'), rolls = $state(true), at = $state<Title>(), passes = $state<Title>();
  const spans = { month: { from: 334, name: 'December' }, season: { from: 243, name: 'Autumn' }, year: { from: 0, name: '2026' } } as const;
  const span = $derived(spans[of as keyof typeof spans]);
  const parts = $derived.by((): Part[] => {
    const own = watches.filter(({ day }) => day >= span.from), sums = new Map<Title, { minutes: number; times: number }>();
    for (const { title, minutes } of own) { const one = sums.get(title) ?? { minutes: 0, times: 0 }; one.minutes += minutes; one.times += 1; sums.set(title, one); }
    const all = [...sums].sort((a, b) => b[1].minutes - a[1].minutes), of_ = (...kinds: string[]) => all.filter(([{ kind }]) => kinds.includes(kind));
    const lines = (from: typeof all, many: number, line: (title: Title, sum: { minutes: number; times: number }) => string | undefined): Line[] => from.slice(0, many).map(([title, sum]) => ({ name: title.name, line: line(title, sum), title }));
    const perDay = new Map<number, typeof own>(); for (const watch of own) perDay.set(watch.day, [...(perDay.get(watch.day) ?? []), watch]);
    const longest = [...perDay].sort((a, b) => b[1].reduce((n, { minutes }) => n + minutes, 0) - a[1].reduce((n, { minutes }) => n + minutes, 0))[0]!;
    let run = 0, best = 0, ends = 0; for (let day = span.from; day < TODAY; day += 1) { run = perDay.has(day) ? run + 1 : 0; if (run > best) { best = run; ends = day; } }
    const latest = [...own].sort((a, b) => b.hour - a.hour)[0]!, weekdays = Array<number>(7).fill(0); for (const { day } of own) weekdays[dateOf(day).getDay()]! += 1;
    const favourite = weekdays.indexOf(Math.max(...weekdays)), hourly = Array<number>(24).fill(0); for (const { hour } of own) hourly[((Math.floor(hour) % 24) + 24) % 24]! += 1;
    const company = new Map<string, number>(); for (const [{ friend }, { minutes }] of all) if (friend) company.set(friend, (company.get(friend) ?? 0) + minutes);
    const thanks = [...company].sort((a, b) => b[1] - a[1]), soon = Array.from({ length: 40 }, (_, i) => TODAY + 1 + i).flatMap((day) => onDay(day).map((on) => ({ ...on, day }))).filter((on, i, them) => them.findIndex(({ title }) => title === on.title) === i).slice(0, 5);
    const found: Part[] = [
      { role: 'Starring', lines: lines(of_('show', 'movie'), 5, (_, { minutes }) => long(minutes)) },
      { role: 'Also appearing', lines: lines(of_('show', 'movie').slice(5), 6, () => undefined) },
      { role: 'Music by', lines: lines(of_('music'), 3, (_, { times }) => `${times} plays`) },
      { role: 'Based on the books', lines: lines(of_('book'), 3, (_, { minutes }) => long(minutes)) },
      { role: 'Controls held by', lines: lines(of_('game'), 2, (_, { minutes }) => long(minutes)) },
      { role: 'Filmed on', lines: [{ name: `${dateOf(4 + favourite - dateOf(4).getDay() + 7).toLocaleDateString('en-GB', { weekday: 'long' })}s`, line: `mostly around ${clock(hourly.indexOf(Math.max(...hourly)))}` }] },
      { role: 'Stunts', lines: [{ name: long(longest[1].reduce((n, { minutes }) => n + minutes, 0)), line: `in one day, ${written(longest[0], { day: 'numeric', month: 'long' })}`, title: longest[1][0]!.title }] },
      { role: 'Night shoots', lines: [{ name: latest.title.name, line: `began at ${clock(latest.hour)}`, title: latest.title }] },
      { role: 'Continuity', lines: [{ name: `${best} days in a row`, line: `until ${written(ends, { day: 'numeric', month: 'long' })}` }] },
      { role: 'The critics', lines: all.map(([title]) => title).filter(({ stars }) => stars >= 5).slice(0, 4).map((title) => ({ name: title.name, line: '5 stars', title })) },
      { role: 'With thanks to', faces: thanks.map(([name]) => name), lines: thanks.slice(0, 5).map(([name, minutes]) => ({ name, line: long(minutes) })) },
      { role: 'Returning in 2027', lines: soon.map(({ title, day }) => ({ name: title.name, line: written(day, { day: 'numeric', month: 'long' }), title })) },
    ];
    return found.filter(({ lines }) => lines.length);
  });
  const hero = $derived(parts[0]!.lines[0]!.title!), shown = $derived(at ?? passes ?? hero);
  let list = $state<HTMLElement>(), stop = () => {}, left = 0;
  /** What the picture is of: the last title that came past the middle. */
  const read = () => { let found: Title | undefined; for (const node of list?.querySelectorAll<HTMLElement>('[data-title]') ?? []) { if (node.getBoundingClientRect().top > innerHeight * 0.6) break; const [part, line] = node.dataset.title!.split(' ').map(Number); found = parts[part!]?.lines[line!]?.title; } passes = found; };
  /** by hand: px in a second, as fast as one reads */
  const PACE = 46;
  $effect(() => {
    void of;
    if (!rolls || link.still) return;
    const page = document.scrollingElement as HTMLElement; left = 0;
    stop = link.glide((dt) => { left += Math.min(dt, 0.1) * PACE; const by = Math.floor(left); if (by) { left -= by; page.scrollTop += by; link.moved([page]); } if (page.scrollTop + page.clientHeight >= page.scrollHeight - 1) { rolls = false; return false; } return true; });
    return () => stop();
  });
  const takes = () => { if (rolls) rolls = false; };
  // Credits are part of the film, so they are dark by day too.
  onMount(() => scheme.film());
  onMount(() => { addEventListener('wheel', takes, { passive: true }); addEventListener('touchmove', takes, { passive: true }); addEventListener('scroll', read, { passive: true }); });
  onDestroy(() => { stop(); removeEventListener('wheel', takes); removeEventListener('touchmove', takes); removeEventListener('scroll', read); });
  const again = () => { const page = document.scrollingElement!; if (!rolls && page.scrollTop + page.clientHeight >= page.scrollHeight - 2) page.scrollTop = 0; rolls = !rolls; };
  const choose = (to: string) => { of = to; passes = undefined; untrack(() => scrollTo(0, 0)); rolls = true; };
  useFoot(foot);
</script>

{#snippet foot()}<Button bare icon={rolls ? 'pause' : 'play'} label={rolls ? 'Pause' : 'Roll'} onclick={again} /><Segmented label="Credits of" options={[{ value: 'month', label: 'December' }, { value: 'season', label: 'Autumn' }, { value: 'year', label: '2026' }]} value={of} onchange={choose} />{/snippet}
<div class="behind"><Swap by="fade" id={shown.id} what={shown.wide}>{#snippet children(art)}<div class="picture"><img src={art} alt="" /><Shade /><Shade edge="bottom" words /><Shade edge="top" words /></div>{/snippet}</Swap></div>
<Page>
  <div class="credits" bind:this={list}>
    <div class="top"><Cutout large text={span.name} art={hero.wide} /><Text>{`A ${of === 'year' ? 'year' : of === 'month' ? 'month' : 'season'} by ${you.name}`}</Text></div>
    {#each parts as { role, lines, faces }, p (role)}<section>
      <span class="role"><Text quiet>{role}</Text></span>
      <div class="lines"><Stack gap="nest">
        {#if faces}<Heads faces={faces.map(faceOf)} />{/if}
        {#each lines as { name, line, title }, l (name)}<!-- svelte-ignore a11y_no_static_element_interactions (only shows its picture) --><div class="line" data-title={title ? `${p} ${l}` : undefined} onpointerenter={() => { if (title && !rolls) at = title; }} onpointerleave={() => { at = undefined; }}><Text role="title">{name}</Text>{#if line}<Text quiet>{line}</Text>{/if}</div>{/each}
      </Stack></div>
    </section>{/each}
    <div class="top end"><Text role="title">No episodes were harmed</Text><Text quiet>Coast, 2026</Text></div>
  </div>
</Page>

<style>
  .behind { position: fixed; inset: calc(-1 * var(--space-section)); }
  .picture { position: absolute; inset: 0; }
  .picture img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .credits { position: relative; display: grid; gap: calc(2 * var(--space-section)); padding-inline: var(--space-edge); }
  .top { display: grid; justify-items: center; align-content: center; gap: var(--space-nest); height: calc(100svh - 2 * var(--reach-blur)); text-align: center; }
  .top :global(.cutout.cutout) { font-size: calc(58px * 3); }
  section { display: grid; grid-template-columns: 1fr 1fr; column-gap: var(--space-edge); }
  .role { text-align: end; line-height: calc(20px * 1.2); }
  .line { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: var(--space-nest); width: fit-content; max-width: 100%; }
</style>
