<!-- Someone in your home: who they are, and how much of what you can do is theirs. -->
<script lang="ts">
  import { Card, Cell, Cells, Field, Stack, Switch } from '../../../coastal';
  import { rightOf } from '../../people/access';
  import { sum } from '../../people/hours';
  import type { Someone } from '../../people/people.svelte';
  import RightLine from '../../people/RightLine.svelte';
  import { asker } from '../ask.svelte';
  import type { Mine } from '../mine.svelte';
  import type { Running } from '../running.svelte';
  let { who, mine, running, onback, onjellyfin, onpicture }: { who: Someone; mine: Mine; running: Running; onback: () => void; onjellyfin: () => void; onpicture: () => void } = $props();
  const limits = ['screen', 'libraries', 'age', 'requests', 'parties', 'bitrate', 'convert'].map(rightOf);
  /** What they could have at most: what their group allows. */
  const group = $derived(running.people.group(who.group)!.rights), about = $derived(mine.about[who.id] ?? {});
  const limit = (id: string, value?: string | string[]) => { const { [id]: _, ...rest } = who.home!.limits; who.home!.limits = value === undefined ? rest : { ...rest, [id]: value }; };
</script>

<Stack>
  <Card size="alone" shape="circle" name={who.name} art={about.face ?? who.face} action={{ icon: 'image', label: 'Change the picture', onclick: onpicture }} onclick={onpicture} />
  <Cells label={who.name}>
    <Cell icon="user" label="Name"><Field required value={who.name} ondone={(name) => { if (name.trim()) who.name = name; }} /></Cell>
    <Cell icon="key" label="PIN"><Field kind="password" pattern="[0-9]{4}" autocomplete="off" placeholder={about.pin ? 'Set' : 'None'} ondone={(pin) => { mine.about[who.id] = { ...about, pin: !!pin }; }} /></Cell>
  </Cells>
  <Cells title="What they can do" message="Never more than you can yourself.">
    {#each limits as right (right.id)}<RightLine {right} value={who.home!.limits[right.id] ?? group[right.id]} onreset={who.home!.limits[right.id] === undefined ? undefined : () => limit(right.id)} onchange={(value) => limit(right.id, value)} />{/each}
    <Cell icon="clock" label="Hours" value={sum(mine.hours(who.id).windows)} opens onclick={onjellyfin} />
    <Cell icon="server" label="More in Jellyfin" opens onclick={onjellyfin} />
  </Cells>
  <Cells label="This profile">
    <Cell icon="pause" label="Pause" line="They can’t sign in"><Switch bind:on={() => !!who.suspended, (on) => running.people.suspend(who, on)} /></Cell>
    <Cell icon="logout" label="Sign out everywhere" onclick={() => (asker.now = { title: `Sign ${who.name} out everywhere?`, message: 'Every device goes back to who is watching.', yes: 'Sign out', run: () => {} })} />
    <Cell icon="userCheck" label="Give them their own account" line="They keep everything" onclick={() => (asker.now = { title: `An account for ${who.name}?`, message: `${who.name} gets a link to choose a username and password, and stays in your home.`, yes: 'Make a link', run: () => {} })} />
    <Cell icon="trash" label="Delete" danger onclick={() => (asker.now = { title: `Delete ${who.name}?`, message: 'Their history, lists and ratings go too. This can’t be undone.', yes: 'Delete', danger: true, run: () => { onback(); running.people.remove(who); } })} />
  </Cells>
</Stack>
