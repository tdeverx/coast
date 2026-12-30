<!-- Everything on one day, for the side: what it is mostly about as a large picture, the rest as lines. -->
<script lang="ts">
  import { Button, Card, Heads, Stack, Text } from '../../../coastal';
  import { TODAY, faceOf, kindNames, long, mainOn, onDay, written } from '../data';
  let { day }: { day: number } = $props();
  const all = $derived(onDay(day)), main = $derived(mainOn(day)), rest = $derived(all.filter((on) => on !== main)), who = $derived([...new Set(all.flatMap(({ with: who }) => who))]);
  const spent = $derived(all.filter(({ is }) => is === 'over').reduce((n, { minutes }) => n + minutes, 0));
  const name = $derived(day === TODAY ? 'Today' : day === TODAY + 1 ? 'Tomorrow' : day === TODAY - 1 ? 'Yesterday' : written(day, { weekday: 'long' }));
</script>

<Stack>
  <Stack gap="tight"><Text as="h2" role="title">{name}</Text><Text quiet>{[written(day, { day: 'numeric', month: 'long' }), spent && long(spent)].filter(Boolean).join(', ')}</Text></Stack>
  {#if main}<Card name={main.title.name} art={main.title.wide} shape="wide" size="large" line={main.line} place="side" />{:else}<Text as="p" role="read" quiet>{day < TODAY ? 'You did something else that day.' : 'Nothing yet. A good evening for something you saved.'}</Text>{/if}
  {#if who.length}<Stack across gap="nest"><Heads faces={who.map(faceOf)} /><Text quiet>{`With ${who.join(', ')}`}</Text></Stack>{/if}
  {#each rest as on (on.title.id)}<Card name={on.title.name} art={on.title.tall} caption line={`${kindNames[on.title.kind]}, ${on.line}`} place="side" />{/each}
  {#if day >= TODAY}<Button icon="plus" label="Plan something" onclick={() => {}} />{/if}
</Stack>
