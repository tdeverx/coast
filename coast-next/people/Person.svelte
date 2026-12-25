<!-- One person: who they are here, what they can do and why, and for an admin which parts of the server are theirs. -->
<script lang="ts">
  import { Button, Cell, Cells, Dialog, Field, Page, Picker, Section, Stack, Switch } from '../../coastal';
  import { areas, levels, mayChange, rightOf, rights, says, sections, type Level, type Right, type Role } from './access';
  import { lengths, type People, type Someone } from './people.svelte';
  import RightLine from './RightLine.svelte';
  let { who, people, onback, onas, ongroup, hours, onjellyfin }: { who: Someone; people: People; onback: () => void; onas: () => void; ongroup: (id: string) => void; /** The hours they can play in, in a few words, and the way to what Jellyfin itself holds them to. */ hours?: string; onjellyfin?: () => void } = $props();
  let removing = $state(false), handing = $state(false), word = $state('');
  const own = $derived(people.me.role === 'owner'), off = $derived(!mayChange(people.me, who)), group = $derived(people.group(who.group)!);
  /** For someone else than yourself: the owner stays the owner until it is handed over. */
  const fixed = $derived(off || who.role === 'owner');
  const said = $derived(who.role === 'owner' && !own ? 'Nobody else can change the owner.' : who.role === 'owner' ? 'There is always one owner. Hand it over to an admin from their page.' : !off ? undefined : people.me.areas.people !== 'change' ? 'You can look, but not change this.' : 'Only the owner can change an admin.');
  const ours = $derived([...Object.entries(who.automated).map(([id, one]) => ({ id, one, by: one.by })), ...Object.entries(who.except).filter(([id]) => !who.automated[id]).map(([id, one]) => ({ id, one, by: undefined }))]);
  /** What the home, their standing and the server leave to choose from. */
  const most = (right: Right) => { return (value: string) => { const all = people.can({ ...who, automated: {}, except: { [right.id]: { value: right.several ? [value] : value } } }, right.id).value; return right.several ? all.length > 0 : all === value; }; };
</script>

{#snippet end()}<Button icon="eye" label={`See as ${who.name}`} onclick={onas} />{/snippet}

<Page>
  <Section title={who.name} list {end}>
    <Stack>
      <Cells label={who.name} message={said}>
        {#if who.home}<Cell icon="home" label="Profile in" value={`${who.home.of}’s home`} />
        {:else}<Picker icon="shield" label="Role" disabled={fixed || !people.mayMake} options={who.role === 'owner' ? [{ value: 'owner', label: 'Owner' }] : [{ value: 'member', label: 'Member' }, { value: 'admin', label: 'Admin' }]} bind:value={() => who.role as string, (role) => people.role(who, role as Role)} />{/if}
        <Picker icon="friends" label="Group" disabled={off} options={people.groups.map(({ id, name }) => ({ value: id, label: name }))} bind:value={() => who.group, (to) => people.move(who, to as string)} />
        <Picker icon="calendar" label="Member" disabled={fixed} options={lengths.filter(({ value }) => value !== 'tonight')} empty="No end" bind:value={() => who.until ?? '', (until) => (who.until = (until as string) || undefined)} />
        <Cell icon="clock" label="Last here" value={who.seen} />
      </Cells>
      {#if who.role === 'admin'}
        <Cells title="As an admin" message={own ? 'The same for every admin.' : undefined}>
          {#each areas as area (area.id)}<Picker icon={area.icon} label={area.label} disabled={off} options={levels} bind:value={() => who.areas[area.id] as string, (level) => people.area(area.id, level as Level)} />{/each}
          <Cell icon="shield" label="Make admins" disabled={!own}><Switch bind:on={() => people.makes, (on) => people.letMake(on)} /></Cell>
        </Cells>
      {/if}
      <Cells title={`Only for ${who.name}`} message={ours.length || off ? undefined : `Change a line and it counts for ${who.name} alone.`}>
        {#if !ours.length}<Cell icon="check" label={`Same as ${group.name}`} />{/if}
        {#each ours as { id, one, by } (id)}{@const right = rightOf(id)}
          {#snippet menu()}
            {#if !by}{#each lengths as length (length.value)}<Cell label={length.label} pressed={(one.until ?? '') === length.value} onclick={() => people.lasts(who, id, length.value)} />{/each}{/if}
            <Cell icon="undo" label={`Back to ${group.name}`} onclick={() => people.back(who, id)} />
          {/snippet}
          <Cell icon={right.icon} label={right.label} line={[by, one.until ? `Until ${one.until}` : 'No end'].filter(Boolean).join(', ')} value={says(right, one.value)} disabled={off} {menu} />
        {/each}
      </Cells>
      <Cells label={`Account of ${who.name}`}>
        {#if own && who.role === 'admin'}<Cell icon="key" label="Make the server’s owner" opens onclick={() => (handing = true)} />{/if}
        <Cell icon="pause" label="Suspend" disabled={fixed}><Switch bind:on={() => !!who.suspended, (on) => people.suspend(who, on)} /></Cell>
        <Cell icon="trash" label="Delete" danger disabled={fixed} onclick={() => (removing = true)} />
      </Cells>
    </Stack>
    {#each [sections.slice(0, 3), sections.slice(3)] as part, i (i)}
      <Stack>
        {#each part as section, at (section)}
          <Cells title={section}>
            {#if !i && !at}<Cell icon="sliders" label="What the group can do" value={group.name} opens onclick={() => ongroup(group.id)} />{/if}
            {#each rights.filter((right) => right.section === section) as right (right.id)}{@const now = people.can(who, right.id)}
              <RightLine {right} value={now.value} line={people.why(who, now)} most={most(right)} disabled={off} onreset={!off && (who.except[right.id] || who.automated[right.id]) ? () => people.back(who, right.id) : undefined} onchange={(value) => people.except(who, right.id, value)} />
            {/each}
            {#if onjellyfin && section === 'In Coast'}<Cell icon="clock" label="Hours" value={hours} opens onclick={onjellyfin} />{/if}
            {#if onjellyfin && section === 'Quality'}<Cell icon="server" label="More in Jellyfin" opens onclick={onjellyfin} />{/if}
          </Cells>
        {/each}
      </Stack>
    {/each}
  </Section>
</Page>

<Dialog bind:open={removing} alert title={`Delete ${who.name}?`} message={`Their history, lists and ratings go too${people.all.some(({ home }) => home?.of === who.name) ? ', and so do the profiles in their home' : ''}. This can’t be undone.`}>
  {#snippet actions()}<Button label="Cancel" onclick={() => (removing = false)} /><Button tinted danger label="Delete" onclick={() => { removing = false; onback(); people.remove(who); }} />{/snippet}
</Dialog>
<Dialog bind:open={handing} title={`Make ${who.name} the owner of this server?`} message={`${who.name} can then change everything, also what you can do. You become an admin, and only ${who.name} can give it back.`} onsend={() => { handing = false; people.hand(who); }} onclose={() => (word = '')}>
  <Cells material="fill">
    <Cell icon="key" label="Your password"><Field kind="password" required autocomplete="current-password" bind:value={word} /></Cell>
  </Cells>
  {#snippet actions()}<Button label="Cancel" onclick={() => (handing = false)} /><Button tinted danger submit label={`Hand over to ${who.name}`} disabled={!word} />{/snippet}
</Dialog>
