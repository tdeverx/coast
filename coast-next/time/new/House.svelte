<!-- 10. For who runs the server: the house at night. A row for everyone who lives in it, a window for every bit of time, and what they watch behind the glass. -->
<script lang="ts">
  import { Avatar, Card, Cell, Cells, Page, Section, Segmented, Text, screen } from '../../../coastal';
  import { TODAY, clock, friends, later, titles, written, you, type Title } from '../data';
  import { useFoot } from '../foot';
  import Says from './Says.svelte';

  type Lit = { title: Title; from: number; many: number; converts: boolean; fails?: boolean };
  type Home = { name: string; art?: string; hides?: boolean; lit: Lit[] };
  const spans = [{ value: 'today', label: 'Last night' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }];
  let span = $state('today'), at = $state<number>(), who = $state<string>();
  const windows = $derived(span === 'today' ? (screen.phone ? 12 : 20) : span === 'week' ? 7 * (screen.phone ? 2 : 3) : screen.phone ? 15 : 30);
  const homes = $derived.by((): Home[] => {
    let seed = 7 + spans.findIndex(({ value }) => value === span) * 31; const any = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
    return [{ name: you.name, art: you.art }, ...friends.slice(0, screen.phone ? 7 : 8)].map(({ name, art }, h) => {
      const lit: Lit[] = [], late = any() * 0.4; let from = Math.floor(windows * (0.12 + late) * any() * 2);
      while (from < windows) { const many = Math.min(windows - from, 1 + Math.floor(any() * (span === 'today' ? 5 : 3))); lit.push({ title: titles[Math.floor(any() * titles.length)]!, from, many, converts: any() > 0.72, fails: any() > 0.94 }); from += many + Math.floor(any() * (span === 'today' ? 5 : 3)) + (any() > 0.5 ? 1 : 0); }
      return { name, art, hides: h === 4, lit };
    });
  });
  const START = $derived(screen.phone ? 18 : 16);
  const named = (i: number) => (span === 'today' ? clock(START + i / 2) : span === 'week' ? written(TODAY - 6 + Math.floor(i / (windows / 7)), { weekday: 'long' }) : written(TODAY - 29 + Math.round(i * (30 / windows)), { day: 'numeric', month: 'long' }));
  const marks = $derived(span === 'today' ? Array.from({ length: Math.ceil(windows / 4) }, (_, i) => i * 4) : span === 'week' ? Array.from({ length: 7 }, (_, i) => i * (windows / 7)) : Array.from({ length: 6 }, (_, i) => Math.round((i * windows) / 6)));
  const inside = (i: number) => homes.flatMap(({ name, hides, lit }) => lit.filter(({ from, many }) => i >= from && i < from + many).map((one) => ({ ...one, name, hides })));
  const counts = $derived(Array.from({ length: windows }, (_, i) => inside(i).length)), most = $derived(counts.indexOf(Math.max(...counts)));
  const says = $derived.by(() => {
    const i = at ?? most, own = inside(i), one = who && own.find(({ name }) => name === who), many = own.filter(({ converts }) => converts).length, speed = own.reduce((n, { converts, title }) => n + (converts ? 6 : 14 + (title.name.length % 5) * 4), 0);
    if (one) return { big: one.hides ? `${one.name} is watching` : one.title.name, line: one.hides ? 'What it is stays with them' : `${one.name}, ${named(one.from)}${one.converts ? ', converted for their screen' : ', as it is'}`, id: `${one.name} ${one.from}` };
    return { big: at === undefined ? `${own.length} at once` : `${own.length} ${own.length === 1 ? 'light' : 'lights'} on`, line: `${named(i)}${at === undefined ? ', the fullest it got' : ''}. ${many} converted, ${speed} Mbps out`, id: `${i} ${at === undefined}` };
  });
  const played = $derived.by(() => { const all = new Map<Title, Set<string>>(); for (const { name, hides, lit } of homes) if (!hides) for (const { title } of lit) all.set(title, (all.get(title) ?? new Set()).add(name)); return [...all].sort((a, b) => b[1].size - a[1].size).slice(0, 12); });
  const failed = $derived(homes.flatMap(({ name, hides, lit }) => (hides ? [] : lit.filter(({ fails }) => fails).map(({ title, from }) => ({ title, name, when: named(from) })))));
  useFoot(foot);
</script>

