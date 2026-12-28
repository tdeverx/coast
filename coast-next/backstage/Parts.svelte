<!-- The foot of Backstage: its parts, and what there is to add in this one. Whoever uses it stands it in a `Dock`. -->
<script lang="ts">
  import { Button, Group, Icon, Segmented, Stack, screen, type IconName } from '../../coastal';
  import type { Stage } from './stage.svelte';
  import { rooms, type RoomId } from './things.svelte';
  let { stage }: { stage: Stage } = $props();
  const parts = rooms.map(({ id, name, icon }) => ({ value: id as string, label: name, icon }));
  const stood = $derived(stage.at.n === 2 ? stage.at.room : stage.stands);
  /** What there is to add in a part. */
  const adds = $derived(({ people: ['Invite someone', 'invites'], messages: ['Write to everyone', 'tell'], upkeep: ['New automation', 'own'], library: ['Another server', 'another'] } as Partial<Record<RoomId, [string, string]>>)[stood]);
</script>

<!-- Six words are more than a phone has room for, so there only the chosen one says its name. -->
{#snippet part({ value, label, icon }: { value: string; label: string; icon?: IconName })}{#if !screen.phone}{label}{:else}<Stack across gap="tight"><Icon name={icon!} />{#if value === stood}{label}{/if}</Stack>{/if}{/snippet}
<Stack center><Group>
  <Segmented label="Parts of Backstage" options={parts} item={part} bind:value={() => stood, (to) => stage.jump(to as RoomId)} />
  {#if adds && !screen.phone}<Button bare icon="plus" label={adds[0]} onclick={() => stage.open(adds[1])} />{/if}
</Group></Stack>
