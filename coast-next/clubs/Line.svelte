<!-- 2. One line from what the club finished to what comes after. Every part of what it is on is a stop, with whoever is there and what they said there. It opens at where you are. -->
<script lang="ts">
  import { Bubble, Button, Card, Group, Heads, Hero, Named, Page, Section, Stack, Stop, Stops, Stub, Text, screen } from '../../coastal';
  import { app } from './app.svelte';
  import { YOU, and, short, face, faces, heroOf, lineOf, mean, month, wideOf, type Club } from './club.svelte';
  import Room from './Room.svelte';
  import Thing from './Thing.svelte';
  import Votes from './Votes.svelte';
  let { club, line = $bindable(), away = $bindable() }: { club: Club; line?: Stops; away?: 'up' | 'down' } = $props();
  const now = $derived(club.now!), night = $derived(club.next);
  const saidAt = (at: number) => club.said.filter((one) => one.at === at);
</script>

{#snippet actions()}
  {#if !club.through}<Button material="clear" icon="check" label={club.single ? 'I’ve seen it' : `I’m at ${club.place(club.mine + 1).toLowerCase()}`} onclick={club.on} />{:else}<Button material="clear" icon="replay" label="Not there yet" onclick={club.back} />{/if}
  <Button bare material="none" icon="chat" label="Comment" onclick={() => app.talk(club)} /><Button bare material="none" icon="friends" label="Who is in it" onclick={() => { app.beside = 'people'; }} />
{/snippet}
<Page>
  <Stops label={`${club.name}, from start to end`} at="now" bind:this={line} bind:away>
    {#each club.done.toReversed() as one (one.title.id)}
      <Stop id={one.title.id} says={month(-one.ago)} passed>
        <Room><Stack across={!screen.phone}><Thing of={one.title} line={`${mean(one.stars)} stars, ${one.by === YOU ? 'you' : one.by} picked it`} badges={[{ id: 'who', label: and(Object.keys(one.stars)), faces: faces(Object.keys(one.stars)) }]} corners={{ 'top-left': ['who'] }} />
        {#if one.word}<Group down><Bubble line={{ id: one.title.id, from: face(one.word[0]), text: one.word[1] }} /></Group>{/if}</Stack></Room>
      </Stop>
    {/each}
    <Stop id="now" full><Hero place="across" titles={[heroOf(now, { path: club.name, facts: [club.due, club.through ? 'You are through' : club.single ? club.rhythm : `You are at ${club.place(club.mine).toLowerCase()}`], story: club.story || club.line })]} {actions} /></Stop>
    {#each club.parts as part, i (i)}
      {@const at = i + 1}{@const had = at <= club.mine}{@const who = club.there(at)}{@const said = saidAt(at)}
      <Stop id={`part-${at}`} says={club.single ? undefined : at === club.goal ? night ? short(night.days) : 'Next' : had ? 'Done' : undefined} passed={had} close={at < club.all}>
        {@const near = part.art && at <= club.mine + 1}
        <Room><Stack across={!screen.phone}>
          {#if near}<Card shape="wide" caption name={club.place(at)} line={part.name} art={part.art} badges={who.length ? [{ id: 'who', label: and(who), faces: faces(who) }] : []} corners={{ 'top-left': ['who'] }} onclick={() => { if (!had) club.on(); }} />
          {:else}<Stack across gap="nest">{#if who.length}<Heads faces={faces(who)} />{/if}<Named name={club.place(at)} line={who.length ? `${and(who)} ${who.length > 1 || who[0] === YOU ? 'are' : 'is'} here` : at === club.goal ? club.due : undefined} /></Stack>{/if}
          {#if said.length && had}<Group down>{#each said as one (one.id)}<Bubble line={lineOf(one)} you={face(YOU)} onclick={() => app.talk(club)} />{/each}</Group>
          {:else if said.length}<Text quiet>{said.length === 1 ? 'One comment waits here' : `${said.length} comments wait here`}</Text>{/if}
        </Stack></Room>
      </Stop>
    {/each}
    {#each club.nights as one (one.id)}
      <Stop id={`night-${one.id}`} says={short(one.days)}><Room ticket><Stub day={`${one.time}, ${one.line.toLowerCase()}`} line={one.coming.includes(YOU) ? 'You are coming' : 'Are you coming?'} faces={faces(one.coming)} art={wideOf(one.title)} onclick={() => club.come(one)}><Thing of={one.title} shape="wide" art={wideOf(one.title)} caption="inside" onclick={() => club.come(one)} /></Stub></Room></Stop>
    {/each}
    <Stop id="after" says="And then" by="top"><Votes {club} /></Stop>
  </Stops>
</Page>
