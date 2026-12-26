<!-- The one card with its look: in the real search and sidebar, on a page, in every state, and with a pass on its badges. -->
<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { Button, Card, Cell, Cells, Dock, Edge, Frame, Page, Section, Segmented, Sign, Slider, Stack, Text, Words, screen } from '../../coastal';
  import { above, changes, four, ideas, mixed, needs, sets, signs, standing, states, type Made } from './looks';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';
  import { Hub } from '../hub/sidebar.svelte';
  import { provideBar, type Item } from '../search/brain/bar.svelte';
  import SearchBar from '../search/SearchBar.svelte';
  import { foundCard, kept, SplitBar } from './split.svelte';
  type View = 'lists' | 'cards' | 'badges';
  const views: { value: View; label: string }[] = [{ value: 'lists', label: 'Lists' }, { value: 'cards', label: 'Cards' }, { value: 'badges', label: 'Badges' }];
  let view = $state<View>(views.find(({ value }) => value === location.hash.slice(1))?.value ?? 'lists');
  let picking = $state(false), picks = $state<string[]>(['motel', 'harbour', 'sol']), over = $state('');
  let round = $state(true), badged = $state(true), inside = $state(false), far = $state(62);
  const corners = $derived(inside ? above : standing), caption = $derived(inside ? 'inside' as const : true);
  $effect(() => { history.replaceState(null, '', `#${view}`); });
  let page = $state<Page>();
  // The search and the sidebar as they are on For You, with these cards in them.
  const bar = new SplitBar(), hub = new Hub(bar.shared);
  provideBar(bar);
  bar.meets = hub.meet;
  $effect(() => () => hub.stop());
  /** On a small screen there is room for one of them. */
  const find = (text: string) => { if (screen.narrow) hub.open = false; void bar.show().then(() => bar.type(text)); };
  const keep = () => { if (screen.narrow) bar.hide(); hub.beside = { id: 'later', title: 'Later', content: later }; };
  const both = () => { if (!screen.narrow) keep(); find('pa'); };
  const turn = (to: View) => { bar.hide(); hub.open = false; view = to; page?.top(); if (to === 'lists') both(); };
  onMount(() => { if (view === 'lists') both(); });
  /** A person is round, or has the corner everything else has. */
  const shape = (one: Made) => (one.shape === 'circle' && !round ? 'square' : one.shape);
  const flip = (id: string) => { picks = picks.includes(id) ? picks.filter((one) => one !== id) : [...picks, id]; };
  const point = (id: string, is: boolean) => untrack(() => { if (is) over = id; else if (over === id) over = ''; });
  const picked = (id: string) => (picking ? picks.includes(id) : undefined);
  /** Only its own row steps back: what is before the colon says which. */
  const aside = (id: string) => !picking && over !== id && over.split(':')[0] === id.split(':')[0];
  /** The badges that change do so by themselves, slowly enough to look at one. */
  let turned = $state(0), runs = $state(true);
  $effect(() => { if (view !== 'badges' || !runs) return; const tick = setInterval(() => { turned++; }, 2600); return () => clearInterval(tick); });
  const step = (all: readonly string[], by = 0) => all[(turned + by) % all.length]!;
  const tell = (one: Made) => (badged ? one.badges ?? [] : []);
</script>

<svelte:window onkeydown={(event) => { if (view === 'lists') bar.shortcut(event); }} />

