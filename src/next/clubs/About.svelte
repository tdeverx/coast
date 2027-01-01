<!-- All there is to set about a club: what it is called, who is in it and how far they are, what it is on, what the others see of you, and the way out. Only who looks after it can change what is everyone's. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Cell, Cells, Divider, Field, Stack, Switch, Waiting } from 'coastal';
  import { most, type ClubCommand, type Member, type Round } from '#lib/clubs/model.js';
  import { asker } from '../ask.svelte';
  import type { Hub } from '../hub/hub.svelte';
  import { iconOf } from '../pictures';
  import { shownOf } from '../titles';
  import { about } from '../together/model';
  import Trouble from '../Trouble.svelte';
  import { farOf, waitsOf } from './far';
  import Near from './Near.svelte';
  import { names, others } from './words';
  let { hub, id }: { hub: Hub; id: string } = $props();
  const { clubs } = $derived(hub), club = $derived(clubs.page(id));
  let near = $state<Near>(), failed = $state(false), asking = $state(false), name = $state<string>();
  const load = async () => { failed = false; try { await clubs.look(id); } catch { failed = true; } };
  $effect(() => { void id; untrack(() => void load()); });
  const tell = (command: ClubCommand, what?: string) => void clubs.tell(id, command, what);
  const sure = (title: string, message: string, yes: string, command: ClubCommand, what: string) => { asker.now = { title, message, yes, danger: true, run: () => tell(command, what) }; };
  /** How far someone is in what they have begun of it. Nothing of who keeps that to themselves. */
  const far = ({ id }: Member) => {
    const all = (club?.rounds ?? []).flatMap(({ title, far }) => { const one = far.find((far) => far.id === id); return one ? [{ name: shownOf(title).name, one }] : []; }), begun = all.filter(({ one }) => one.through || one.place);
    return begun.map(({ name, one }) => (club!.rounds.length > 1 ? `${name}: ${farOf(one)}` : farOf(one))).join(', ') || (all.length ? 'Not begun' : undefined);
  };
  /** Who else of your friends there is to ask. */
  const left = $derived(hub.friends.accounts.filter((one) => ![...(club?.members ?? []), ...(club?.asked ?? [])].some(({ id }) => id === one.id)));
  const rename = (to: string) => { name = undefined; if (to.trim() && to.trim() !== club?.name) tell({ action: 'rename', name: to.trim() }, 'The name'); };
  const finish = ({ id: track, title }: Round) => { asker.now = { title: `Are you all done with ${shownOf(title).name}?`, message: 'It moves up the line, with everything you said about it and what everyone gave it.', yes: 'We finished it', run: () => tell({ action: 'finish', track }, 'Finishing it') }; };
</script>

