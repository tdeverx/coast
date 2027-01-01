<!-- One person: who they are here, what they can do and why. An admin gets everything, so for them there is only the account. -->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { Button, Cell, Cells, Dialog, Field, Picker, Stack, Switch, Waiting } from 'coastal';
  import Again from '../Again.svelte';
  import type { Hours, Right, RightValue } from '#lib/auth/rights.js';
  import { managedRights, rightOf, says } from '#lib/auth/rights.js';
  import { message } from '#lib/ui/client.js';
  import { asker } from '../ask.svelte';
  import { didWords, endOf, held, heldLine, iconOf, labelOf, lengths, lines, meant, member, nameOf, newLine, outside, reach, reachCount, said, seen, terms, told, underway, until, type Exception, type Someone } from './access';
  import type { People } from './roster.svelte';
  import Allowance from './Allowance.svelte';
  import Finer from './Finer.svelte';
  import Household from './Household.svelte';
  import Password from './Password.svelte';
  import RightLine from './RightLine.svelte';
  import Speed from './Speed.svelte';
  import { fullDay } from '../when';
  let { who, people, finer = false, busy, hours, onmove, onpath, ongone }: {
    who: Someone; people: People; busy: boolean;
    /** The page with the rest of what Jellyfin can do. */
    finer?: boolean;
    /** Draws the hours someone can play in, for whoever has a way to change them. */
    hours?: Snippet<[value: Hours, disabled: boolean, onchange: (value: Hours) => void, everyone?: { on: boolean; onchange: (on: boolean) => void }]>;
    onmove: (who: Someone[], to: string | null) => void;
    onpath: (path: string[]) => void;
    /** Their account was deleted. */
    ongone: () => void;
  } = $props();
  $effect(() => { const { id } = who; untrack(() => void people.read(id)); });

  const name = $derived(nameOf(who)), off = $derived(!who.mayChange), group = $derived(people.group(who.groupId)), home = $derived(people.one(who.homeOf));
  const has = $derived(people.has(who.id)), details = $derived(people.details(who.id)), isMember = $derived(who.role === 'user');
  /** Your own email is yours, and the owner's speed is the owner's. The rest about an account follows who may change it. */
  const behind = $derived(people.behind(who.id)), me = $derived(who.id === people.you.id), shut = $derived(isMember && !home && who.managed && details ? outside(details) : undefined);
  const mail = (email: string) => { if (email.trim() !== (behind?.email ?? '')) void people.email(who, email.trim()); };
  let secret = $state(false);
  const own = $derived(has?.exceptions ?? []), of = (right: string) => own.find((one) => one.right === right);
  const usual = $derived(group?.name ?? 'what they had'), parts = $derived(lines(!!has?.managed));
  const deep = $derived(finer && isMember && !!has?.managed);
  const set = (right: string, value: RightValue, end = of(right)?.until ?? null) => {
    // Left to the server is what it is without anything of their own.
    if (value === null && rightOf(right)?.kind === 'feature') { if (of(right)) void people.back(who, right); return; }
    void people.set(who, right, value, end && new Date(end) > new Date() ? end : null);
  };
  /** Whether it is the server's to say, once nothing of their own is in the way. */
  const server = (right: Right) => !!has && right.kind === 'feature' && (has.group && !of(right.id) ? right.read(has.group) : right.read(has.now)) === null;
  /** Why it is not simply what the group says, and whether Jellyfin has it yet. */
  const why = (right: Right, one?: Exception) => {
    const late = has && underway(right, has) && (details?.remoteFailure ? 'Jellyfin didn’t take it' : 'on its way to Jellyfin');
    return [one ? `Only for ${name}` : late && group && `${group.name} says ${says(right, right.read(meant(has!)), people.names)}`, one?.until && until(one.until).replace(/^./, (first) => first.toLowerCase()), late].filter(Boolean).join(', ') || undefined;
  };
  const late = $derived(!!has && !details?.remoteFailure && managedRights.some((right) => underway(right, has)));
  $effect(() => { if (!late && !shut?.late) return; const { id } = who, timer = setInterval(() => { if (!document.hidden) void people.read(id); }, 5000); return () => clearInterval(timer); });
  /** The list of everyone says more about each, for as long as it is in there. */
  const changed = $derived(told((details?.audit ?? []).map((one) => people.did.find(({ id }) => id === one.id) ?? one)).slice(0, 6));

  const role = (to: string) => {
    if (to === (isMember ? 'member' : 'admin')) return;
    asker.now = to === 'admin' ? { title: `Make ${name} an admin?`, message: `They get everything there is to watch and do, and these parts of the server: ${reach(people.areas!)}. They sign in again.`, yes: 'Make admin', run: () => void people.role(who, 'admin') }
      : { title: `Make ${name} a member again?`, message: 'They no longer get to any part of the server. They sign in again.', yes: 'Make member', run: () => void people.role(who, 'user') };
  };
  const remove = () => { asker.now = { title: `Delete ${name}?`, message: `Their history, lists and ratings go too. ${who.managed ? 'Their account in Jellyfin stays. ' : ''}This can’t be undone.`, yes: 'Delete', danger: true, run: () => void people.remove(who).then((gone) => { if (gone) ongone(); }) }; };
  const once = () => { asker.now = { title: `Turn off the second step of ${name}?`, message: 'For someone who lost their app and their recovery codes. Make sure it is really them: after this their password is enough.', yes: 'Turn off', danger: true, run: () => void people.once(who) }; };
  const signOut = () => { asker.now = { title: `Sign ${name} out everywhere?`, message: 'They sign in again on every device, and every app they let in loses its key.', yes: 'Sign out', run: () => void people.signOut(who) }; };

  let handing = $state(false), word = $state(''), sending = $state(false), wrong = $state('');
  const hand = async () => {
    if (!word || sending) return;
    sending = true; wrong = '';
    try { await people.hand(who, word); handing = false; } catch (cause) { wrong = message(cause); } finally { sending = false; }
  };
  const ends = $derived(who.expiresAt ? [{ value: 'now', label: member(who.expiresAt) }, ...terms] : terms);
