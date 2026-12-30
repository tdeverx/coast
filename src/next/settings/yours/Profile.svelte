<!-- One profile in your home, or in the one an admin looks at: who it is, and how much of what you can do is theirs. One with an account says what they are themselves. -->
<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { Button, Card, Cell, Cells, Dialog, Field, Picker, Stack, Switch } from 'coastal';
  import Again from '../../Again.svelte';
  import { profileArtwork, ratings, type Profile } from '#lib/auth/home-profile.js';
  import { asker } from '../../ask.svelte';
  import Hours from '../../people/Hours.svelte';
  import Handed from '../../people/Links.svelte';
  import Lines from '../Lines.svelte';
  import { homes as mine, insideOf, type Homes } from './homes.svelte';
  import { accountStates, dayOf, endOf, handsOver, hoursTo, inAccess, inside, shelves, speedOf, speedTo, useOptions, usesOf, using, whoOf } from './living';
  import Lock from './Lock.svelte';
  import Picture from './Picture.svelte';
  import { safe } from './safety.svelte';
  import { written } from 'coastal/plain';
  let { path, user, homes = mine, whose, disabled = false, onopen, onback }: {
    /** Which one, and what of it. */
    path: string[];
    user: { id: string };
    /** Someone else's home, for an admin, and what they are called. A PIN and an account of their own stay between the two of them. */
    homes?: Homes; whose?: string;
    /** Only to look at. */
    disabled?: boolean;
    onopen: (id: string) => void;
    /** It is no longer there. */
    onback: () => void;
  } = $props();
  const id = $derived(path[0]!), one = $derived(homes.one(id)), away = $derived(homes.mine(id)), who = $derived(one && whoOf(one));
  onMount(() => untrack(() => { if (!whose) void safe.read(user.id); void homes.read(user.id).then(() => { if (who === 'profile' && !homes.libraries) void homes.look(); }); }));

  const access = $derived(one?.access), jellyfin = $derived(access?.jellyfin), scope = $derived(homes.scope);
  const waiting = $derived(one?.promotion === 'pending'), held = $derived(disabled || waiting || homes.doing === id), sets = insideOf(untrack(() => homes), () => id);
  const all = $derived(shelves(homes.libraries ?? [], one?.libraries ?? [], whose));
  const none = $derived(homes.libraries && !homes.libraries.length ? (whose ? `${whose} has no libraries to share yet. That takes their own Jellyfin account, and the server’s key.` : 'You have no libraries to share yet. That takes your own Jellyfin account, and an admin who gave Coast the server’s key.') : undefined);

  const picture = () => onopen('picture');
  const wear = (image: string) => homes.wear(id, profileArtwork(image));
  const rename = (name: string) => { if (name.trim() && name.trim() !== one?.name) void homes.change(id, 'Their name', (now) => ({ ...now, name: name.trim() })); };

  let links: string[] = $state.raw([]);
  // The link, and with it whether they get to play from this server. That is an admin's to say, so an owner who is one says it right here.
  let promoting = $state(false), library = $state(false);
  const made = $derived(!!one?.libraries.length && ['complete', 'applying'].includes(one?.jellyfinStatus ?? '')), giving = $derived(homes.gives ? 'Give library access' : 'Ask for library access');
  const askPromote = () => { library = false; promoting = true; };
  const promote = async () => { promoting = false; const link = await homes.promote(id, library && made); if (link) links = [link]; };
  const day = (at: string) => written(new Date(at), { weekday: 'long', day: 'numeric', month: 'long' });
  const askGive = async ({ name }: Profile) => { const preview = await homes.handing(id); if (preview) asker.now = { title: `Give ${name} your home?`, message: handsOver(preview, true), yes: 'Offer it', run: () => homes.offer(id) }; };
  const askTake = async (home: string) => { const preview = await homes.handing(id); if (preview) asker.now = { title: `Take over ${home}’s home?`, message: handsOver(preview, false), yes: 'Take it over', run: () => homes.accept(id, onback) }; };
  const askOut = ({ name }: Profile) => { asker.now = { title: `Sign ${name} out everywhere?`, message: 'Whatever plays there stops.', yes: 'Sign out', run: () => void homes.signOut(id, name) }; };
  const askUnlink = ({ name }: Profile) => { asker.now = { title: `Take ${name} out of your home?`, message: 'They keep their account and everything in it. Only your home no longer opens it.', yes: 'Take out', danger: true, run: async () => { if (await homes.unlink(id)) onback(); } }; };
  const askLeave = (home: string) => { asker.now = { title: `Leave ${home}’s home?`, message: 'You keep your account and everything in it. Only their home no longer opens it.', yes: 'Leave', danger: true, run: async () => { if (await homes.leave(id)) onback(); } }; };
