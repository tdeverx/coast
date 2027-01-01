<!-- What someone suggests, with why. Once anyone else wants it too, it goes up into the vote. -->
<script lang="ts">
  import { Bubble, Button, Card, Group, Section } from '../../coastal';
  import { app } from './app.svelte';
  import { YOU, face, icons, wideOf, type Club } from './club.svelte';
  let { club }: { club: Club } = $props();
</script>

{#snippet end()}<Button icon="plus" label="Suggest" onclick={() => { app.beside = 'offer'; }} />{/snippet}
<Section title="Why this one" {end}>{#each club.suggested as offer (offer.title.id)}
  {@const mine = offer.by === YOU}
  {#snippet nest()}{#if offer.why}<Group down><Bubble line={{ id: offer.title.id, text: offer.why, from: mine ? undefined : face(offer.by) }} lines={2} you={face(YOU)} /></Group>{/if}{/snippet}
  <Card shape="wide" caption name={offer.title.name} line={mine ? 'You suggested it' : `${offer.by} suggested it`} icon={icons[offer.title.kind]} art={wideOf(offer.title)} {nest} action={mine ? undefined : { icon: 'thumbsUp', label: 'I want this too', onclick: () => club.vote(offer) }} onclick={mine ? undefined : () => club.vote(offer)} />
{/each}</Section>
