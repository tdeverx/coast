<!-- What a club could do next, in the order of its votes, each with who thought of it and why. A press votes for it, and takes that back. -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import { Bubble, Button, Card, Cell, Divider, Empty, Group, Rank, Section } from 'coastal';
  import type { ClubPage, Idea } from '#lib/clubs/model.js';
  import { heard } from '#lib/planning/parties.js';
  import { asker } from '../ask.svelte';
  import { useHub } from '../hub/hub.svelte';
  import { iconOf } from '../pictures';
  import { shownOf } from '../titles';
  import { face, faces } from '../together/words';
  import { workOf } from './adding.svelte';
  import { names } from './words';
  let { club }: { club: ClubPage } = $props();
  const hub = useHub();
  const vote = ({ id, voted }: Idea) => void hub.clubs.tell(club.id, { action: 'vote', idea: id, on: !voted }, 'Your vote');
  const begin = ({ title }: Idea) => void hub.clubs.tell(club.id, { action: 'begin', workId: workOf(title) }, 'Beginning it');
  const drop = ({ id, title, by }: Idea) => { const run = () => void hub.clubs.tell(club.id, { action: 'withdraw', idea: id }, 'Taking it out'); if (by.mine) run(); else asker.now = { title: `Take ${title.title} out?`, message: `${by.username} suggested it. Its votes go with it.`, yes: 'Take it out', danger: true, run }; };
  /** What stands has its cover, as everywhere, and the rest lies down. */
  const shapeOf = ({ title }: Idea) => (heard(title) ? 'square' : title.kind === 'book' || title.kind === 'comic' ? 'poster' : 'wide') as 'square' | 'poster' | 'wide';
</script>

{#snippet suggest()}<Button icon="plus" label="Suggest" onclick={() => hub.clubs.open('suggest', club.id)} />{/snippet}
{#snippet none()}<Empty sky="dawn" title="Nothing suggested yet" line="Say what you would like to do next, and everyone votes."><Button material="clear" icon="plus" label="Suggest" onclick={() => hub.clubs.open('suggest', club.id)} /></Empty>{/snippet}
<Section title="What comes next" end={club.ideas.length ? suggest : undefined} instead={club.ideas.length ? undefined : none}>
  {#each club.ideas as idea, i (idea.id)}
    {@const shown = shownOf(idea.title)}{@const shape = shapeOf(idea)}{@const { votes, by, why } = idea}
    {#snippet nest()}<Group down><Bubble line={{ id: idea.id, text: why!, from: by.mine ? undefined : face(by) }} lines={2} you={face(by)} /></Group>{/snippet}
    {#snippet menu()}
      <Cell icon="thumbsUp" label={idea.voted ? 'Take your vote back' : 'Vote for it'} onclick={() => vote(idea)} />
      <Cell icon="info" label={`About ${shown.name}`} href={shown.href} onclick={(event) => { if (event.metaKey || event.ctrlKey) return; event.preventDefault(); void goto(shown.href); }} />
      {#if club.runs || by.mine}<Divider />{/if}
      {#if club.runs}<Cell icon="play" label="Begin it" onclick={() => begin(idea)} />{/if}
      {#if club.runs || by.mine}<Cell icon="minusCircle" label="Take it out" onclick={() => drop(idea)} />{/if}
    {/snippet}
    <Rank place={i + 1} art={shown.wide || shown.tall}>
      <Card {shape} caption name={shown.name} line={votes.length ? `${votes.length} of ${club.members.length} want it` : 'No votes yet'} icon={iconOf(shown.kind)} art={shape === 'wide' ? shown.wides : shown.talls} nest={why ? nest : undefined} {menu}
        badges={[{ id: 'who', label: names(votes), faces: faces(votes) }, { id: 'mine', label: 'Your vote', icon: 'thumbsUp', asks: !idea.voted }]} corners={{ 'top-left': votes.length ? ['who'] : [], 'top-right': ['mine'] }} onclick={() => vote(idea)} />
    </Rank>
  {/each}
</Section>
