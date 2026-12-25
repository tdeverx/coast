<!-- How someone new gets in: the rules, the invites that are still open, and an account made by hand. Stands under everyone on the People tab. -->
<script lang="ts">
  import { Button, Cell, Cells, Dialog, Field, Picker, Section } from '../../../coastal';
  import { everything, met, passwordRules, pick, usernameRules } from '../../people/joining';
  import type { Role } from '../../people/access';
  import type { Settings } from '../list.svelte';
  import Lines from '../Lines.svelte';
  import type { Mine } from '../mine.svelte';
  import type { Running } from '../running.svelte';
  import Inviting from './Inviting.svelte';
  let { running, settings, mine, disabled = false, onopen }: {
    running: Running; settings: Settings; mine: Mine; disabled?: boolean;
    /** To a page in this tab: all invites, one of them, or someone. */
    onopen: (...path: string[]) => void;
  } = $props();
  const people = $derived(running.people);
  /** At hand are the few still open. All of them have a page. */
  const most = 3, still = $derived(pick(running.invites, { ...everything, status: 'open' }));
  let inviting = $state(false);

  let making = $state(false), username = $state(''), password = $state(''), email = $state(''), role = $state<Role>('member'), group = $state('');
  const start = () => { username = password = email = ''; role = 'member'; group = people.groups.at(-1)!.id; making = true; };
  const names = $derived(usernameRules(username)), words = $derived(passwordRules(password)), taken = $derived(!!username.trim() && people.taken(username));
  const good = $derived(met(names) && met(words) && !taken);
  const make = () => { if (!good) return; making = false; onopen(people.join(username, role, group)); };
</script>

<Section title="Joining" list>
  <Lines of="joining" {settings} {disabled} />
  <Cells title="Invites">
    {#each still.slice(0, most) as one (one.id)}
      <Cell icon="mail" label={one.name} line={`${people.group(one.group)?.name ?? 'No group'}, until ${one.until}`} value={`${one.used} of ${one.of}`} opens onclick={() => onopen('invites', one.id)} />
    {/each}
    <Cell icon="plus" label="Invite someone" opens {disabled} onclick={() => (inviting = true)} />
    <Cell icon="list" label="All invites" value={String(running.invites.length)} opens onclick={() => onopen('invites')} />
  </Cells>
  <Cells title="By hand">
    <Cell icon="user" label="Make an account" opens {disabled} onclick={start} />
  </Cells>
</Section>

<Inviting bind:open={inviting} {running} {mine} />
<Dialog bind:open={making} title="Make an account" message="You hand over the username and password yourself." onsend={make}>
  <Cells material="fill">
    <Cell icon="atSign" label="Username"><Field required length={32} autocomplete="off" state={taken ? 'wrong' : username && met(names) ? 'good' : 'info'} message={taken ? 'Already taken' : undefined} rules={names} bind:value={username} /></Cell>
    <Cell icon="key" label="Password"><Field kind="password" required autocomplete="new-password" state={password && met(words) ? 'good' : 'info'} rules={words} bind:value={password} /></Cell>
    <Cell icon="mail" label="Email"><Field kind="email" note="Optional" bind:value={email} /></Cell>
    <Picker icon="shield" label="Role" line={people.me.role === 'owner' ? undefined : 'Only the owner makes an admin'} options={[{ value: 'member', label: 'Member' }, { value: 'admin', label: 'Admin', disabled: people.me.role !== 'owner' }]} bind:value={() => role as string, (to) => { role = to as Role; }} />
    <Picker icon="friends" label="Group" options={people.groups.map(({ id, name }) => ({ value: id, label: name }))} bind:value={group} />
  </Cells>
  {#snippet actions()}<Button label="Cancel" onclick={() => (making = false)} /><Button tinted submit label="Make account" disabled={!good} />{/snippet}
</Dialog>
