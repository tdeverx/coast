<!-- The dialog in every case Coast has for it, each behind its own button. The hub is there to see it over. -->
<script lang="ts">
  import { Button, Cell, Cells, Dialog, Field, Hero, Page, Picker, Section, Stack, Switch, Text } from '../../coastal';
  import { from } from '../for-you/media';
  import Hub from '../hub/Hub.svelte';

  type Which = 'friend' | 'server' | 'list' | 'plan' | 'request' | 'subtitles' | 'import';
  let at = $state<Which>(), busy = $state(false), refused = $state(false), sure = $state(false);
  let name = $state(''), kind = $state('list'), party = $state(true), where = $state('home'), sharp = $state(false), seasons = $state([2]), language = $state('en'), film = $state('Night Ferry'), found = $state(false);
  const art = from(3)[0]!;
  const close = () => { at = undefined; };
  const forget = () => { refused = found = busy = false; name = ''; };
  /** Stands in for a server that takes a moment. */
  const work = (done: () => void) => { busy = true; refused = false; setTimeout(() => { busy = false; done(); }, 1600); };
  const is = (which: Which) => ({ get open() { return at === which; }, set open(open) { if (open) at = which; else if (at === which) at = undefined; } });
  const friend = is('friend'), server = is('server'), list = is('list'), plan = is('plan'), request = is('request'), subtitles = is('subtitles'), review = is('import');
</script>

