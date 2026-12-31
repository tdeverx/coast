<!-- The page of one party in the hub: who is in it and what you can do about it. Once you are in and its film plays here, also what everyone feels, what is next and who else could come. The picture of the film is in the corner behind it, which is up to the side. -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import { Button, Card, Crowd, Rows, Section, Stack, Surface, Swap, reactions, type NoteContent } from 'coastal';
  import { canInviteToParty, partyLine, sayInParty, syncedPlayer } from '#lib/playback/synced/client.svelte.js';
  import { told } from '../notes/told';
  import { iconOf } from '../pictures';
  import { plays } from '../plays.svelte';
  import { shownOf } from '../titles';
  import type { PartyPage } from './going.svelte';
  import PartyOptions from './PartyOptions.svelte';
  import type { Hub } from './hub.svelte';
  import { feltBy, lineOf } from './party';
  let { hub, party, strip = false }: { hub: Hub; party: PartyPage; /** Beside the strip, where one you are in starts with only who is there and the line about it, which leads to the rest. */ strip?: boolean } = $props();
  const { going, friends } = $derived(hub);
  const felt = $derived(party.here ? feltBy(partyLine.messages) : undefined);
  const people = $derived(party.people.map(({ userId, username, avatar }) => ({ name: username, art: avatar ?? undefined, line: lineOf(userId, party.room.hostId, party.here ? syncedPlayer.room ?? undefined : undefined), sign: felt?.get(userId),
    open: friends.of(userId) && (() => (hub.open ? hub.meet(userId) : hub.peek('friends', [userId]))) })));
  /** by hand: as many as stand in the side without scrolling far */
  const next = $derived((party.here && plays.with?.after || []).slice(0, 3).map((item) => shownOf(item)));
  const inside = $derived(new Set(party.people.map(({ userId }) => userId))), asked = $derived(new Set(party.asked.map(({ userId }) => userId)));
  const others = $derived(party.here && canInviteToParty() ? friends.around.filter(({ id }) => !inside.has(id)).map(({ id, note }): NoteContent => (asked.has(id) ? { ...note, sign: undefined, line: 'Invited', actions: undefined } : { ...note, sign: undefined, actions: [{ text: 'Invite', tone: 'success', run: () => void going.invite(id) }] })) : []);
  /** The host can turn off what is said in it, and that goes for this too. */
  const feels = $derived(party.here && syncedPlayer.room?.settings.chat !== false);
  const feel = (sign: string) => void sayInParty({ emoji: sign }).catch((cause) => told.failed('Your reaction', cause));
  let more = $state(false);
  // On its way out it stays as it was.
  $effect.pre(() => { if (hub.place === 'party') more = !!hub.at[1]; });
  const brief = $derived(strip && party.here && !more);
</script>

{#snippet signs()}<Surface material="glass" size="row" nest><Stack across spread gap="nest">{#each reactions as { sign, label } (sign)}<Button bare material="none" {sign} {label} onclick={() => feel(sign)} />{/each}</Stack></Surface>{/snippet}
{#snippet rest()}
  {#if next.length}<Section title="Up next">{#each next as { id, name, thumbs, line, kind, href } (id)}<Card shape="wide" art={thumbs} icon={iconOf(kind)} {name} caption {line} {href} onclick={(event) => { if (event.metaKey || event.ctrlKey) return; event.preventDefault(); void goto(href); }} />{/each}</Section>{/if}
  {#if others.length}<Stack><Rows named label="Ask someone in" notes={others} /></Stack>{/if}
  {#if party.here && syncedPlayer.room}<Stack><PartyOptions room={syncedPlayer.room} going={hub.going} /></Stack>{/if}
{/snippet}

<Stack>
  <Crowd label={`In ${party.name}`} {people} />
  <Rows label="This party" notes={[going.line(party, brief ? hub.more : undefined)]} />
  {#if feels && !strip}{@render signs()}{/if}
</Stack>
{#if strip}<Swap fit="high" what={brief ? undefined : 'rest'}>{#snippet children()}<Stack>{#if feels}{@render signs()}{/if}{@render rest()}</Stack>{/snippet}</Swap>{:else}{@render rest()}{/if}
