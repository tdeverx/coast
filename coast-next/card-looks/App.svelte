<!-- Every look for the one card, one at a time: to try, in every place, in every state, and with a pass on its badges. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Card, Cell, Cells, Dock, Frame, Page, Section, Segmented, Sign, Slider, Stack, Text, type FitName } from '../../coastal';
  import { above, fits, four, ideas, looks, mixed, needs, said, sets, shelves, signs, standing, states, type Made } from './looks';
  const start = location.hash.slice(1).split('-');
  let at = $state(Math.max(0, looks.findIndex(({ id }) => id === start[0]))), view = $state<'looks' | 'badges'>(start.includes('badges') ? 'badges' : 'looks');
  let picking = $state(false), picks = $state<string[]>(['motel', 'harbour', 'sol']), over = $state('');
  let round = $state(true), badged = $state(true), inside = $state(false), far = $state(62);
  const now = $derived(looks[at]!), look = $derived(now.id), corners = $derived(inside ? above : standing), caption = $derived(inside ? 'inside' as const : true);
  /** Those where the rest of the row answers too. */
  const steps = ['spot', 'stage', 'glide', 'lens', 'frost'];
  const go = (by: number) => { at = (at + by + looks.length) % looks.length; };
  $effect(() => { history.replaceState(null, '', `#${look}${view === 'badges' ? '-badges' : ''}`); });
  let page = $state<Page>();
  const turn = (to: typeof view) => { view = to; page?.top(); };
  /** A person is round, or has the corner everything else has. */
  const shape = (one: Made) => (one.shape === 'circle' && !round ? 'square' : one.shape);
  const flip = (id: string) => { picks = picks.includes(id) ? picks.filter((one) => one !== id) : [...picks, id]; };
  const point = (id: string, is: boolean) => untrack(() => { if (is) over = id; else if (over === id) over = ''; });
  const picked = (id: string) => (picking ? picks.includes(id) : undefined);
  /** Only its own row steps back: what is before the colon says which. */
  const aside = (id: string) => steps.includes(look) && !picking && over !== id && over.split(':')[0] === id.split(':')[0];
  /** Selected is a badge only where the look has nothing of its own for it. */
  const tick = (is?: boolean) => (look === 'lift' && is ? [{ id: 'saved', icon: 'checkCircle' as const, bare: true, lit: true, label: 'Selected' }] : []);
  const tell = (one: Made, is?: boolean, line = false) => [...tick(is), ...(badged ? said(look, one.badges, line) : [])];
</script>

<svelte:window onkeydown={(event) => { if (event.target === document.body && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) go(event.key === 'ArrowLeft' ? -1 : 1); }} onhashchange={() => { const to = looks.findIndex(({ id }) => id === location.hash.slice(1).split('-')[0]); if (to >= 0) at = to; view = location.hash.endsWith('-badges') ? 'badges' : 'looks'; }} />

