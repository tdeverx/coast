<!-- Everything you both gave stars, as stops from the farthest apart to the same five. Each stands large, with what both of you said. -->
<script lang="ts">
  import { Bubble, Card, Group, Section, Stack, Stop } from '../../coastal';
  import Of from './Of.svelte';
  import { backOf, icons, one, said5, type Both, type Pair } from './taste.svelte';
  let { pair, closest = false }: { pair: Pair; /** Begins with the same five and ends the farthest apart, in place of the other way round. */ closest?: boolean } = $props();
  const far = $derived(pair.both.toSorted((a, b) => b.apart - a.apart || Number(!!pair.words(b, 'them')) - Number(!!pair.words(a, 'them'))));
  /** The same distance is one place on the line. In each, the one there is most to say about stands large. */
  const places = $derived([...Map.groupBy(far, ({ apart }) => (apart >= 3.5 ? 3.5 : apart >= 2 ? apart : apart >= 1 ? 1 : apart > 0 ? 0.5 : 0))].map(([apart, all]) => { const order = all.toSorted((a, b) => Number(!!b.back) - Number(!!a.back) || Number(!!pair.words(b, 'them')) - Number(!!pair.words(a, 'them')) || (closest ? a.apart - b.apart : b.apart - a.apart) || (apart ? 0 : b.them - a.them)); return { apart, first: order[0]!, rest: order.slice(1) }; }).sort((a, b) => (closest ? a.apart - b.apart : 0)));
  const name = (apart: number, first: Both) => (apart >= 3.5 ? 'Worlds apart' : apart >= 3 ? (first.you > first.them ? `You would defend it. ${pair.who} would not` : `${pair.who} would defend it. You would not`) : apart >= 2.5 ? 'One of you is wrong' : apart >= 2 ? 'Worth a long evening' : apart >= 1 ? 'Close enough to argue' : apart > 0 ? 'Half a star between you' : 'Exactly the same');
  /** The stars stand in what someone says, since the picture can be any colour. */
  const says = (first: Both, whose: 'you' | 'them') => [said5(first[whose]), pair.words(first, whose)].filter(Boolean).join('. ');
</script>

{#each places as { apart, first, rest } (apart)}
  {#snippet nest(above: boolean)}<Stack gap="nest" end={!above}>
    <Group down end={!above} gap="nest"><Bubble line={{ id: 'you', text: says(first, 'you') }} at={above ? 'left' : 'right'} lines={2} you={pair.you} /><Bubble line={{ id: 'them', text: says(first, 'them'), from: pair.face }} at={above ? 'left' : 'right'} lines={2} you={pair.you} /></Group>
  </Stack>{/snippet}
  <Stop id={String(apart)} says={apart ? `${one(first.apart)} apart` : 'Same'} passed={!apart} by="top">
    <Stack gap="section">
      <Section title={name(apart, first)} list="whole"><Card across size="large" shape="wide" name={first.name} logo={first.logo} icon={icons[first.kind]} art={backOf(first)} {nest} /></Section>
      {#if rest.length}<Section title={apart ? `As far apart` : 'And these, to the half star'}>{#each rest as title (title.id)}<Of of={title} line={apart ? `You ${title.you}, ${pair.who} ${title.them}` : `Both ${title.you}`} />{/each}</Section>{/if}
    </Stack>
  </Stop>
{/each}
