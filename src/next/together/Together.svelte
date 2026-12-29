<!-- The same rows appear on Friends, on titles and on profiles. -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import { Button, Empty, Kept, Rank, Section, Stub, Waiting } from 'coastal';
  import type { Known } from '../card/known.svelte';
  import Title from '../card/Title.svelte';
  import { useHub } from '../hub/hub.svelte';
  import { and, faceOf, whenOf } from '../planning/planning.svelte';
  import Ticket from '../planning/Ticket.svelte';
  import { about, type EventCard, type Piece, type Topic } from './model';
  import { facesOf } from '../titles';
  import Prompt from './Prompt.svelte';
  import Round from './Round.svelte';
  import Thought from './Thought.svelte';
  import Watching from './Watching.svelte';
  import { waitingFor } from './words';
  let { piece, known, onnear }: { piece: Piece; /** Which friends were there. */ known?: Known; onnear?: () => void } = $props();
  const hub = useHub();
  const read = (title: Topic) => hub.talk({ view: 'comments', title });
</script>

{#snippet event({ title, by, who }: EventCard)}
  <!-- Shows lie down, like what is on. Whose card it is stands under it, so its faces are for when there were more. -->
  {@const met = known?.social[title.id]}
  {@const all = who ?? (met && met.total > 1 ? facesOf(met) : undefined)}
  <Title {title} wide={title.kind === 'series' || title.kind === 'season' || title.kind === 'episode'} caption still more={{
    by, badges: all ? [{ id: 'friends', faces: all, of: who ? undefined : met?.total, label: and(all.map(one => one.name)) }] : [], corners: { 'top-left': ['friends'] },
  }} />
{/snippet}
{#snippet plan()}<Button icon="calendar" label="Plan a night" onclick={() => hub.planning.begin()} />{/snippet}
{#if piece.as === 'watching'}
  <Watching people={piece.people} onProfile={piece.onProfile} {onnear} />
{:else if piece.as === 'comments'}
  <Round round={piece.round} {onnear} />
{:else if piece.as === 'words'}
  {@const { review, said, name, on } = piece}
  {#snippet write()}<Button icon="star" label={said.some(one => one.word.mine) ? 'Your review' : 'Review'} onclick={() => hub.talk({ view: 'write', title: review! })} />{/snippet}
  <Section title={name} steps onend={piece.more} end={review ? write : undefined} {onnear}>
    {#each said as one (one.word.id)}<Thought {one} {on} />{/each}
  </Section>
{:else if piece.as === 'waiting'}
  <Section title="Waiting for you" steps {onnear} onend={piece.more}>
    {#each piece.items as { title, count } (title.id)}
      <Title title={{ ...title, line: waitingFor(count) }} caption onopen={() => read(about(title))} />
    {/each}
  </Section>
{:else if piece.as === 'events'}
  <Section title={piece.name} href={piece.href} steps {onnear}>
    {#each piece.items as one (one.id)}
      {@const first = one.rank ? { place: one.rank } : one.day}
      {#if first}<Rank {...first} art={one.title.wide || one.title.tall}>{@render event(one)}</Rank>
      {:else}{@render event(one)}{/if}
    {/each}
  </Section>
{:else if piece.as === 'nights'}
  <Section title={piece.name} steps end={piece.plan ? plan : undefined} {onnear}>
    {#each piece.nights as night (night.id)}
      <Ticket party={night} when={whenOf(night)} startsAt={night.startsAt} wide={false}
        faces={[night.host, ...night.asked.filter(one => one.answer !== 'no')].map(faceOf)} onclick={() => hub.plan(`party:${night.id}`)} />
    {/each}
  </Section>
{:else if piece.as === 'been'}
  <Section title={piece.name} steps {onnear}>
    {#each piece.nights as { key, title, day = '', hour, faces } (key)}<Stub {day} line={hour} {faces} art={title.wide} onclick={() => void goto(title.href)}><Title {title} wide caption="inside" still /></Stub>{/each}
  </Section>
{:else if piece.as === 'keeps'}
  <Section title={piece.name} steps {onnear}>{#each piece.keeps as keep (keep.name)}<Kept {...keep} />{/each}</Section>
{:else if piece.as === 'prompt'}
  <Prompt ask={piece.ask} />
{:else if piece.as === 'empty'}
  <Empty icon="friends" title="No friends yet" line="Find someone to watch with."><Button icon="friends" label="Find friends" onclick={() => hub.meet()} /></Empty>
{:else if piece.again}
  <Empty icon="retry" title="This row couldn’t be reached"><Button icon="retry" label="Try again" onclick={piece.again} /></Empty>
{:else}
  <Waiting shape="wide" caption />
{/if}
