<!-- Everything Coast does by itself, on one page of the sidebar: the pause, what goes on, your own, and what came with it by what it is about. -->
<script lang="ts">
  import { Cell, Cells, Stack, Switch } from 'coastal';
  import type { Snippet } from 'svelte';
  import { always } from '#lib/automations/ready.js';
  import type { Kept } from './kept.svelte';
  import Kind from './Kind.svelte';
  import { iconOf } from './words';
  let { kept, children, onopen, onmake }: { kept: Kept; /** What goes on right now, under the pause. */ children?: Snippet; onopen: (id: string) => void; onmake: (id: string) => void } = $props();
  const { view } = $derived(kept);
  // An admin cannot undo what the owner paused, and developer mode is not a pause anyone can end here.
  const theirs = $derived(view.developer || (view.paused === 'owner' && !view.you.owner));
</script>

<Stack>
  <Cells label="Pause" message={view.developer ? 'Everything stands still in developer mode.' : theirs ? 'The owner paused everything.' : view.paused ? 'Coast’s own tasks go on, on their timing.' : undefined}>
    <Cell icon="pause" label={view.you.owner ? 'Pause everything' : 'Pause all but the locked'} disabled={theirs || !view.may.change}><Switch bind:on={() => !!view.paused, (on) => void kept.pause(on)} /></Cell>
  </Cells>
  {@render children?.()}
  <Kind of="own" title="Your own" {kept} {onopen} {onmake} />
  <Kind of="requests" title="Requests" {kept} {onopen} />
  <Kind of="playback" title="Playback" {kept} {onopen} />
  <Kind of="messages" title="Messages" {kept} {onopen} />
  <Kind of="tasks" title="Tasks" {kept} {onopen} />
  <Cells title="Always running" message="Never waits and can’t be turned off.">{#each always as one (one.label)}<Cell icon={iconOf(one)} label={one.label} />{/each}</Cells>
</Stack>
