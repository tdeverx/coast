<!-- What everyone in a group can do. Nothing counts until it is saved, and before that it says who it changes. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Cell, Cells, Dialog, Field, Page, Section, Stack } from '../../coastal';
  import { mayChangeGroup, rights, sections, type Rights } from './access';
  import type { Group, People } from './people.svelte';
  import RightLine from './RightLine.svelte';
  let { group, people, onback, onopen, hours, onjellyfin }: { group: Group; people: People; onback: () => void; onopen: (id: string) => void; /** The hours they can play in, in a few words, and the way to what Jellyfin itself holds them to. */ hours?: string; onjellyfin?: () => void } = $props();
  const copy = () => $state.snapshot(group.rights) as Rights;
  let next = $state<Rights>(untrack(copy)), name = $state(untrack(() => group.name)), saving = $state(false), removing = $state(false);
  const different = (id: string) => JSON.stringify(next[id]) !== JSON.stringify(group.rights[id]);
  const changed = $derived(name !== group.name || rights.some(({ id }) => different(id)));
  const inside = $derived(people.inside(group.id)), off = $derived(!mayChangeGroup(people.me, inside)), effects = $derived(people.effects(group.id, next));
  const reset = () => { next = copy(); name = group.name; };
</script>

{#snippet end()}<Stack across="wrap"><Button icon="undo" label="Undo" disabled={!changed} onclick={reset} /><Button tinted icon="check" label="Save" disabled={!changed || !name.trim() || off} opens="dialog" onclick={() => (saving = true)} /></Stack>{/snippet}

<Page>
  <Section title={group.name} list end={off ? undefined : end}>
    <Stack>
      <Cells label={group.name} message={!off ? undefined : people.me.areas.people === 'change' ? 'Only the owner can change a group with an admin in it.' : 'You can look, but not change this.'}>
        <Cell icon="uppercase" label="Name"><Field bind:value={name} required readonly={off} /></Cell>
      </Cells>
      <Cells title="In this group">
        {#if !inside.length}<Cell icon="friends" label="Nobody yet" />{/if}
        {#each inside as one (one.id)}<Cell art={one.face} label={one.name} value={Object.keys(one.except).length ? 'Something of their own' : undefined} opens onclick={() => onopen(one.id)} />{/each}
      </Cells>
      {#if !off}<Cells label="The group itself" message={inside.length ? 'Move everyone to another group before you delete it.' : undefined}><Cell icon="trash" label="Delete group" danger disabled={!!inside.length} onclick={() => (removing = true)} /></Cells>{/if}
    </Stack>
    {#each [sections.slice(0, 3), sections.slice(3)] as part, i (i)}
      <Stack>
        {#each part as section (section)}
          <Cells title={section}>
            {#each rights.filter((right) => right.section === section) as right (right.id)}<RightLine {right} value={next[right.id]} disabled={off} onreset={different(right.id) ? () => { next[right.id] = copy()[right.id]; } : undefined} onchange={(value) => { next[right.id] = value; }} />{/each}
            {#if onjellyfin && section === 'In Coast'}<Cell icon="clock" label="Hours" value={hours} opens onclick={onjellyfin} />{/if}
            {#if onjellyfin && section === 'Quality'}<Cell icon="server" label="More in Jellyfin" opens onclick={onjellyfin} />{/if}
          </Cells>
        {/each}
      </Stack>
    {/each}
  </Section>
</Page>

<Dialog bind:open={saving} title={effects.length ? `This changes ${effects.length} of ${inside.length} people` : 'This changes nobody now'} message={effects.length < inside.length ? 'Whoever has something of their own, or a lower limit, keeps it.' : undefined}>
  {#if effects.length}<Cells material="fill" label="Who it changes">
    {#each effects as { who, changes } (who.id)}<Cell art={who.face} label={who.name} long line={changes.map(({ label, from, to }) => `${label}: ${from} to ${to}`).join('. ')} />{/each}
  </Cells>{/if}
  {#snippet actions()}<Button label="Cancel" onclick={() => (saving = false)} /><Button tinted label="Save" onclick={() => { saving = false; people.save(group, name, next); }} />{/snippet}
</Dialog>
<Dialog bind:open={removing} alert title={`Delete ${group.name}?`} message="Nobody is in it, so nobody loses anything.">
  {#snippet actions()}<Button label="Cancel" onclick={() => (removing = false)} /><Button tinted danger label="Delete" onclick={() => { removing = false; onback(); people.drop(group); }} />{/snippet}
</Dialog>