{#snippet friends()}{#each left as { id, name, art } (id)}<Cell {art} icon={art ? undefined : 'user'} label={name} disabled={clubs.busy} onclick={() => tell({ action: 'ask', friends: [id] }, `Asking ${name}`)} />{/each}<Near {hub} bind:this={near} onfound={({ id, username }) => tell({ action: 'ask', friends: [id] }, `Asking ${username}`)} />{/snippet}
{#if !club}{#if failed}<Trouble what="This club" onretry={load} />{:else}<Waiting as="tiles" />{/if}
{:else}<Stack>
  {#if club.runs}<Cells label="Its name"><Cell icon="uppercase" label="Name"><Field label="What the club is called" length={most.name} bind:value={() => name ?? club.name, (to) => { name = to; }} ondone={rename} /></Cell></Cells>{/if}

  <Stack onsend={() => void near?.ask()}><Cells title="Who is in it">
    {#each club.members as one (one.id)}
      {#snippet does()}
        {#if club.owns}<Cell icon="key" label="Hand the club over" line="They look after it from then on" onclick={() => sure(`Hand ${club.name} to ${one.username}?`, `From then on ${one.username} looks after it, and only they can give it back.`, 'Hand it over', { action: 'hand', person: one.id }, 'Handing it over')} />{/if}
        {#if !one.owner}<Cell icon="minusCircle" label="Take them out" danger onclick={() => sure(`Take ${one.username} out?`, 'What they said stays. They can be asked again.', 'Take them out', { action: 'remove', person: one.id }, 'Taking them out')} />{/if}
      {/snippet}
      <Cell art={one.avatar ?? undefined} icon={one.avatar ? undefined : 'user'} label={one.mine ? 'You' : one.username} line={far(one)} value={one.owner ? 'Owner' : undefined} menu={!one.mine && club.runs && (club.owns || !one.owner) ? does : undefined} />
    {/each}
    {#each club.asked as one (one.id)}
      {#snippet undo()}<Cell icon="minusCircle" label="Take the invite back" onclick={() => tell({ action: 'remove', person: one.id }, 'Taking it back')} />{/snippet}
      <Cell art={one.avatar ?? undefined} icon={one.avatar ? undefined : 'user'} label={one.username} value="Asked" menu={club.runs ? undo : undefined} />
    {/each}
    {#if club.runs && club.members.length + club.asked.length < most.people}<Cell icon="plus" label="Ask someone" details={friends} bind:open={asking} />{/if}
  </Cells></Stack>

  <Cells title="What you are on">
    {#each club.rounds as round (round.id)}
      {@const title = shownOf(round.title)}
      {#snippet does()}
        <Cell icon="chat" label="Comments" onclick={() => hub.talk({ view: 'club', club: { id, name: club.name }, track: round.id, title: about(title) })} />
        {#if club.runs}<Divider /><Cell icon="check" label="We finished it" onclick={() => finish(round)} /><Cell icon="minusCircle" label="Take it off" danger onclick={() => sure(`Take ${title.name} off?`, 'Everything you said about it in this club goes with it. This can’t be undone.', 'Take it off', { action: 'drop', track: round.id }, 'Taking it off')} />{/if}
      {/snippet}
      <Cell art={title.tall || undefined} icon={iconOf(title.kind)} label={title.name} line={waitsOf(round.waiting, round.opens) ?? (round.by ? `${round.by} picked it` : undefined)} menu={does} />
    {/each}
    {#if club.runs && club.rounds.length < most.tracks}<Cell icon="plus" label="Begin something" opens onclick={() => clubs.open('begin', id)} />{/if}
    <Cell icon="thumbsUp" label="Suggest something" opens onclick={() => clubs.open('suggest', id)} />
  </Cells>

  <Cells title="For you" message={club.shares ? 'They see where you are in what the club is on, and the stars you gave it. Nothing else.' : 'Nobody sees where you are, or what you gave it.'}>
    <Cell icon="eye" label="Show how far you are"><Switch label="Show how far you are" bind:on={() => club.shares, (on) => tell({ action: 'show', on }, 'That switch')} /></Cell>
  </Cells>
  {#if club.owns}<Cells title="For everyone" message="Ask people in, begin and finish things, and change the name.">
    <Cell icon="friends" label="Everyone can run it"><Switch label="Everyone can run it" bind:on={() => club.shared, (on) => tell({ action: 'share', on }, 'That switch')} /></Cell>
  </Cells>{/if}

  <Cells label="The way out">
    <Cell icon="exit" label="Leave the club" danger onclick={() => sure(`Leave ${club.name}?`, !others(club.members).length ? 'You are the last one in it, so the club goes with you. This can’t be undone.' : club.owns ? `What you said stays. ${names(others(club.members).slice(0, 1))} looks after it from then on.` : 'What you said stays. You can be asked again.', 'Leave', { action: 'leave' }, 'Leaving')} />
    {#if club.owns && others(club.members).length}<Cell icon="trash" label="End the club" danger onclick={() => sure(`End ${club.name}?`, 'All of it goes for everyone: what you said, what you voted on and what you finished. This can’t be undone.', 'End it', { action: 'end' }, 'Ending it')} />{/if}
  </Cells>
</Stack>{/if}
