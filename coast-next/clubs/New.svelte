<!-- Starting a club: a name, who is in it, and what you begin with. Invite only, so these are your friends. -->
<script lang="ts">
  import { Button, Cell, Cells, Field, Stack, Switch } from '../../coastal';
  import { app } from './app.svelte';
  import { begin, everyone, face, thing } from './club.svelte';
  /** Something of every kind, each with art that has no name on it. */
  const first = ['adventure-time', 'book-dune', 'zootopia', 'game-marvel-s-spider-man-miles-morales'].map(thing);
  let name = $state(''), who = $state<string[]>([]), now = $state.raw(first[0]!);
  const start = () => app.open(begin(name.trim() || `The ${now.name} club`, $state.snapshot(who), now));
</script>

<Stack>
  <Cells title="Its name"><Cell icon="pencil" label="Name"><Field bind:value={name} placeholder="Optional" first /></Cell></Cells>
  <Cells title="You begin with">{#each first as one (one.id)}<Cell art={one.tall} label={one.name} pressed={one === now} onclick={() => { now = one; }} />{/each}</Cells>
  <Cells title="Who is in it" message="Only people you ask can see it.">{#each everyone.slice(0, 6) as one (one)}<Cell art={face(one).art} icon={face(one).art ? undefined : 'user'} label={one}><Switch bind:on={() => who.includes(one), (is) => { who = is ? [...who, one] : who.filter((other) => other !== one); }} /></Cell>{/each}</Cells>
  <Button wide tinted icon="check" label="Start the club" disabled={!who.length} onclick={start} />
</Stack>
