<!-- One profile in your home, or in the one an admin looks at: who it is, and how much of what you can do is theirs. Your own, and one with an account, say what they are themselves. -->
<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { Cell, Cells, Field, Picker, Stack, Switch } from 'coastal';
  import { ratings, type Profile } from '#lib/auth/home-profile.js';
  import type { UserSettings } from '#lib/server/db/schema.js';
  import { asker } from '../../ask.svelte';
  import { told } from '../../notes/told';
  import Hours from '../../people/Hours.svelte';
  import Handed from '../../people/Links.svelte';
  import Lines from '../Lines.svelte';
  import { homes as mine, insideOf, type Homes } from './homes.svelte';
  import { accountStates, dayOf, endOf, hoursTo, inAccess, inside, shelves, speedOf, speedTo, useOptions, usesOf, using, whoOf } from './living';
  import Lock from './Lock.svelte';
  import { pictureOf } from './picture';
  let { path, user, homes = mine, whose, disabled = false, onopen, onback }: {
    /** Which one, and what of it. */
    path: string[];
    user: { id: string; settings: UserSettings };
    /** Someone else's home, for an admin, and what they are called. A PIN and an account of their own stay between the two of them. */
    homes?: Homes; whose?: string;
    /** Only to look at. */
    disabled?: boolean;
    onopen: (id: string) => void;
    /** It is no longer there. */
    onback: () => void;
  } = $props();
  const id = $derived(path[0]!), one = $derived(homes.one(id)), away = $derived(homes.mine(id)), who = $derived(one && whoOf(one));
  onMount(() => untrack(() => { void homes.read(user.id).then(() => { if (who === 'profile' && !homes.libraries) void homes.look(); }); }));

  const yourself = $derived(user.settings.profile?.displayName ?? '');
  const access = $derived(one?.access), jellyfin = $derived(access?.jellyfin), scope = $derived(homes.scope);
  const waiting = $derived(one?.promotion === 'pending'), held = $derived(disabled || waiting || homes.doing === id), sets = insideOf(untrack(() => homes), () => id);
  const all = $derived(shelves(homes.libraries ?? [], one?.libraries ?? [], whose));
  const none = $derived(homes.libraries && !homes.libraries.length ? (whose ? `${whose} has no libraries to share yet. That takes their own Jellyfin account, and the server’s key.` : 'You have no libraries to share yet. That takes your own Jellyfin account, and an admin who gave Coast the server’s key.') : undefined);

  let drawing = $state(false);
  const picture = async (file?: File) => {
    if (!file || drawing) return;
    drawing = true;
    try { const image = await pictureOf(file); await homes.change(id, 'Their picture', (now) => ({ ...now, artwork: { name: 'Custom image', image } })); } catch (cause) { told.failed('Their picture', cause); } finally { drawing = false; }
  };
  const rename = (name: string) => { if (name.trim() && name.trim() !== one?.name) void homes.change(id, 'Their name', (now) => ({ ...now, name: name.trim() })); };

  let links: string[] = $state.raw([]);
  const promote = async () => { const link = await homes.promote(id); if (link) links = [link]; };
  const askPromote = ({ name }: Profile) => { asker.now = { title: `An account for ${name}?`, message: `${name} gets a link to choose a username and password, which works for a day. History, ratings and lists come along. With their own account they leave your home, and your libraries stay here.`, yes: 'Make a link', run: () => void promote() }; };
  const askOut = ({ name }: Profile) => { asker.now = { title: `Sign ${name} out everywhere?`, message: 'Whatever plays there stops.', yes: 'Sign out', run: () => void homes.signOut(id, name) }; };
  const askUnlink = ({ name }: Profile) => { asker.now = { title: `Take ${name} out of your home?`, message: 'They keep their account and everything in it. Only your home no longer opens it.', yes: 'Take out', danger: true, run: async () => { if (await homes.unlink(id)) onback(); } }; };
  const askLeave = (home: string) => { asker.now = { title: `Leave ${home}’s home?`, message: 'You keep your account and everything in it. Only their home no longer opens it.', yes: 'Leave', danger: true, run: async () => { if (await homes.leave(id)) onback(); } }; };
