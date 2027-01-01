<!-- What comes next: everyone's suggestions, the one with the most votes first. Whoever wants it stands on it. A press votes. -->
<script lang="ts">
  import { Button, Rank, Section } from '../../coastal';
  import { app } from './app.svelte';
  import { YOU, face, faces, type Club, type Offer } from './club.svelte';
  import Thing from './Thing.svelte';
  let { club, title = 'What comes next', all = club.ranked }: { club: Club; title?: string; all?: Offer[] } = $props();
</script>

{#snippet end()}<Button icon="plus" label="Suggest" onclick={() => { app.club = club; app.beside = 'offer'; }} />{/snippet}
<Section {title} foot {end}>
  {#each all as offer (offer.title.id)}
    {@const mine = offer.votes.includes(YOU)}
    <Rank as="votes" size={0.7 + 0.3 * Math.min(1, offer.votes.length / Math.max(2, club.who.length - 1))} faces={faces(offer.votes)}>
      <Thing of={offer.title} tall line={offer.by === YOU ? 'You suggested it' : `${offer.by} suggested it`} action={{ icon: mine ? 'minus' : 'thumbsUp', label: mine ? 'Take your vote back' : 'Vote for it', onclick: () => club.vote(offer) }} onclick={() => club.vote(offer)} />
    </Rank>
  {/each}
</Section>