{#snippet menu()}<Cell icon="play" label="Play" onclick={() => {}} /><Cell icon="bookmark" label="Keep for later" onclick={() => {}} /><Cell icon="checklist" label="Select several" onclick={() => (picking = true)} />{/snippet}
{#snippet row(one: Made, place: 'side' | 'search', onclick: () => void, lit = false, group = '')}
  {@const id = `${place} ${group}:${one.id}`}
  <Card {place} name={one.name} kind={one.kind} line={one.line} art={one.art} shape={shape(one)} badges={tell(one)} corners={standing} picked={place === 'side' ? picked(one.id) : undefined} aside={place === 'side' && aside(id)} as={lit ? 'near' : undefined} onpoint={(is) => point(id, is)} {onclick} />
{/snippet}
{#snippet found(item: Item, lit: boolean, pick: () => void)}{@render row(foundCard(item), 'search', pick, lit)}{/snippet}
{#snippet later()}<Stack>{#each kept as { name, cards } (name)}<Cells title={name}>{#each cards as one (one.id)}{@render row(one, 'side', () => picking && flip(one.id), false, name)}{/each}</Cells>{/each}</Stack>{/snippet}
{#snippet options()}
  <Cell icon="image" label="Names inside the picture" onclick={() => (inside = !inside)} keeps pressed={inside} />
  <Cell icon="user" label="People are round" onclick={() => (round = !round)} keeps pressed={round} />
  <Cell icon="star" label="Badges" onclick={() => (badged = !badged)} keeps pressed={badged} />
{/snippet}

{#snippet content()}
  <Page bind:this={page}>
    {#if view === 'lists'}
      <Section title="Lists, split by type" list="whole">
        <Stack>
          <Text as="p" role="read" long>Both are the real thing: Coast’s search on the left and the sidebar on the right. In the sidebar every type has its own glass. In the search all types share one, with a small name over each, and the type that fits best goes first.</Text>
          <Stack across>{#each ['pa', 'harbour', 'jun'] as text (text)}<Button icon="search" label={text} onclick={() => find(text)} />{/each}<Button icon="bookmark" label="Sidebar" onclick={keep} /></Stack>
        </Stack>
      </Section>
      <Section title="The same ones on a page">
        {#each mixed as one (one.id)}<Card name={one.name} line={one.line} art={one.art} shape={shape(one)} {caption} badges={tell(one)} {corners} aside={aside(`page:${one.id}`)} onpoint={(is) => point(`page:${one.id}`, is)} onclick={() => {}} />{/each}
      </Section>
    {:else if view === 'cards'}
      <Section title="On a page">
        {#snippet end()}<Button size="small" icon={picking ? 'check' : 'checklist'} label={picking ? `${picks.length} selected` : 'Select several'} pressed={picking} onclick={() => (picking = !picking)} />{/snippet}
        {#each mixed as one (one.id)}
          <Card name={one.name} line={one.line} art={one.art} shape={shape(one)} {caption} badges={tell(one)} {corners} picked={picked(one.id)} aside={aside(`first:${one.id}`)} onpoint={(is) => point(`first:${one.id}`, is)}
            action={picking || one.shape === 'circle' ? undefined : { icon: 'play', label: `Play ${one.name}`, onclick: () => {} }} menu={picking ? undefined : menu} onclick={() => picking && flip(one.id)} />
        {/each}
      </Section>
      <Section title={inside ? 'With the name under it' : 'With the name inside'}>
        {#each mixed as one (one.id)}
          {@const id = `name:${one.id}`}
          <Card name={one.name} line={one.line} art={one.art} shape={shape(one)} caption={inside ? true : 'inside'} badges={tell(one)} corners={inside ? standing : above} picked={picked(one.id)} aside={aside(id)} onpoint={(is) => point(id, is)} onclick={() => picking && flip(one.id)} />
        {/each}
      </Section>
      {#each states as state (state.id)}
        <Section title={state.title}>
          {#each four as one (one.id)}
            {@const badges = state.done === undefined ? [] : state.done < 1 ? [{ id: 'left', sign: { value: state.done }, label: '38 min' }] : [{ id: 'done', icon: 'checkCircle' as const, label: 'Finished' }]}
            <Card name={one.name} line={one.line} art={one.art} shape={shape(one)} as={state.as} picked={state.picked} badges={tell({ ...one, badges })} {corners} onclick={() => {}} />
          {/each}
        </Section>
      {/each}
    {:else}
      <Section title="When the words change">
        {#snippet end()}<Stack across><Button size="small" icon={runs ? 'pause' : 'play'} label={runs ? 'Pause' : 'By itself'} onclick={() => (runs = !runs)} /><Button size="small" icon="refresh" label="Next" onclick={() => { runs = false; turned++; }} /></Stack>{/snippet}
        {#each changes.ways as { by, name, line, art } (by)}<Card caption {name} {line} {art} changes={by} badges={changes.on(turned)} corners={standing} onclick={() => {}} />{/each}
      </Section>
      <Section title="The same, anywhere else" list>
        {#each [changes.ways.slice(0, 4), changes.ways.slice(4)] as half, i (i)}<Cells label="The same, anywhere else">{#each half as { by, name } (by)}<Cell label={name}><Words role="title" text={step(changes.bigger)} {by} /></Cell>{/each}</Cells>{/each}
      </Section>
      <Section title="Icons that show it" list>
        {#each [signs.slice(0, 6), signs.slice(6)] as half, i (i)}<Cells label="Icons that show it">{#if !i}<Cell label="Drag this"><Slider bind:value={far} /></Cell>{/if}{#each half as { name, line, sign, says } (name)}<Cell label={name} {line} long value={says(far / 100)}><Sign {...sign(far / 100)} /></Cell>{/each}</Cells>{/each}
      </Section>
      {#each [...ideas, ...sets] as { title, cards } (title)}
        <Section {title}>
          {#each cards as one (one.id)}<Card {caption} name={one.name} art={one.art} shape={shape(one)} badges={one.badges} {corners} aside={aside(`${title}:${one.id}`)} onpoint={(is) => point(`${title}:${one.id}`, is)} onclick={() => {}} />{/each}
        </Section>
      {/each}
      <Section title="What the new ones take" list>
        {#each needs as { title, rows } (title)}<Cells {title}>{#each rows as { label, line } (label)}<Cell {label} {line} long />{/each}</Cells>{/each}
      </Section>
    {/if}
  </Page>
{/snippet}
{#snippet top()}
  {#if view === 'lists'}<Dock at="top" shown={!hub.over} whole={screen.phone && bar.open} leave={hub.rest}>{#snippet beside(room)}<SearchBar {room} card={found} />{/snippet}</Dock>
  {:else}<Dock at="top">
    {#snippet end()}<Button bare icon="sliders" label="Options" menu={options} />{/snippet}
  </Dock>{/if}
{/snippet}
{#snippet blur()}<Edge at="right" shade shown={hub.open} />{/snippet}
{#snippet side()}<HubSide {hub} />{/snippet}
{#snippet pill()}<HubPill {hub} shown={view === 'lists' && !(screen.phone && bar.open)} />{/snippet}
{#snippet toast()}
  <Dock at="bottom" shown={!(screen.narrow && (bar.open || hub.open))}><Segmented label="What to see" options={views} bind:value={() => view, turn} /></Dock>
{/snippet}

<Frame {content} bar={top} {blur} hub={side} {pill} {toast} />
