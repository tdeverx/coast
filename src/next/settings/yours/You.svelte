<!-- Who you are: your picture, what you are called and where, and who lives with you. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Card, Cell, Cells, Field, Stack } from 'coastal';
  import { primaryProfile } from '#lib/auth/home-profile.js';
  import type { UserSettings } from '#lib/server/db/schema.js';
  import { change } from '#lib/ui/client.js';
  import { told } from '../../notes/told';
  import Lines from '../Lines.svelte';
  import { group } from '../list';
  import type { Yours } from '../yours.svelte';
  import Home from './Home.svelte';
  import Invited from './Invited.svelte';
  import { homes } from './homes.svelte';
  import Lock from './Lock.svelte';
  let { settings, user, managed, invites = false, onsees, onopen }: {
    settings: Yours;
    user: { id: string; username: string; settings: UserSettings };
    /** A profile in someone's home, without an account of its own. */
    managed: boolean;
    /** What a member may send. An admin does that in Backstage. */
    invites?: boolean;
    /** To who sees any of this. */
    onsees: () => void;
    onopen: (id: string) => void;
  } = $props();
  const about = $derived(user.settings.profile ?? {}), name = $derived(about.displayName || user.username), home = $derived(!managed && page.data.capabilities?.homeProfiles === true);
  // Also once home profiles are turned on or off right here.
  $effect(() => { const { id } = user; void home; untrack(() => void homes.read(id)); });
  /** You, as the screen that asks who is watching has you: in your own home, or in the one you belong to. */
  const mine = $derived(homes.one(primaryProfile) ?? homes.own[0]);
  const social = $derived(!managed && page.data.capabilities?.social === true), sees = $derived({ public: 'Everyone', friends: 'Friends', private: 'Only you' }[settings.now('audience') as string]);

  const picture = () => onopen('picture');
  const rename = async (text: string) => {
    const displayName = text.trim();
    if (displayName === (about.displayName ?? '')) return;
    const send = () => change('profile', { action: 'display-name', displayName });
    try { await send(); } catch (cause) { told.failed('Your name', cause, send); }
  };
  const tell = async (text: string) => {
    const bio = text.trim();
    if (bio === (about.bio ?? '')) return;
    const send = () => change('profile', { action: 'details', displayName: about.displayName ?? '', bio });
    try { await send(); } catch (cause) { told.failed('Your words', cause, send); }
  };
  const yourself = (what: string, how: Parameters<typeof homes.yourself>[3]) => void homes.yourself(mine!.id, about.displayName ?? '', what, how);
</script>

{#snippet watching()}{#if mine}
  {#if !managed}<Cell icon="smile" label="Nickname"><Field length={60} autocomplete="off" placeholder={name} value={mine.account?.nickname ?? ''} ondone={(text) => { const nickname = text.trim(); if (nickname !== (mine.account?.nickname ?? '')) yourself('Your nickname', { nickname }); }} /></Cell>{/if}
  <Lock locked={mine.locked} keeps={homes.own[0]?.mustLock ? 'An admin needs one in someone else’s home' : undefined} line={managed ? 'Without one, everyone in this home can open your profile' : mine.id === primaryProfile ? 'Without one, your password opens it' : 'Without one, everyone in this home can open your account'} onset={(lock) => yourself('Your PIN', { lock })} />
{/if}{/snippet}

<Stack>
  <Card size="alone" shape="circle" {name} art={about.avatar ?? undefined} action={{ icon: 'image', label: 'Change the picture', onclick: picture }} onclick={picture} />
  <Cells label="You">
    <Cell icon="user" label="Name"><Field length={60} autocomplete="nickname" placeholder={user.username} value={about.displayName ?? ''} ondone={(name) => void rename(name)} /></Cell>
    {#if !managed}
      <Cell icon="atSign" label="Username" value={user.username} />
      <Cell icon="chat" label="About"><Field kind="lines" length={240} placeholder="A few words" value={about.bio ?? ''} ondone={(bio) => void tell(bio)} /></Cell>
      {#if social}<Cell icon="eye" label="Who sees you" value={sees} opens onclick={onsees} />{/if}
    {/if}
  </Cells>
  {#if settings.of(group('watching').settings).length || mine}<Lines of="watching" {settings} children={watching} always />{/if}
  {#if home || homes.own.length || homes.invited.length}<Home {onopen} />{/if}
  {#if invites}<Invited />{/if}
</Stack>
