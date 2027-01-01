<!-- A club as a large card: behind its name lean the titles it has had, is on and might do next, and pointed at they move. What it leads with is the next evening. -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import { Button, Card } from 'coastal';
  import type { ClubTile } from '#lib/clubs/model.js';
  import { useHub } from '../hub/hub.svelte';
  import { picturesOf } from '../pictures';
  import { shownOf } from '../titles';
  import { faces } from '../together/words';
  import { meetsOf, names, onOf, others, planFor } from './words';
  let { club, whole = false }: { club: ClubTile; /** At the top of its own page: as wide as that, and with who is in it in place of the way there. */ whole?: boolean } = $props();
  const hub = useHub(), { planning } = hub;
  const night = $derived(hub.clubs.nights(club.id)[0]), own = $derived(night && planning.own(night)), coming = $derived(!!night && (planning.mine(night) || own?.answer === 'yes'));
  const arts = $derived(club.wall.flatMap((item) => picturesOf(item, false).slice(0, 1))), who = $derived(others(club.members));
  const open = () => void goto(`/clubs/${club.id}`);
  /** One that is yours, or whose time is still being chosen, has more to it than a yes. */
  const come = () => { if (!night) return; if (!own || night.slots.length) hub.plan(`party:${night.id}`); else void planning.tell(night, { action: 'answer', answer: coming ? 'no' : 'yes' }, 'That answer'); };
  const about = () => hub.clubs.open('about', club.id);
  const leads = $derived(!planning.can ? whole ? { icon: 'friends' as const, label: 'Who is in it', onclick: about } : { icon: 'info' as const, label: 'Open the club' }
    : !night ? { icon: 'calendar' as const, label: 'Plan a night', onclick: () => planFor(hub, club) }
    : night.slots.length && !planning.mine(night) ? { icon: 'clock' as const, label: coming ? 'You said when' : 'When can you?', pressed: coming, onclick: come }
    : { icon: 'check' as const, label: coming ? 'You’re coming' : 'I’m coming', pressed: coming, onclick: come });
  const chat = () => hub.talk({ view: 'chat', club: { id: club.id, name: club.name }, title: { id: club.id, name: club.name, href: `/clubs/${club.id}`, wide: club.now[0] ? shownOf(club.now[0].title).wide : '' } });
</script>

{#snippet does()}
  {#if !whole && planning.can}<Button bare material="none" icon="info" label="Open the club" onclick={open} />{/if}
  <Button bare material="none" icon="chat" label={club.fresh ? `Group chat, ${club.fresh} new` : 'Group chat'} count={club.fresh} onclick={chat} />
  {#if whole && planning.can}<Button bare material="none" icon="friends" label="Who is in it" onclick={about} />{/if}
{/snippet}
<Card across={whole} size="large" shape="wide" name={club.name} line={night ? meetsOf(night) : onOf(club.now.map(({ title }) => shownOf(title).name))}
  badges={who.length ? [{ id: 'who', label: names(who), faces: faces(who) }] : []} corners={{ 'top-left': ['who'] }} {leads} {does} wall={arts}
  onclick={whole ? undefined : open} />