</script>

{#if away}
  <Stack>
    {#if away.handover}<Cells title={`${away.home} wants to give you this home`} message={`You can say yes until ${day(away.handover)}.`}>
      <Cell icon="home" label="Take it over" line="It first says what changes" busy={homes.doing === id || safe.busy === id} onclick={() => void askTake(away.home)} />
      <Cell icon="close" label="No, thanks" disabled={homes.doing === id || safe.busy === id} onclick={() => void homes.end(id)} />
    </Cells>{/if}
    <Cells label="This home"><Cell icon="logout" label="Leave this home" danger busy={homes.doing === id} onclick={() => askLeave(away.home)} /></Cells>
  </Stack>
{:else if !one}
  <Stack><Cells label={whose ? `${whose}’s home` : 'Your home'} state={homes.failed ? 'wrong' : undefined} message={homes.failed || undefined}>
    {#if homes.failed}<Again busy={homes.busy} onretry={() => void homes.read()} />
    {:else}<Cell icon="user" label={homes.ready ? 'This profile is no longer there' : 'Looking'} busy={!homes.ready} />{/if}
  </Cells></Stack>
{:else if who === 'you'}
  <Stack><Cells label={one.name} message="What they are called and their PIN are their own to set."><Cell icon="shield" label="PIN" value={one.locked ? 'Set' : 'None'} /></Cells></Stack>
{:else if who === 'linked'}
  <Stack>
    <Cells label={one.name} message="They look after their own name, picture and PIN.">
      <Cell icon="atSign" label="Username" value={one.linkedAccount!.username} />
      <Cell icon="shield" label="PIN" value={one.locked ? 'Set' : 'None'} />
    </Cells>
    <Cells label="This profile" message={one.handover ? `${one.name} can take over your home until ${day(one.handover)}.` : undefined}>
      {#if one.handover}<Cell icon="close" label="Take the offer back" line="Your home stays yours" disabled={homes.doing === id} onclick={() => void homes.end(id)} />
      {:else}<Cell icon="home" label="Give them your home" line="They look after everyone in it" busy={safe.busy === id} disabled={homes.doing === id} onclick={() => void askGive(one)} />{/if}
      <Cell icon="logout" label="Take out of your home" danger busy={homes.doing === id} onclick={() => askUnlink(one)} />
    </Cells>
  </Stack>
{:else if path[1] === 'picture'}<Picture name={one.name} face={one.artwork?.image} pack={path[2]} page={!!whose} {wear} {onopen} />
{:else if path[1] === 'jellyfin'}
  <Stack>{#each inside as { id: group } (group)}<Lines of={group} settings={sets} disabled={held} />{/each}</Stack>
{:else if access}
  <Stack>
    <Card size="alone" shape="circle" name={one.name} art={one.artwork?.image} action={held ? undefined : { icon: 'image', label: 'Change the picture', onclick: picture }} onclick={held ? undefined : picture} />
    <Cells label={one.name} message={waiting ? `They have a link to make their own account. Until they do, or ${whose ?? 'you'} ${whose ? 'takes' : 'take'} it back, nothing here can change.` : undefined}>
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
      {#if !whose}<Cell icon="userCheck" label={waiting ? 'Make a new link' : 'Give them their own account'} line={waiting ? 'The old one stops working' : 'History, ratings and lists come along'} disabled={homes.doing === id || access.suspended} onclick={() => askPromote()} />{/if}
    </Cells>
  </Stack>
{/if}

<Dialog bind:open={promoting} title={`An account for ${one?.name ?? ''}?`} message={`${one?.name ?? ''} gets a link to choose a username and password, which works for a day. History, ratings and lists come along, and they stay in your home. Playing from this server doesn’t come along by itself.`} onsend={() => void promote()}>
  <Cells material="fill"><Cell icon="library" label={giving} disabled={!made} line={!made ? one?.libraries.length ? 'Make their Jellyfin account first' : 'They have no libraries yet' : homes.gives ? 'The same libraries as now' : 'An admin says yes or no'}><Switch label={giving} bind:on={library} /></Cell></Cells>
  {#snippet actions()}<Button label="Cancel" onclick={() => (promoting = false)} /><Button tinted submit label="Make a link" />{/snippet}
</Dialog>

<Handed {links} onclose={() => (links = [])} />
