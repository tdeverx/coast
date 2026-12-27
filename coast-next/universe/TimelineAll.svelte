<!-- 9. The timeline of the first idea with every part of the universe on a line of its own down the side. Where two of them meet, one line runs into the other. -->
<script lang="ts">
  import { Hero, Page, Stack, Stop, Stops, Text, screen, type Featured, type StopLine } from '../../coastal';
  import Does from './Does.svelte';
  import { trip } from './Timeline.svelte';
  import Titled from './Titled.svelte';
  import { daysTo, hours, plural, reason, type Title, type Verse } from './universe.svelte';
  let { verse }: { verse: Verse } = $props();
  const rails = $derived<StopLine[]>(verse.u.strands.map(({ id, hue }, i) => ({ id, colour: !i && verse.main.length === 1 ? 'var(--ink)' : hue })));
  const at = $derived(verse.line.indexOf(verse.next));
  type Row = { id: string; kind: 'part' | 'row' | 'here' | 'ahead'; name?: string; line?: string; when?: string; list: Title[]; rail?: string; own: boolean; passed: boolean };
  const by = $derived((title: Title) => (verse.order === 'story' ? title.story : +new Date(title.out)));
  /** What stands beside the line of the main story, and in which stretch of it. */
  const beside = $derived.by(() => {
    if (verse.route) return [];
    const on = new Set(verse.line);
    return verse.u.titles.filter((title) => !on.has(title) && (verse.order !== 'essential' || title.weight === 'essential')).sort((one, other) => by(one) - by(other));
  });
  const rows = $derived.by(() => {
    const all: Row[] = [], parts = verse.parts, now = by(verse.next);
    /** By story, in the order they begin. */
    const sorted = (list: Title[]) => { const found = new Map<string, Title[]>(); for (const title of list) found.set(title.strand, [...(found.get(title.strand) ?? []), title]); return [...found.values()]; };
    const row = (list: Title[], own: boolean, passed: boolean): Row => ({ id: `row ${list[0]!.id}`, kind: 'row', name: own && verse.main.length === 1 ? undefined : verse.strandOf(list[0]!).name, when: verse.when(list[0]!), list, rail: list[0]!.strand, own, passed });
    const early = beside.filter((title) => by(title) < by(parts[0]!.list[0]!));
    if (early.length) all.push({ id: 'early', kind: 'part', name: `Before ${parts[0]!.name}`, line: plural(early.length, 'title'), list: [], own: false, passed: true }, ...sorted(early).map((list) => row(list, false, true)));
    parts.forEach((part, i) => {
      const from = by(part.list[0]!), until = parts[i + 1] ? by(parts[i + 1]!.list[0]!) : Infinity, others = beside.filter((title) => by(title) >= from && by(title) < until);
      const past = part.list.filter((one) => verse.line.indexOf(one) < at), ahead = part.list.filter((one) => verse.line.indexOf(one) >= at), seen = verse.done(part.list);
      if (past.length || ahead[0] !== verse.next) all.push({ id: part.id, kind: 'part', name: part.name, line: seen === part.list.length ? 'All seen' : seen ? `${seen} of ${part.list.length} seen` : plural(part.list.length, 'title'), list: [], own: false, passed: past.length > 0 });
      // First what runs beside it, so its lines run on down into the main one.
      const before = ahead.length ? others.filter((title) => by(title) < now) : others, after = others.filter((title) => !before.includes(title));
      if (past.length) all.push(...sorted(before).map((list) => row(list, false, true)));
      for (const title of past) { const last = all.at(-1); if (last?.own && last.rail === title.strand) last.list.push(title); else all.push(row([title], true, true)); }
      if (!past.length) after.unshift(...before);
      for (const title of [...ahead, ...after].sort((one, other) => (verse.line.includes(one) && verse.line.includes(other) ? verse.line.indexOf(one) - verse.line.indexOf(other) : by(one) - by(other)))) all.push({ id: title.id, kind: title === verse.next ? 'here' : 'ahead', list: [title], rail: title.strand, own: verse.line.includes(title), passed: false });
    });
    return all;
  });
  const long = (list: Title[]) => ({ from: verse.from(list[0]!), to: verse.from(list.at(-1)!) + hours(list.at(-1)!) });
  const meets = (list: Title[]) => [...new Set(list.flatMap(({ touches, strand }) => touches.filter((id) => id !== strand)))];
  const wait = (title: Title) => { const days = daysTo(title.out); return days > 0 ? `In ${plural(days, 'day')}` : undefined; };
  const then = (title: Title) => { const next = verse.line[verse.line.indexOf(title) + 1]; return next && `Then ${next.name}`; };
</script>

{#snippet actions(_: Featured)}<Does {verse} title={verse.next} />{/snippet}

<Page>{#key verse.order}<Stops bind:this={trip.line} label={`${verse.u.name}, from start to end`} at={verse.next.id} {rails} bind:away={trip.away} bind:look={trip.look}>
  {#each rows as { id, kind, name, line, when, list, rail, own, passed } (id)}
    {@const title = list[0]!}
    {#if kind === 'part'}<Stop {id} {passed} by="top" close><Stack gap="tight"><Text as="h2" role="title">{name}</Text><Text quiet>{line}</Text></Stack></Stop>
    {:else if kind === 'row'}<Stop {id} says={when} {passed} {rail} meets={meets(list)} {...own ? long(list) : {}} by={name ? 'top' : 'middle'}><Stack gap="nest">{#if name}<Text>{name}</Text>{/if}<Stack across="wrap" gap="nest">{#each list as one (one.id)}<Titled {verse} title={one} size="small" aside={!verse.seen.has(one.id)} />{/each}</Stack></Stack></Stop>
    {:else if kind === 'here'}<Stop {id} full {rail} meets={meets(list)} from={verse.place}><Hero place="across" titles={[verse.featured(title, { path: 'You are here', note: then(title) })]} {actions} onopen={() => (verse.open = title)} /></Stop>
    {:else}<Stop {id} says={verse.when(title)} {rail} meets={meets(list)} {...own ? long(list) : {}}><Stack across="wrap" gap="gap"><Titled {verse} {title} shape="wide" />{#if !screen.phone}<Stack gap="tight"><Text quiet>{wait(title) ?? verse.facts(title).slice(0, 1).concat(verse.facts(title).slice(2)).join(', ')}</Text><Text as="p" role="read" long>{reason(title)}</Text></Stack>{/if}</Stack></Stop>{/if}
  {/each}
</Stops>{/key}</Page>