</script>

{#snippet called(nickname: string, name: string, locked: boolean, line: string)}
  <Cells title="Who is watching" message="What you are called where your home chooses who is watching.">
    <Cell icon="smile" label="Nickname"><Field length={60} autocomplete="off" placeholder={name} value={nickname} ondone={(text) => { if (text.trim() !== nickname) void homes.yourself(id, yourself, 'Your nickname', { nickname: text.trim() }); }} /></Cell>
    <Lock {locked} {line} onset={(lock) => void homes.yourself(id, yourself, 'Your PIN', { lock })} />
  </Cells>
{/snippet}

{#if away}
  <Stack>
    {@render called(away.account?.nickname ?? '', yourself || away.name, away.locked, 'Without one, everyone in this home can open your account')}
    <Cells label="This home"><Cell icon="logout" label="Leave this home" danger busy={homes.doing === id} onclick={() => askLeave(away.home)} /></Cells>
  </Stack>
{:else if !one}
  <Stack><Cells label={whose ? `${whose}’s home` : 'Your home'} state={homes.failed ? 'wrong' : undefined} message={homes.failed || undefined}>
    {#if homes.failed}<Cell icon="refresh" label="Try again" busy={homes.busy} onclick={() => void homes.read()} />
    {:else}<Cell icon="user" label={homes.ready ? 'This profile is no longer there' : 'Looking'} busy={!homes.ready} />{/if}
  </Cells></Stack>
{:else if who === 'you'}
  <Stack>{@render called(one.account?.nickname ?? '', yourself || one.name, one.locked, 'Without one, your password opens it')}</Stack>
{:else if who === 'linked'}
  <Stack>
    <Cells label={one.name} message="They look after their own name, picture and PIN.">
      <Cell icon="atSign" label="Username" value={one.linkedAccount!.username} />
      <Cell icon="shield" label="PIN" value={one.locked ? 'Set' : 'None'} />
    </Cells>
    <Cells label="This profile"><Cell icon="logout" label="Take out of your home" danger busy={homes.doing === id} onclick={() => askUnlink(one)} /></Cells>
  </Stack>
{:else if path[1] === 'jellyfin'}
  <Stack>{#each inside as { id: group } (group)}<Lines of={group} settings={sets} disabled={held} />{/each}</Stack>
{:else if access}
  <Stack>
    <Cells label={one.name} message={waiting ? `They have a link to make their own account. Until they do, or ${whose ?? 'you'} ${whose ? 'takes' : 'take'} it back, nothing here can change.` : undefined}>
      <Cell icon="user" art={one.artwork?.image} label="Picture" busy={drawing} disabled={held}><Field kind="file" accept="image/png,image/jpeg,image/webp,image/gif" onfiles={(files) => void picture(files[0])} /></Cell>
      <Cell icon="user" label="Name" disabled={held}><Field required length={60} autocomplete="off" value={one.name} ondone={rename} /></Cell>
      {#if !whose}<Lock locked={one.locked} disabled={held} onset={(lock) => void homes.change(id, 'Their PIN', (now) => ({ ...now, locked: lock.locked }), lock)} />{/if}
    </Cells>
    <Cells title="What they can do" message={none ?? `Never more than ${whose ? `${whose} can` : 'you can yourself'}.`}>
      <Picker icon="layers" label="They can use" disabled={held} options={useOptions(scope, whose)} all="Everything" empty="Nothing" bind:value={() => usesOf(access, scope), (to) => void homes.change(id, 'What they can use', using(to as string[], scope))} />
      <Picker icon="library" label="Libraries" disabled={held || !all.length} busy={homes.looking} options={all} all="All of them" empty="None" bind:value={() => one.libraries, (to) => void homes.change(id, 'Their libraries', (now) => ({ ...now, libraries: to as string[] }))} />
      {#if homes.silent}<Cell icon="refresh" label="Look for libraries again" line={homes.silent} long busy={homes.looking} onclick={() => void homes.look()} />{/if}
      <Picker icon="shield" label="Age" disabled={held} options={ratings.map(({ id, label }) => ({ value: id, label }))} bind:value={() => one.maximumRating, (to) => void homes.change(id, 'Their age', (now) => ({ ...now, maximumRating: to as Profile['maximumRating'] }))} />
      <Cell icon="eyeOff" label="Hide without an age" disabled={held}><Switch label="Hide without an age" bind:on={() => one.hideUnrated, (on) => void homes.change(id, 'Hide without an age', (now) => ({ ...now, hideUnrated: on }))} /></Cell>
      <Cell icon="globe" label="Speed away from home" disabled={held}><Field kind="number" min={0.1} max={scope?.maxBitrateMbps} step={0.1} placeholder={whose ? `As ${whose}’s` : 'As yours'} note="Mbps" value={speedOf(jellyfin?.RemoteClientBitrateLimit)} ondone={(text) => { const to = speedTo(text); if (to !== (jellyfin?.RemoteClientBitrateLimit || undefined)) void homes.change(id, 'Their speed', inAccess(({ jellyfin }) => ({ jellyfin: { ...jellyfin, RemoteClientBitrateLimit: to } }))); }} /></Cell>
      <Cell icon="calendar" label="Until" disabled={held}><Field kind="date" min={dayOf(new Date().toISOString())} max={dayOf(scope?.expiresAt ?? null) || undefined} placeholder="No end" value={dayOf(access.expiresAt)} ondone={(day) => { if (day !== dayOf(access.expiresAt)) void homes.change(id, 'Their last day', inAccess(() => ({ expiresAt: endOf(day, scope?.expiresAt ?? null) }))); }} /></Cell>
      <Cell icon="server" label="More in Jellyfin" opens disabled={held} onclick={() => onopen('jellyfin')} />
    </Cells>
  </Stack>
  <Stack>
    <Hours value={jellyfin?.AccessSchedules ?? []} zone={access.jellyfinTimeZone ?? ''} disabled={held} onchange={(value, zone) => void homes.change(id, 'Their hours', hoursTo(value, zone))} />
    <Cells title="Jellyfin account" message="Coast makes one for them, so what you set here holds there too.">
      <Cell icon="server" label={one.jellyfinStatus && one.jellyfinStatus !== 'pending' ? 'Bring it up to date' : 'Make it'} value={one.jellyfinStatus && (accountStates[one.jellyfinStatus] ?? 'Busy')} busy={homes.doing === id} disabled={held || access.suspended || !one.libraries.length} onclick={() => void homes.sync(id)} />
    </Cells>
    <Cells label="This profile">
      <Cell icon="pause" label="Pause" line={access.adminSuspended && !whose ? 'An admin did this' : 'They can’t sign in'} disabled={held || (access.adminSuspended && !whose)}><Switch label="Pause" bind:on={() => access.suspended, (on) => void homes.change(id, on ? 'Pausing' : 'Letting them back in', inAccess(() => ({ suspended: on })))} /></Cell>
      <Cell icon="logout" label="Sign out everywhere" disabled={disabled || homes.doing === id} onclick={() => askOut(one)} />
      {#if waiting && !whose}<Cell icon="close" label="Take the link back" line="They stay in your home" disabled={homes.doing === id} onclick={() => void homes.keep(id)} />{/if}
      {#if !whose}<Cell icon="userCheck" label={waiting ? 'Make a new link' : 'Give them their own account'} line={waiting ? 'The old one stops working' : 'They keep everything'} disabled={homes.doing === id || access.suspended} onclick={() => askPromote(one)} />{/if}
    </Cells>
  </Stack>
{/if}

<Handed {links} onclose={() => (links = [])} />
