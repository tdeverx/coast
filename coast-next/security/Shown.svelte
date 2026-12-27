<!-- For You with Security open in the sidebar, and a button for how it all stands. `?at=profile/picture` starts somewhere else. -->
<script lang="ts">
  import { Button, Cell, Dock } from '../../coastal';
  import ForYou from '../for-you/ForYou.svelte';
  import { review } from '../for-you/review/state.svelte';
  import type { Hub } from '../hub/sidebar.svelte';
  import { cases, type Case } from '../settings/security.svelte';
  const at = ['you', ...(new URLSearchParams(location.search).get('at') ?? 'security').split('/').filter(Boolean)];
  review.on.sfx = review.rate = false;
  let now = $state<Case>('set');
  const rows = { plain: 'In groups', named: 'With names', set: 'With what is set' };
  const to = (hub: Hub, how: Case) => { now = how; hub.mine.safe(hub.me).begin(how); hub.into(['security']); };
</script>

<ForYou {at}>
  {#snippet panel(hub: Hub)}
    {#snippet menu()}
      {#each Object.entries(cases) as [how, label] (how)}<Cell {label} pressed={now === how} onclick={() => to(hub, how as Case)} />{/each}
      <Cell heading label="Try" />
      <Cell icon="warning" label="A strange sign-in" onclick={() => { hub.mine.safe(hub.me).stray(); hub.home(); hub.open = true; }} />
      <Cell icon="shield" label="Security" onclick={() => hub.into(['security'])} />
      <Cell icon="user" label="Profile" onclick={() => hub.into(['profile'])} />
      <Cell heading label="Settings" />
      {#each Object.entries(rows) as [how, label] (how)}<Cell {label} pressed={hub.mine.rows === how} onclick={() => { hub.mine.rows = how as Hub['mine']['rows']; hub.into([]); }} />{/each}
    {/snippet}
    <Dock at="left"><Button icon="layers" label={cases[now]} {menu} /></Dock>
  {/snippet}
</ForYou>