{#snippet menu()}<Cell icon="play" label="Play" onclick={() => {}} /><Cell icon="bookmark" label="Keep for later" onclick={() => {}} /><Cell icon="checklist" label="Select several" onclick={() => (picking = true)} />{/snippet}
{#snippet line(one: Made, place: 'side' | 'search', fit: FitName)}
  {@const id = `${fit} ${place}:${one.id}`}
  <Card {place} {look} name={one.name} kind={one.kind} line={one.line} art={one.art} wide={one.wide} shape={shape(one)} done={one.done} badges={tell(one, undefined, true)} corners={standing} {fit} picked={picked(one.id)} aside={aside(id)} onpoint={(is) => point(id, is)} onclick={() => picking && flip(one.id)} />
{/snippet}
{#snippet options()}
  <Cell icon="image" label="Names inside the picture" onclick={() => (inside = !inside)} keeps pressed={inside} />
  <Cell icon="user" label="People are round" onclick={() => (round = !round)} keeps pressed={round} />
  <Cell icon="star" label="Badges" onclick={() => (badged = !badged)} keeps pressed={badged} />
{/snippet}
{#snippet names()}{#each looks as { id, name }, i (id)}<Cell label={name} pressed={i === at} onclick={() => (at = i)} />{/each}{/snippet}

{#snippet content()}
  <Page bind:this={page}>
    {#if view === 'looks'}
      <Section title={now.name} glides={look === 'glide'}>
        {#snippet end()}<Button size="small" icon={picking ? 'check' : 'checklist'} label={picking ? `${picks.length} selected` : 'Select several'} pressed={picking} onclick={() => (picking = !picking)} />{/snippet}
        {#each mixed as one (one.id)}
          <Card {look} name={one.name} line={one.line} art={one.art} shape={shape(one)} {caption} done={one.done} badges={tell(one, picked(one.id))} {corners} picked={picked(one.id)} aside={aside(`first:${one.id}`)} onpoint={(is) => point(`first:${one.id}`, is)}
            action={picking || one.shape === 'circle' ? undefined : { icon: 'play', label: `Play ${one.name}`, onclick: () => {} }} menu={picking ? undefined : menu} onclick={() => picking && flip(one.id)} />
        {/each}
      </Section>
      <Section title="How it works" list="whole"><Text as="p" role="read" long>{now.line} Selected: {now.pick.charAt(0).toLowerCase()}{now.pick.slice(1)}</Text></Section>
      <Section title={inside ? 'With the name under it' : 'With the name inside'} glides={look === 'glide'}>
        {#each mixed as one (one.id)}
          {@const id = `name:${one.id}`}
          <Card {look} name={one.name} line={one.line} art={one.art} shape={shape(one)} caption={inside ? true : 'inside'} done={one.done} badges={tell(one, picked(one.id))} corners={inside ? standing : above} picked={picked(one.id)} aside={aside(id)} onpoint={(is) => point(id, is)} onclick={() => picking && flip(one.id)} />
        {/each}
      </Section>
      {#each fits as { id, name, line: about } (id)}
        <Section title={`In lists: ${name.charAt(0).toLowerCase()}${name.slice(1)}`} list>
          {#each ['side', 'search'] as const as place (place)}
            {#if id === 'own'}
              <Stack>{#each shelves as { title, shapes } (title)}<Cells {title}>{#each mixed.filter((one) => shapes.includes(one.shape)) as one (one.id)}{@render line(one, place, id)}{/each}</Cells>{/each}</Stack>
            {:else}<Cells title={place === 'side' ? 'In the sidebar' : 'In search'}>{#each mixed as one (one.id)}{@render line(one, place, id)}{/each}</Cells>{/if}
          {/each}
          <Text as="p" role="read" long>{about}</Text>
        </Section>
      {/each}
      {#each states as state (state.id)}
        <Section title={state.title} glides={look === 'glide' && state.as !== 'near'}>
          {#each four as one (one.id)}
            {@const badges = state.done === undefined ? [] : state.done < 1 ? [{ id: 'left', sign: { value: state.done }, label: '38 min' }] : [{ id: 'done', icon: 'checkCircle' as const, label: 'Finished' }]}
            <Card {look} name={one.name} line={one.line} art={one.art} shape={shape(one)} as={state.as} picked={state.picked} done={state.done} badges={tell({ ...one, badges }, state.picked)} {corners} onclick={() => {}} />
          {/each}
        </Section>
      {/each}
    {:else}
      <Section title="Icons that show it" list>
        {#each [signs.slice(0, 6), signs.slice(6)] as half, i (i)}<Cells label="Icons that show it">{#if !i}<Cell label="Drag this"><Slider bind:value={far} /></Cell>{/if}{#each half as { name, line, sign, says } (name)}<Cell label={name} {line} long value={says(far / 100)}><Sign {...sign(far / 100)} /></Cell>{/each}</Cells>{/each}
      </Section>
      {#each [...ideas, ...sets] as { title, cards } (title)}
        <Section {title} glides={look === 'glide'}>
          {#each cards as one (one.id)}<Card {look} {caption} name={one.name} art={one.art} shape={shape(one)} badges={one.badges} {corners} aside={aside(`${title}:${one.id}`)} onpoint={(is) => point(`${title}:${one.id}`, is)} onclick={() => {}} />{/each}
        </Section>
      {/each}
      <Section title="What the new ones take" list>
        {#each needs as { title, rows } (title)}<Cells {title}>{#each rows as { label, line } (label)}<Cell {label} {line} long />{/each}</Cells>{/each}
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
