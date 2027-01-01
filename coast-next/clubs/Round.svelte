<!-- What a club says about what it is on, on one card across the page, as on Friends. Only what you have reached. -->
<script lang="ts">
  import { Bubble, Button, Card, Cutout, Group, Heads, Section, Stack, Text } from '../../coastal';
  import { app } from './app.svelte';
  import { face, faces, lineOf, backOf, type Track } from './club.svelte';
  let { club }: { club: Track } = $props();
  const now = $derived(club.now!), last = $derived(club.heard.slice(-3)), who = $derived([...new Set(club.heard.map((one) => one.who))]);
  const places = (above: boolean) => [...Map.groupBy(above ? last.slice(-1) : last, ({ at }) => at)];
  const read = () => app.talk(club);
</script>

{#snippet says()}<Cutout text={now.name} art={backOf(now)} onclick={read} />{#if who.length}<Heads faces={faces(who)} />{/if}{#if club.waits}<Text quiet>{club.waits}</Text>{/if}{/snippet}
{#snippet end()}<Button icon="chat" label="Comment" onclick={read} />{/snippet}
{#snippet does()}{#if !club.through}<Button bare material="none" icon="check" label={club.single ? 'I’ve seen it' : `I’m at ${club.place(club.mine + 1).toLowerCase()}`} onclick={club.on} />{/if}{/snippet}
{#snippet nest(above: boolean)}
  <Stack gap="nest" end={!above}>{#each places(above) as [at, lines] (at)}<Text quiet>{club.place(at)}</Text><Group down end={!above} gap="nest">{#each lines as one (one.id)}<Bubble line={lineOf(one)} at={above ? 'left' : 'right'} lines={above ? 3 : 2} you={face('You')} onclick={read} />{/each}</Group>{/each}</Stack>
{/snippet}
<Section title={now.name} {says} {end} list="whole"><Card across name={now.name} shape="wide" size="large" logo={now.logo} art={backOf(now)} leads={{ icon: 'chat', label: 'Everything said' }} onclick={read} {nest} {does} /></Section>
