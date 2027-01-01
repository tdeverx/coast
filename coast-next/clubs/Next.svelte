<!-- What comes next, in five looks of the same vote. A press votes in all of them, and takes it back. -->
<script lang="ts">
  import { Button, Card, Deck, Rank, Section, screen } from '../../coastal';
  import { app } from './app.svelte';
  import { YOU, and, backOf, face, faces, icons, wideOf, type Club, type Offer } from './club.svelte';
  import Thing from './Thing.svelte';
  import Votes from './Votes.svelte';
  let { club, look }: { club: Club; look: number } = $props();
  const has = (offer: Offer) => offer.votes.includes(YOU), all = $derived(club.ballot), first = $derived(all[0]);
  const many = (offer: Offer) => `${offer.votes.length} of ${club.who.length} want it`;
  const does = (offer: Offer) => ({ icon: has(offer) ? 'minus' as const : 'thumbsUp' as const, label: has(offer) ? 'Take your vote back' : 'Vote for it', onclick: () => club.vote(offer) });
  const voted = (offer: Offer) => ({ badges: [{ id: 'who', label: and(offer.votes), faces: faces(offer.votes) }], corners: { 'top-left': ['who'] } });
  /** One against another: whoever wins stays, and the next one comes. */
  let stays = $state.raw<Offer>(), met = $state(2);
  const pair = $derived.by(() => { const left = stays ?? all[0]; const right = all.filter((one) => one.title.id !== left?.title.id)[met - 2]; return [left, right].filter((one) => one !== undefined); });
  const choose = (offer: Offer) => { stays = offer; met++; if (!all.filter((one) => one.title.id !== offer.title.id)[met - 2] && !has(offer)) club.vote(offer); };
</script>

{#snippet end()}{#if look === 4 && stays}<Button icon="replay" label="Start again" onclick={() => { stays = undefined; met = 2; }} />{/if}{/snippet}
{#if all.length}
  {#if look === 1}<Votes {club} {all} />
  {:else if look === 2 && first}
    <Section title="What comes next" list="whole"><Card across size="large" shape="wide" name={first.title.name} logo={first.title.logo} icon={icons[first.title.kind]} line={`In front. ${many(first)}`} art={backOf(first.title)} {...voted(first)} leads={{ icon: 'thumbsUp', label: has(first) ? 'You voted for it' : 'Vote for it', pressed: has(first), onclick: () => club.vote(first) }} onclick={() => club.vote(first)} /></Section>
    <Section title="Close behind">{#each all.slice(1) as offer (offer.title.id)}<Thing of={offer.title} tall line={many(offer)} {...voted(offer)} action={does(offer)} onclick={() => club.vote(offer)} />{/each}</Section>
  {:else if look === 3}
    <Section title="What comes next">{#each all as offer, i (offer.title.id)}<Rank place={i + 1} label={i ? undefined : 'Next'} art={wideOf(offer.title)}><Thing of={offer.title} tall line={many(offer)} {...voted(offer)} action={does(offer)} onclick={() => club.vote(offer)} /></Rank>{/each}</Section>
  {:else if look === 4}
    <Section title={pair.length > 1 ? 'This one or that one' : 'That is your vote'} {end} size={screen.phone ? 'normal' : 'large'} list={screen.phone && 'whole'}>{#each pair as offer (offer.title.id)}<Card across={screen.phone} size="large" shape="wide" name={offer.title.name} logo={offer.title.logo} icon={icons[offer.title.kind]} line={offer.why} art={backOf(offer.title)} {...voted(offer)} leads={pair.length > 1 ? { icon: 'check', label: 'This one' } : { icon: 'thumbsUp', label: 'You voted for it', pressed: true }} onclick={() => { if (pair.length > 1) choose(offer); }} />{/each}</Section>
  {:else}
    <Section title="Who wants what">{#each club.who as name (name)}{@const wants = all.filter(({ votes }) => votes.includes(name))}{#if wants.length}<Deck as="person" {name} line={and(wants.map(({ title }) => title.name))} arts={[face(name).art ?? '', ...wants.map(({ title }) => title.tall)]} onclick={() => { const top = wants[0]!; if (!has(top)) club.vote(top); }} />{/if}{/each}</Section>
  {/if}
{/if}
