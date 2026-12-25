<!-- Every look for the one card, one at a time: to try, in every place, in every state, and with a pass on its badges. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Card, Cell, Cells, Dock, Frame, Page, Pie, Section, Segmented, Stack, Surface, Swap, Switch, Text, screen } from '../../coastal';
  import { above, changes, four, looks, mixed, pies, said, sets, standing, states, steps, type Made } from './looks';
  const start = location.hash.slice(1).split('-');
  let at = $state(Math.max(0, looks.findIndex(({ id }) => id === start[0]))), view = $state<'looks' | 'badges'>(start.includes('badges') ? 'badges' : 'looks');
  let picking = $state(false), picks = $state<string[]>(['motel', 'harbour', 'sol']), over = $state('');
  let round = $state(true), badged = $state(true), level = $state(true), pie = $state<'slice' | 'disc' | 'ring'>('slice');
  const now = $derived(looks[at]!), look = $derived(now.id), corners = $derived(look === 'foot' ? above : standing);
  const go = (by: number) => { at = (at + by + looks.length) % looks.length; };
  $effect(() => { history.replaceState(null, '', `#${look}${view === 'badges' ? '-badges' : ''}`); });
  let page = $state<Page>();
  const turn = (to: typeof view) => { view = to; page?.top(); };
  /** A person is round, or has the corner everything else has. */
  const shape = (one: Made) => (one.shape === 'circle' && !round ? 'square' : one.shape);
  const flip = (id: string) => { picks = picks.includes(id) ? picks.filter((one) => one !== id) : [...picks, id]; };
  const point = (id: string, is: boolean) => untrack(() => { if (is) over = id; else if (over === id) over = ''; });
  const picked = (id: string) => (picking ? picks.includes(id) : undefined);
  const aside = (id: string) => look === 'spot' && !picking && over !== '' && over !== id;
  /** Selected is a badge only where the look has nothing of its own for it. */
  const tick = (is?: boolean) => (look === 'lift' && is ? [{ id: 'saved', icon: 'checkCircle' as const, bare: true, lit: true, label: 'Selected' }] : []);
  const tell = (one: Made, is?: boolean, line = false) => [...tick(is), ...(badged ? said(look, one.badges, line) : [])];
</script>

<svelte:window onkeydown={(event) => { if (event.target === document.body && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) go(event.key === 'ArrowLeft' ? -1 : 1); }} onhashchange={() => { const to = looks.findIndex(({ id }) => id === location.hash.slice(1).split('-')[0]); if (to >= 0) at = to; view = location.hash.endsWith('-badges') ? 'badges' : 'looks'; }} />

{#snippet menu()}<Cell icon="play" label="Play" onclick={() => {}} /><Cell icon="bookmark" label="Keep for later" onclick={() => {}} /><Cell icon="checklist" label="Select several" onclick={() => (picking = true)} />{/snippet}
{#snippet line(one: Made, place: 'side' | 'search')}
  {@const id = `${place} ${one.id}`}
  <Card {place} {look} by={pie} name={one.name} kind={one.kind} line={one.line} art={one.art} shape={shape(one)} done={one.done} badges={tell(one, undefined, true)} corners={standing} {level} picked={picked(one.id)} aside={aside(id)} onpoint={(is) => point(id, is)} onclick={() => picking && flip(one.id)} />
{/snippet}
{#snippet options()}
  <Cell icon="user" label="People are round" onclick={() => (round = !round)} keeps pressed={round} />
  <Cell icon="star" label="Badges" onclick={() => (badged = !badged)} keeps pressed={badged} />
  <Cell icon="list" label="Names line up in lists" onclick={() => (level = !level)} keeps pressed={level} />
{/snippet}
{#snippet names()}{#each looks as { id, name }, i (id)}<Cell label={name} pressed={i === at} onclick={() => (at = i)} />{/each}{/snippet}

{#snippet content()}
  <Page bind:this={page}>
    {#if view === 'looks'}
      <Section title={now.name}>
        {#snippet end()}<Button size="small" icon={picking ? 'check' : 'checklist'} label={picking ? `${picks.length} selected` : 'Select several'} pressed={picking} onclick={() => (picking = !picking)} />{/snippet}
        {#each mixed as one (one.id)}
          <Card {look} by={pie} name={one.name} line={one.line} art={one.art} shape={shape(one)} caption done={one.done} badges={tell(one, picked(one.id))} {corners} picked={picked(one.id)} aside={aside(one.id)} onpoint={(is) => point(one.id, is)}
            action={picking || one.shape === 'circle' ? undefined : { icon: 'play', label: `Play ${one.name}`, onclick: () => {} }} menu={picking ? undefined : menu} onclick={() => picking && flip(one.id)} />
        {/each}
      </Section>
      <Section title="How it works" list="whole"><Text as="p" role="read" long>{now.line} Selected: {now.pick.charAt(0).toLowerCase()}{now.pick.slice(1)}</Text></Section>
      <Section title="In every place" list>
        <Cells title="In the sidebar">{#each mixed as one (one.id)}{@render line(one, 'side')}{/each}</Cells>
        <Cells title="In search">{#each mixed as one (one.id)}{@render line(one, 'search')}{/each}</Cells>
      </Section>
      {#each states as state (state.id)}
        <Section title={state.title}>
          {#each four as one (one.id)}
            {@const badges = state.done === undefined ? [] : state.done < 1 ? [{ id: 'left', done: state.done, label: '38 min' }] : [{ id: 'done', icon: 'checkCircle' as const, label: 'Finished' }]}
            <Card {look} by={pie} name={one.name} line={one.line} art={one.art} shape={shape(one)} as={state.as} picked={state.picked} done={state.done} badges={tell({ ...one, badges }, state.picked)} {corners} onclick={() => {}} />
          {/each}
        </Section>
      {/each}
    {:else}
      <Section title="A pie for progress" list="whole">
        {#snippet end()}<Segmented label="How the pie is drawn" options={[...pies]} bind:value={pie} />{/snippet}
        <Stack across="wrap" gap="section">
          {#each steps as done (done)}<Stack across gap="gap"><Pie {done} by={pie} size="large" /><Pie {done} by={pie} /><Pie {done} by={pie} size="small" /></Stack>{/each}
        </Stack>
      </Section>
      {#each sets as { title, cards } (title)}
        <Section {title}>
          {#each cards as one (one.id)}<Card {look} by={pie} caption name={one.name} art={one.art} shape={shape(one)} badges={one.badges} {corners} onclick={() => {}} />{/each}
        </Section>
      {/each}
      <Section title="What changes" list>
        {#each [changes.slice(0, 5), changes.slice(5)] as half, i (i)}<Cells label="What changes">{#each half as { label, line, now } (label)}<Cell {label} {line} long value={now} />{/each}</Cells>{/each}
      </Section>
    {/if}
  </Page>
{/snippet}
{#snippet bar()}
  <Dock at="top">
    {#snippet start()}<Segmented label="What to see" options={[{ value: 'looks', label: 'Looks' }, { value: 'badges', label: 'Badges' }]} bind:value={() => view, turn} />{/snippet}
    {#snippet end()}<Button bare icon="sliders" label="Options" menu={options} />{/snippet}
  </Dock>
{/snippet}
{#snippet toast()}
  <Dock at="bottom"><Stack across><Button bare icon="left" label="The look before" onclick={() => go(-1)} /><Button wide label={now.name} menu={names} /><Button bare icon="right" label="The next look" onclick={() => go(1)} /></Stack></Dock>
{/snippet}

<Frame {content} {bar} {toast} />
