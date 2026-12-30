<!-- An invitation into a home, on either side of it: who lives there and your answer, or the one you asked and taking it back. -->
<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { Card, Cell, Cells, Field, Stack } from 'coastal';
  import Again from '../../Again.svelte';
  import type { HomeInvitation } from '#lib/auth/home-profile.js';
  import { message } from '#lib/ui/client.js';
  import { homes } from './homes.svelte';
  import { isPin } from './living';
  import { safe } from './safety.svelte';
  import { written } from 'coastal/plain';
  let { id, user, onback }: { id: string; user: { id: string }; /** It is answered, or no longer there. */ onback: () => void } = $props();
  const asked = $derived(homes.asked.find((one) => one.id === id)), invited = $derived(homes.invited.find((one) => one.id === id));
  let about = $state.raw<HomeInvitation>(), failed = $state(''), pin = $state('');
  const look = async () => { failed = ''; try { about = await homes.invitation(id); } catch (cause) { failed = message(cause); } };
  onMount(() => untrack(() => { if (!invited) return; void safe.read(user.id); void look(); }));
  const day = (at: string) => written(new Date(at), { weekday: 'long', day: 'numeric', month: 'long' });
  const busy = $derived(homes.doing === id || safe.busy === id), must = $derived(!!about?.mustLock && !about.locked), good = $derived(!!about && !about.why && (must || pin ? isPin(pin) : true));
</script>

{#if asked}
  <Stack>
    <Card size="alone" shape="circle" name={asked.name} art={asked.artwork?.image} />
    <Cells label={asked.name} message={`They can say yes until ${day(asked.until)}.`}>
      <Cell icon="close" label="Take the invitation back" {busy} onclick={() => void homes.answerNo(id, onback)} />
    </Cells>
  </Stack>
{:else if invited}
  <Stack>
    <Card size="alone" shape="circle" name={invited.home} art={invited.artwork?.image} />
    <Cells title={`${invited.home} wants you in their home`} state={failed ? 'wrong' : undefined} message={failed || about?.why || (must ? 'An admin needs a PIN to be in someone else’s home.' : about && !about.locked ? 'Without a PIN, everyone in the home can open your account.' : `You can say yes until ${day(invited.until)}.`)}>
      {#if failed}<Again onretry={() => void look()} />{/if}
      {#if about && !about.locked && !about.why}<Cell icon="shield" label="PIN"><Field kind="password" length={4} pattern={'[0-9]{4}'} autocomplete="off" placeholder={must ? 'Four digits' : 'Optional, four digits'} bind:value={pin} /></Cell>{/if}
      <Cell icon="home" label="Join their home" line="You keep your own account" busy={busy || (!about && !failed)} disabled={!good} onclick={() => homes.join(id, pin, onback)} />
      <Cell icon="close" label="No, thanks" disabled={busy} onclick={() => void homes.answerNo(id, onback)} />
    </Cells>
    {#if about?.people.length}<Cells title="Who lives there">{#each about.people as one, at (at)}<Cell icon="user" art={one.artwork?.image} label={one.name} />{/each}</Cells>{/if}
  </Stack>
{/if}