{#snippet foot()}<Segmented label="Which time" options={spans} value={span} onchange={(to) => { span = to; at = undefined; }} />{/snippet}
{#snippet house()}<div class="house">
  <Says {...says} />
  <!-- svelte-ignore a11y_no_static_element_interactions (what is said here stands in the lists under it too) -->
  <div class="rows" style:--windows={windows} style:--homes={homes.length} onpointerleave={() => { at = undefined; who = undefined; }}>
    {#each homes as { name, art, hides, lit }, h (name)}<div class="row">
      <span class="face"><Avatar {name} {art} size="fill" /></span>
      <div class="panes">{#each { length: windows } as _, i (i)}{@const on = lit.find(({ from, many }) => i >= from && i < from + many)}<span class="pane" class:on={on && hides} class:here={at === i} data-corner style:--late="{(i + h) * 12}ms" onpointerenter={() => { at = i; who = name; }} onpointerdown={() => { at = i; who = name; }}>{#if on && !hides}<span class="art" style:--many={on.many} style:--nth={i - on.from}><img src={on.title.wide} alt="" draggable="false" /></span>{/if}</span>{/each}</div>
    </div>{/each}
    <div class="row marks"><span class="face"></span><div class="panes">{#each marks as i (i)}<span style:grid-column={i + 1}><Text role="small" quiet>{span === 'week' ? named(i).slice(0, 3) : span === 'month' ? named(i).replace(/ (\w{3})\w*/, ' $1') : named(i)}</Text></span>{/each}</div></div>
  </div>
</div>{/snippet}
<Page hero={house}>
  <Section title="Behind the most windows">{#each played as [title, who] (title.id)}<Card name={title.name} art={title.tall} caption line={who.size === 1 ? `${[...who][0]}` : `${who.size} people`} />{/each}</Section>
  <Section title="Asked for, not here yet">{#each later.slice(0, 8) as title, i (title.id)}<Card name={title.name} art={title.tall} caption line={`${9 - i} ${9 - i === 1 ? 'person' : 'people'} asked`} />{/each}</Section>
  <Section title="Didn’t play" list>{#if failed.length}<Cells label="What didn’t play">{#each failed as { title, name, when } (`${title.id} ${name} ${when}`)}<Cell art={title.tall} label={title.name} line={`${name}, ${when}`} onclick={() => {}} opens />{/each}</Cells>{:else}<Text>Everything played.</Text>{/if}</Section>
</Page>

<style>
  .house { position: relative; display: grid; align-content: end; height: 100svh; padding: 196px var(--space-edge) calc(var(--reach-blur) + var(--space-nest)); }
  .rows { display: grid; gap: var(--space-nest); height: calc(100svh - 196px - var(--reach-blur) - var(--space-nest)); grid-template-rows: repeat(var(--homes), minmax(0, 1fr)) auto; }
  .row { display: grid; grid-template-columns: var(--size-control) minmax(0, 1fr); gap: var(--space-gap); align-items: center; min-height: 0; }
  .marks { height: var(--space-gap); }
  .face { width: var(--size-control); aspect-ratio: 1; max-height: 100%; }
  .marks .face { height: 0; aspect-ratio: auto; }
  .panes { --between: var(--space-nest); display: grid; grid-template-columns: repeat(var(--windows), minmax(0, 1fr)); gap: var(--between); height: 100%; }
  .marks span { white-space: nowrap; width: 0; }
  .pane { --corner: var(--space-nest); --side: var(--size-control); position: relative; overflow: hidden; background: var(--fill-quiet); }
  .on { background: var(--ink); opacity: var(--opacity-shade); }
  .here { background-color: var(--fill-ahead); }
  .on.here { background-color: var(--ink); }
  /* One picture behind several windows, and the wall between them hides what it hides. */
  .art { position: absolute; inset-block: 0; left: calc(var(--nth) * -1 * (100% + var(--between))); width: calc(var(--many) * 100% + (var(--many) - 1) * var(--between)); animation: lights var(--motion) both; animation-delay: var(--late); }
  img { display: block; width: 100%; height: 100%; object-fit: cover; }
  @keyframes lights { from { opacity: 0; } }
  @media (max-width: 699px) { .panes { --between: var(--space-tight); } .pane { --corner: var(--space-tight); } .row { grid-template-columns: var(--size-control-small) minmax(0, 1fr); gap: var(--space-nest); } .face { width: var(--size-control-small); } }
</style>
