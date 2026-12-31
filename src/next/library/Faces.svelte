<!-- One group of people, with their faces. They are asked for once it comes near. -->
<script lang="ts">
  import { Card, Marked } from 'coastal';
  import { meets } from '../makers/leads.svelte';
  import { personHref } from '../makers/makers';
  import { smallOf } from '../pictures';
  import type { Crowd } from './crowd.svelte';
  import type { Group } from './people';
  let { crowd, group }: { crowd: Crowd; group: Group } = $props();
  const there = $derived(crowd.near(group));
  $effect(() => crowd.comes(group));
</script>

<Marked mark={group.mark} says={group.says} many={group.many} coming={{ many: crowd.coming(group), shape: 'circle' }} art={smallOf(there.find(({ art }) => art)?.art)} onend={crowd.further(group)}>{#each there as { id, name, art, line } (id)}
  <Card shape="circle" caption {name} {line} art={smallOf(art)} icon="user" href={personHref(id)} onclick={meets({ id, name, art, line })} />
{/each}</Marked>
