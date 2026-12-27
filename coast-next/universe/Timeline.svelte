<!-- 1. One line through the universe. Above you is what you have seen, you stand in the middle of it, and below you is what is ahead. -->
<script module lang="ts">
  import { Stops } from '../../coastal';
  /** The page and its foot stand in two layers, and the button at the foot leads back up the page. */
  export const trip = $state<{ away?: 'up' | 'down'; look?: number; line?: Stops }>({});
</script>
<script lang="ts">
  import { Hero, Page, Stack, Stop, Text, screen, type Featured } from '../../coastal';
  import Does from './Does.svelte';
  import Titled from './Titled.svelte';
  import { daysTo, hours, plural, reason, type Title, type Verse } from './universe.svelte';
  let { verse }: { verse: Verse } = $props();
  const at = $derived(verse.line.indexOf(verse.next));
  type Stretch = { id: string; kind: 'part' | 'here' | 'ahead' | 'joins'; name?: string; line?: string; when?: string; list: Title[]; hue?: string; passed: boolean };
  const stretches = $derived.by(() => {
    const all: Stretch[] = [];
    for (const part of verse.parts) {
      const past = part.list.filter((one) => verse.line.indexOf(one) < at), ahead = part.list.filter((one) => verse.line.indexOf(one) >= at);
      const seen = verse.done(part.list), count = part.list.length;
      if (past.length || ahead[0] !== verse.next) all.push({ id: part.id, kind: 'part', name: part.name, line: seen === count ? 'All seen' : seen ? `${seen} of ${count} seen` : plural(count, 'title'), when: verse.when(part.list[0]!), list: past, passed: past.length > 0 });
      for (const title of ahead) {
        for (const { strand, list } of verse.joins(title)) all.push({ id: `${title.id} ${strand.id}`, kind: 'joins', name: strand.name, list, hue: strand.hue, passed: false });
        all.push({ id: title.id, kind: title === verse.next ? 'here' : 'ahead', list: [title], passed: false });
      }
    }
    return all;
  });
  /** From where to where it goes on the line at the foot. The one you are at is one place on it, right where the light ends. */
  const long = (list: Title[]) => ({ from: verse.from(list[0]!), to: verse.from(list.at(-1)!) + hours(list.at(-1)!) });
  const note = (title: Title) => { const next = verse.line[verse.line.indexOf(title) + 1]; return next && `Then ${next.name}`; };
  const wait = (title: Title) => { const days = daysTo(title.out); return days > 0 ? `In ${plural(days, 'day')}` : undefined; };
</script>

{#snippet actions(_: Featured)}<Does {verse} title={verse.next} />{/snippet}

<Page>{#key verse.order}<Stops bind:this={trip.line} label={`${verse.u.name}, from start to end`} at={verse.next.id} bind:away={trip.away} bind:look={trip.look}>
  {#each stretches as { id, kind, name, line, when, list, hue, passed } (id)}
    {@const title = list[0]!}
    {#if kind === 'part'}<Stop {id} says={when} {passed} {...passed ? long(list) : {}} by="top" close={!passed}><Stack><Stack gap="tight"><Text as="h2" role="title">{name}</Text><Text quiet>{line}</Text></Stack>{#if passed}<Stack across="wrap" gap="nest">{#each list as one (one.id)}<Titled {verse} title={one} size="small" aside={!verse.seen.has(one.id)} />{/each}</Stack>{/if}</Stack></Stop>
    {:else if kind === 'here'}<Stop {id} full from={verse.place}><Hero place="across" titles={[verse.featured(title, { path: 'You are here', note: note(title) })]} {actions} onopen={() => (verse.open = title)} /></Stop>
    {:else if kind === 'joins'}<Stop {id} joins={hue} by="top" close><Stack gap="nest"><Text>{name}</Text><Stack across="wrap" gap="nest">{#each list.slice(screen.phone ? -3 : -8) as one (one.id)}<Titled {verse} title={one} size="small" />{/each}</Stack></Stack></Stop>
    {:else}<Stop {id} says={verse.when(title)} {...long(list)}><Stack across="wrap" gap="gap"><Titled {verse} {title} shape="wide" /><Stack gap="tight"><Text quiet>{wait(title) ?? verse.facts(title).slice(0, 1).concat(verse.facts(title)[2]!).join(', ')}</Text><Text as="p" role="read" long>{reason(title)}</Text></Stack></Stack></Stop>{/if}
  {/each}
</Stops>{/key}</Page>
