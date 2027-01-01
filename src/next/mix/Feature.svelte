<!-- Someone's own mix on For You: what is on in it, still at the moment they left it. One press and it plays. -->
<script lang="ts">
  import { Button, Card, Icon, Section, Text } from 'coastal';
  import { useHub } from '../hub/hub.svelte';
  import { picturesOf } from '../pictures';
  import { shownOf } from '../titles';
  import { time } from '../when';
  import { own } from './own.svelte';
  let { onnear }: { onnear?: () => void } = $props();
  const hub = useHub(), first = $derived(own.times[0]), next = $derived(own.list.slice(1, 4).map(({ item }) => shownOf(item, true).name));
</script>

{#snippet says()}<Icon name="antenna" /><Text role="title">Your mix</Text>{/snippet}
{#snippet then()}<Text quiet lines={1}>Then {next.join(', ')}</Text>{/snippet}
{#snippet does()}
  <Button bare material="none" icon="list" label="What is in it" onclick={() => hub.mix()} />
  <Button bare material="none" icon="shuffle" label="Shuffle what comes next" onclick={() => void own.shuffle()} />
{/snippet}
{#if first}{@const { item } = first.on}{@const title = shownOf(item, true)}
  <Section title="Your mix" {says} end={next.length ? then : undefined} list="whole" {onnear}>
    <Card size="large" shape="wide" across name={title.name} logo={item.logo ?? undefined} art={item.kind === 'episode' ? [...title.thumbs, ...picturesOf(item, true, 'large')] : picturesOf(item, true, 'large')} line={`${title.line ? `${title.line}, ` : ''}on until ${time(first.to)}`} leads={{ icon: 'play', label: 'Tune in', onclick: () => void own.tune() }} {does} onclick={() => void own.tune()} />
  </Section>
{/if}
