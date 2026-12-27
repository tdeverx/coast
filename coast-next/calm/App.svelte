<!-- Calmer notifications: every idea by its number, played in the real hub and pill. -->
<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { Button, Cell, Cells, Dock, Edge, Frame, Page, Picker, Section, Segmented, Stack, Stage } from '../../coastal';
  import { film } from '../for-you/media';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';
  import { Hub } from '../hub/sidebar.svelte';
  import { Calm, kinds, type How } from './calm.svelte';
  import { ideas, parts } from './ideas';

  const hub = new Hub(), calm = new Calm(() => hub);
  untrack(() => {
    hub.history.stop();
    // It stands in for the made-up history of the other pages.
    hub.history = calm as unknown as Hub['history'];
    hub.running.pending = [];
    hub.running.failed = [];
    hub.running.people.asked = [];
    // What can't wait stands on the row for Backstage. The number is for the rest.
    const pinned = hub.going.pinned.bind(hub.going);
    hub.going.pinned = (...now) => pinned(...now).map((row) => (row.id === 'server' && calm.urgent ? { ...row, line: calm.urgent.title, actions: calm.urgent.actions, news: Math.max((row.news ?? 0) - 1, 0) || undefined } : row));
    hub.going.parties = hub.going.parties.filter(({ how }) => how === 'planned');
  });
  // The sidebar stays open beside the list, so the next idea takes one press.
  hub.along = 'ideas';
  $effect(() => () => hub.stop());

  /** The two that are a page of their own in the sidebar. */
  const beside = { 10: { id: 'quiet', title: 'Busy', content: quiet }, 14: { id: 'kinds', title: 'Notifications', content: choose } } as Record<number, Hub['beside']>;
  function play(n: number) {
    calm.start(n);
    if (beside[n]) hub.beside = beside[n];
    if (location.hash !== `#${n}`) history.replaceState(null, '', `#${n}`);
  }
  /** The movie's layer locks the page under it, so it is only there while there is a movie: put up closed, then opened, and gone once it has left. */
  let there = $state(false), up = $state(false);
  $effect(() => {
    if (!calm.film) { if (!untrack(() => up)) there = false; up = false; return; }
    there = true;
    void tick().then(() => { up = calm.film; });
  });
  const step = (by: number) => play(ideas[(ideas.findIndex(({ n }) => n === calm.idea) + by + ideas.length) % ideas.length]!.n);
  const read = () => { const n = Number(location.hash.slice(1)); if (ideas.some((idea) => idea.n === n)) play(n); else calm.start(0); };
  $effect(() => untrack(read));

  const ways = [{ value: 'say', label: 'Say it', line: 'In the pill, and in Activity' }, { value: 'keep', label: 'Keep it', line: 'Only in Activity' }, { value: 'off', label: 'Off' }];
  const lengths = [{ value: 'An hour', icon: 'clock' }, { value: 'Until tomorrow', icon: 'moon' }, { value: 'Until I change it', icon: 'eyeOff' }] as const;
</script>

<svelte:window onhashchange={read} />

{#snippet quiet()}
  <Stack>
    <Cells title="Busy for" message="Someone who saved you a seat right now still comes through. The rest is one note afterwards.">
      {#each lengths as { value, icon } (value)}<Cell {icon} label={value} pressed={calm.until === value} onclick={() => calm.quiet(value)} />{/each}
    </Cells>
  </Stack>
{/snippet}
{#snippet choose()}
  <Stack>
    <Segmented label="Ready sets" options={[{ value: 'everything', label: 'Everything' }, { value: 'calm', label: 'Calm' }, { value: 'nothing', label: 'Silent' }]} bind:value={() => calm.which, calm.set} />
    {#each kinds as group (group.title)}
      <Cells title={group.title}>{#each group.kinds as { id, label, icon } (id)}<Picker {icon} {label} options={ways} bind:value={() => calm.how[id], (to) => { calm.how[id] = to as How; }} />{/each}</Cells>
    {/each}
  </Stack>
{/snippet}

{#snippet content()}
  <Page aside={hub.open}>
    <Section title="Calmer notifications" list aside={hub.open}>
      {#each parts as part (part.title)}
        <Cells title={part.title} message={part.message}>
          {#each part.ideas as { n, name, says, pick } (n)}<Cell label={`${n}. ${name}`} line={says} value={pick} opens open={calm.idea === n} onclick={() => play(n)} />{/each}
        </Cells>
      {/each}
    </Section>
  </Page>
{/snippet}
{#snippet stage()}<Stage art={film.wide} label={film.name} open={up} ongone={() => { there = calm.film; }} />{/snippet}
{#snippet bar()}
  <Dock at="top" leave={hub.rest} shown={!hub.over}>{#snippet start()}<Stack across>
    {#if calm.film}<Button icon="stop" label="End the movie" onclick={calm.ends} />
    {:else if calm.idea}
      <Button bare icon="left" label="The one before" onclick={() => step(-1)} />
      <Button icon="replay" label={`${calm.idea} again`} onclick={() => play(calm.idea)} />
      <Button bare icon="right" label="The next one" onclick={() => step(1)} />
    {/if}
  </Stack>{/snippet}</Dock>
{/snippet}
{#snippet blur()}<Edge at="right" shade shown={hub.open} />{/snippet}
{#snippet side()}<HubSide {hub} />{/snippet}
{#snippet pill()}<HubPill {hub} shown={!calm.film} />{/snippet}

<Frame {content} stage={there ? stage : undefined} {bar} {blur} hub={side} {pill} />