</script>

{#snippet waiting()}<Waiting as="tiles" />{/snippet}
<!-- A profile in someone's home has none of these: it goes by the home. -->
{#snippet more()}{#if !home}
  {#if behind}<Speed {who} {people} {behind} disabled={off && !(me && who.owner)} />{/if}
  {#if details && isMember}<Allowance {who} {people} {details} disabled={off} />{/if}
  {#if details?.homeProfileCount && !me}<Household homes={people.home(who.id)} onopen={(id) => onpath(['person', who.id, 'home', id])} />{/if}
{/if}{/snippet}
{#snippet line(right: Right, idle = false)}{@const one = of(right.id)}<RightLine {right} value={people.value(who.id, right.id)} server={server(right)} libraries={people.libraries(details?.authority)} names={people.names} line={why(right, one)} disabled={off || idle} onreset={!off && one ? () => void people.back(who, right.id) : undefined} onchange={(value) => set(right.id, value)} />{/snippet}

{#if deep}<Stack><Finer value={(right) => people.value(who.id, right.id)} {line} /></Stack>{:else}<Stack>
  <Cells label={name} message={said(who, people)}>
    {#if name !== who.username}<Cell icon="atSign" label="Username" value={who.username} />{/if}
    {#if home}<Cell icon="home" label="Profile in" value={`${nameOf(home)}’s home`} opens onclick={() => onpath(['person', home.id])} />
    {:else}<Picker icon="shield" label="Role" disabled={off || (isMember && !people.may.makeAdmins)} options={who.owner ? [{ value: 'owner', label: 'Owner' }] : [{ value: 'member', label: 'Member' }, { value: 'admin', label: 'Admin' }]} bind:value={() => (who.owner ? 'owner' : isMember ? 'member' : 'admin'), (to) => role(to as string)} />{/if}
    {#if isMember}
      <Picker icon="friends" label="Group" disabled={off} {busy} options={[{ value: 'none', label: 'No group' }, ...people.groups.map(({ id, name }) => ({ value: id, label: name }))]} bind:value={() => who.groupId ?? 'none', (to) => { const next = to === 'none' ? null : (to as string); if (next !== who.groupId) onmove([who], next); }} />
      <Picker icon="calendar" label="Member" disabled={off} options={ends} empty="No end" bind:value={() => (who.expiresAt ? 'now' : ''), (to) => { if (to !== 'now' && (to || who.expiresAt)) void people.lasts(who, endOf(to as string)); }} />
    {:else}<Cell icon="shield" label={who.owner ? 'Gets to' : 'What admins get to'} value={who.owner ? 'Everything' : people.areas && reachCount(people.areas)} opens={!who.owner} onclick={who.owner ? undefined : () => onpath(['admins'])} />{/if}
    <Cell icon="clock" label="Last here" value={seen(who.seenAt)} />
  </Cells>
  {#if isMember && has}
    <Cells title={`Only for ${name}`} message={own.length || off ? undefined : `Change a line and it counts for ${name} alone.`}>
      {#if !own.length}<Cell icon="check" label={group ? `Same as ${group.name}` : 'Nothing of their own'} />{/if}
      {#each own as one (one.right)}{@const right = rightOf(one.right)}
        {#snippet menu()}
          {#if right}{#each lengths as length (length.value)}<Cell label={length.label} pressed={!length.value && !one.until} onclick={() => set(one.right, one.value, endOf(length.value))} />{/each}{/if}
          <Cell icon="undo" label={`Back to ${usual}`} onclick={() => void people.back(who, one.right)} />
        {/snippet}
        <Cell icon={right ? iconOf(right) : 'info'} label={labelOf(one.right)} line={until(one.until)} value={right && says(right, one.value, people.names)} disabled={off} {menu} />
      {/each}
    </Cells>
  {/if}
  <Cells title="Account">
    <Cell icon="calendar" label="Here since" value={fullDay(who.createdAt)} />
    {#if details}<Cell icon="mail" label="Came by" value={details.source === 'Invitation' ? (details.inviter ? `Invite from ${details.inviter}` : 'Invite') : details.source === 'Registration' ? 'Signing up' : 'Made by hand'} />{/if}
    {#each details?.connections ?? [] as one, i (i)}<Cell icon="link" label={one.name} line={one.username ?? undefined} value={one.status === 'connected' ? 'Connected' : 'Not connected'} />{/each}
    {#if behind && !home}
      <Cell icon="mail" label="Email" disabled={off && !me}><Field kind="email" length={254} autocomplete="off" placeholder="None" value={behind.email ?? ''} ondone={mail} /></Cell>
      <Cell icon="key" label="Password" value={behind.password ? undefined : 'None'} disabled={off} opens open={secret} onclick={() => (secret = true)} />
      {#if behind.twice}<Cell icon="shield" label="Second step" value="On" disabled={off || me} opens onclick={once} />{/if}
    {/if}
    {#if people.you.owner && !isMember && !who.owner}<Cell icon="key" label="Make the server’s owner" line={who.disabled ? 'Not while suspended' : undefined} disabled={who.disabled} opens onclick={() => { word = wrong = ''; handing = true; }} />{/if}
    <Cell icon="logout" label="Sign out everywhere" disabled={off} onclick={signOut} />
    <Cell icon="pause" label="Suspend" disabled={off}><Switch bind:on={() => who.disabled, (on) => void people.suspend(who, on)} /></Cell>
    {#if shut}<Cell icon="server" label="Suspend in Jellyfin" line={shut.line} disabled={off}><Switch bind:on={() => shut.on, (on) => void people.shut(who, on)} /></Cell>{/if}
    <Cell icon="trash" label="Delete" danger disabled={off} onclick={remove} />
  </Cells>
  {#if !isMember}<Cells title="What they can do"><Cell icon="check" label="Everything" line="Groups are for members" /></Cells>{@render more()}
  {:else if has}
    {#each parts as { name: section, rights }, i (section)}
      {#if section === 'Hours' && hours}{@render hours(people.value(who.id, 'hours') as Hours, off, (value) => set('hours', value))}
      {:else}<Cells title={section} message={i !== 0 ? undefined : held(has.now) ? heldLine : newLine}>
          {#if i === 0}<Cell icon="sliders" label="What the group can do" value={group?.name ?? 'Everyone'} opens onclick={() => onpath(group ? ['group', group.id] : ['server'])} />{/if}
          {#each rights as right (right.id)}{@render line(right)}{/each}
        </Cells>{/if}
    {/each}
    {#if has.managed}<Cells label="Jellyfin"><Cell icon="server" label="More in Jellyfin" line="Downloads, Live TV, devices and the rest" long opens onclick={() => onpath(['person', who.id, 'jellyfin'])} /></Cells>{/if}
    {@render more()}
  {:else if people.lost.includes(who.id)}<Cells title="What they can do"><Again onretry={() => void people.read(who.id)} /></Cells>
  {:else}{@render waiting()}{/if}
  {#if changed.length}<Cells title="What changed">{#each changed as one (one.id)}{@const words = didWords(one, people.names)!}<Cell icon="history" label={words.label} line={words.line} long value={seen(one.createdAt)} />{/each}</Cells>{/if}
</Stack>{/if}

<Dialog bind:open={handing} busy={sending} title={`Make ${name} the owner of this server?`} message={`${name} can then change everything, also what you can do. You become an admin, and only ${name} can give it back.`} onsend={hand} onclose={() => { word = wrong = ''; }}>
  <Cells material="fill" disabled={sending} state={wrong ? 'wrong' : undefined} message={wrong || undefined}>
    <Cell icon="key" label="Your password"><Field kind="password" required autocomplete="current-password" bind:value={word} /></Cell>
  </Cells>
  {#snippet actions()}<Button label="Cancel" disabled={sending} onclick={() => (handing = false)} /><Button tinted danger submit label={`Hand over to ${name}`} disabled={!word} busy={sending} />{/snippet}
</Dialog>

<Password {who} {people} bind:open={secret} />