{#snippet back(label = 'Cancel')}<Button material="fill" {label} disabled={busy} onclick={close} />{/snippet}
{#snippet rest()}
  <Cell icon="share" label="Share" onclick={() => {}} />
  <Cell icon="trash" label="Remove friend" danger onclick={() => (at = 'friend')} />
{/snippet}

{#snippet lead()}<Hero titles={[{ id: art.name, name: art.name, art: art.wide }]} />{/snippet}
{#snippet page()}
  <Page hero={lead}>
    <Section title="A question">
      <Button icon="friends" label="Remove a friend" opens="dialog" onclick={() => (at = 'friend')} />
      <Button icon="server" label="Delete a connection" opens="dialog" onclick={() => (at = 'server')} />
      <Button icon="more" label="Out of a menu" menu={rest} />
    </Section>
    <Section title="A form">
      <Button icon="list" label="Create a list" opens="dialog" onclick={() => (at = 'list')} />
      <Button icon="calendar" label="Plan a film" opens="dialog" onclick={() => (at = 'plan')} />
      <Button icon="download" label="Request a show" opens="dialog" onclick={() => (at = 'request')} />
    </Section>
    <Section title="More room">
      <Button icon="subtitles" label="Find subtitles, wide" opens="dialog" onclick={() => (at = 'subtitles')} />
      <Button icon="checklist" label="Review an import, long" opens="dialog" onclick={() => (at = 'import')} />
    </Section>
  </Page>

  <Dialog bind:open={friend.open} alert title="Remove this friend?" message="You and Rowan no longer see each other’s activity. You can ask again later.">
    {#snippet actions()}{@render back()}<Button material="fill" tinted danger label="Remove" onclick={close} />{/snippet}
  </Dialog>

  <Dialog bind:open={server.open} alert {busy} title="Delete this connection?" message="Home server and its accounts go for everyone. Titles, places and history stay in Coast." onclose={forget}>
    {#snippet actions()}{@render back('Keep it')}<Button material="fill" tinted danger label="Delete" {busy} whenBusy={{ label: 'Deleting' }} onclick={() => (sure = true)} />{/snippet}
  </Dialog>
  <Dialog bind:open={sure} alert title="Rowan is watching from it" message="The film stops for them right away.">
    {#snippet actions()}<Button material="fill" label="Wait" onclick={() => (sure = false)} /><Button material="fill" tinted danger label="Delete anyway" onclick={() => { sure = false; work(close); }} />{/snippet}
  </Dialog>

  <Dialog bind:open={list.open} {busy} title="Create a list" onsend={() => work(() => { if (name.toLowerCase() === 'winter') refused = true; else close(); })} onclose={forget}>
    <Cells material="fill" disabled={busy} state={refused ? 'wrong' : undefined} message={refused ? 'You already have a list with this name.' : undefined}>
      <Cell icon="list" label="Name"><Field bind:value={name} required placeholder="Winter" onchange={() => (refused = false)} /></Cell>
      <Picker icon="layers" label="Kind" bind:value={kind} options={[{ value: 'list', label: 'List' }, { value: 'queue', label: 'Playlist' }]} />
      <Cell icon="info" label="About"><Field kind="lines" note="Optional" /></Cell>
    </Cells>
    {#snippet actions()}{@render back()}<Button material="fill" tinted submit label="Create" disabled={!name} {busy} />{/snippet}
  </Dialog>

  <Dialog bind:open={plan.open} title="Plan Night Ferry" onsend={close}>
    <Cells material="fill">
      <Cell icon="calendar" label="Date"><Field kind="date" value="2026-12-31" required /></Cell>
      <Cell icon="clock" label="Time"><Field kind="time" value="20:30" required /></Cell>
      <Cell icon="party" label="Plan a party"><Switch bind:on={party} /></Cell>
    </Cells>
    {#snippet actions()}{@render back()}<Button material="fill" tinted submit label="Save" />{/snippet}
  </Dialog>

  <Dialog bind:open={request.open} {busy} title="Request Kestrel Station" message="You hear about it as soon as it is there." onsend={() => work(close)} onclose={forget}>
    <Cells material="fill" disabled={busy}>
      <Picker icon="server" label="Server" bind:value={where} options={[{ value: 'home', label: 'Home' }, { value: 'attic', label: 'Attic' }]} />
      <Cell icon="hd" label="In 4K"><Switch bind:on={sharp} /></Cell>
    </Cells>
    <Cells material="fill" title="Seasons" disabled={busy}>
      <Cell label="Season 1" value="In your library" disabled />
      {#each [2, 3, 4] as season (season)}<Cell label={`Season ${season}`} pressed={seasons.includes(season)} onclick={() => (seasons = seasons.includes(season) ? seasons.filter((one) => one !== season) : [...seasons, season])} />{/each}
    </Cells>
    {#snippet actions()}{@render back()}<Button material="fill" tinted submit label="Request" disabled={!seasons.length} {busy} whenBusy={{ label: 'Sending' }} />{/snippet}
  </Dialog>

  <Dialog bind:open={subtitles.open} wide {busy} title="Find subtitles" onsend={() => work(() => (found = true))} onclose={forget}>
    <Cells material="fill" disabled={busy}>
      <Cell icon="search" label="Title"><Field bind:value={film} required /></Cell>
      <Picker icon="subtitles" label="Language" bind:value={language} options={[{ value: 'en', label: 'English' }, { value: 'nl', label: 'Dutch' }, { value: 'fr', label: 'French' }]} />
    </Cells>
    {#if found}<Cells material="fill" title="Found">
      <Cell icon="file" label="Night.Ferry.2025.en" value="98% match" onclick={close} />
      <Cell icon="file" label="Night.Ferry.2025.en.sdh" value="91% match" onclick={close} />
      <Cell icon="file" label="Night.Ferry.WEB.en" value="74% match" onclick={close} />
    </Cells>{/if}
    {#snippet actions()}{@render back('Close')}<Button material="fill" tinted submit icon="search" label="Search" disabled={!film} {busy} />{/snippet}
  </Dialog>

  <Dialog bind:open={review.open} title="Review the changes from your old library before they go in" message="Nothing changes until you apply them.">
    {#each [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as group (group)}
      <Stack gap="tight"><Text as="h3">Group {group}</Text><Text role="read" quiet>New titles and the ones you had are looked at apart. What has no match stays as it is.</Text></Stack>
    {/each}
    {#snippet actions()}{@render back()}<Button material="fill" tinted label="Apply" onclick={close} />{/snippet}
  </Dialog>
{/snippet}

<Hub {page} open={false} />
