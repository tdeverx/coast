<!-- Finding something new. `front`: a page made for you. `doors`: every way in. `one`: one at a time, as large as the screen. `sentence`: you say what you want. -->
<script lang="ts">
  import { Button, Card, Cell, Cutout, Deck, Empty, Hero, Page, Rank, Section, Stack, Text, World, type Featured } from '../../coastal';
  import type { Attachment } from 'svelte/attachments';
  import { heroOf, type Title } from '../search/brain/library';
  import { alikes, all, because, decades, front, genres, houses, lists, loved, moods, notHere, stars, top, wallOf, wide, worlds } from './data';
  import type { Does } from './ideas';
  import { mine } from '../card/yours.svelte';
  import Posters from './Posters.svelte';
  import { waits, moves } from '../../coastal/tokens/hands';
  let { as = 'front', does, covered = false }: { as?: 'front' | 'doors' | 'one' | 'sentence'; does: Does; covered?: boolean } = $props();
  let shown = $state(0), asked = $state<string[]>([]);
  const of = (id: string) => front.find((one) => one.id === id)!;
  const ask = (id: string) => { asked = asked.includes(id) ? asked.filter((one) => one !== id) : [...asked, id]; };

  // One at a time: up and down goes on, like through a feed.
  const why = ['Because you like Zootopia', 'Mira gave it 5', 'New this week', 'You keep coming back to witches', 'Three friends want to see it', 'It ends on Sunday', 'You said more like this', 'From people who made what you love', 'Rowan is on it', 'You have not seen anything this scary since May'];
  const deck = $derived(front.map((one, i): Featured => ({ ...heroOf(one, { note: why[i % why.length] }), trailer: undefined })));
  const step = (by: number) => { shown = (shown + by + deck.length) % deck.length; };
  const feed: Attachment<HTMLElement> = (node) => {
    const stop = new AbortController(), { signal } = stop;
    let far = 0, held = false, quiet: ReturnType<typeof setTimeout> | undefined, from: number | undefined;
    node.addEventListener('wheel', (event) => {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      event.preventDefault(); clearTimeout(quiet); quiet = setTimeout(() => { held = false; far = 0; }, waits.quiet);
      if (held) return;
      far += event.deltaY;
      if (Math.abs(far) > moves.turns) { held = true; step(Math.sign(far)); }
    }, { signal, passive: false });
    node.addEventListener('touchstart', ({ touches }) => { from = touches[1] ? undefined : touches[0]!.clientY; }, { signal, passive: true });
    node.addEventListener('touchend', ({ changedTouches: [one] }) => { if (from !== undefined && Math.abs(one!.clientY - from) > moves.turns) step(-Math.sign(one!.clientY - from)); from = undefined; }, { signal, passive: true });
    return () => { stop.abort(); clearTimeout(quiet); };
  };

  // The sentence
  const choice = {
    what: ['Movies', 'Shows', 'Anything'], kind: ['all', ...genres.map(({ name }) => name)], when: ['any time', ...decades.map(({ decade }) => `the ${decade}s`)], seen: ['you haven’t seen', 'you have seen', 'seen or not'],
  };
  let said = $state({ what: 'Movies', kind: genres[2]?.name ?? 'all', when: 'any time', seen: 'you haven’t seen' });
  const fits = (one: Title) => (said.what === 'Anything' || (one.kind === 'show') === (said.what === 'Shows')) && (said.kind === 'all' || one.genres.some((genre) => genre.includes(said.kind))) && (said.when === 'any time' || Math.floor((one.year ?? 0) / 10) * 10 === parseInt(said.when.slice(4))) && (said.seen === 'seen or not' || !!mine.of(one.id).watched === (said.seen === 'you have seen'));
  const found = $derived(all.filter(fits));
  const surprise = () => { const any = (list: string[]) => list[Math.floor(Math.random() * list.length)]!; for (let i = 0; i < 40; i++) { said = { what: any(choice.what), kind: any(choice.kind), when: any(choice.when), seen: 'you haven’t seen' }; if (found.length > 5) return; } };
</script>

<svelte:window onkeydown={(event) => { if (as !== 'one' || covered || event.target !== document.body) return; const by = { ArrowDown: 1, ArrowUp: -1 }[event.key]; if (by) { event.preventDefault(); step(by); } }} />

{#snippet actions(one: Featured)}
  <Button material="clear" icon="info" label="Learn more" onclick={() => does.open(one.id)} />
  <Button bare material="none" icon="bookmark" label="Keep for later" pressed={does.saved(one.id)} whenOn={{ label: 'Kept for later' }} onclick={() => does.keep(one.id)} />
{/snippet}
{#snippet does1(one: Featured)}
  {@const it = of(one.id)}
  {#if it.here}<Button material="clear" icon="play" label="Play" onclick={() => does.play(it)} />{:else}<Button material="clear" icon="download" label="Request" pressed={asked.includes(one.id)} whenOn={{ icon: 'check', label: 'Requested' }} onclick={() => ask(one.id)} />{/if}
  <Button bare material="none" icon="bookmark" label="Keep for later" pressed={does.saved(one.id)} whenOn={{ label: 'Kept for later' }} onclick={() => { does.keep(one.id); }} />
  <Button bare material="none" icon="close" label="Not for me" onclick={() => step(1)} />
  <Button bare material="none" icon="info" label="Learn more" onclick={() => does.open(one.id)} />
{/snippet}
{#snippet networks()}<Section title="Networks and studios" steps>{#each houses as one (one.id)}<World as="wall" name={one.name} arts={wallOf(one).slice(0, 14)} onclick={() => does.house(one.id)} />{/each}</Section>{/snippet}
{#snippet walls(title: string, all: { name: string; line: string; arts: string[] }[])}<Section {title} steps>{#each all as { name, arts } (name)}<World as="wall" {name} {arts} onclick={() => { if (as === 'doors') does.go(10); }} />{/each}</Section>{/snippet}
{#snippet people()}<Section title="People" steps>{#each stars.slice(0, 16) as { name, art } (name)}<Card shape="circle" caption {name} {art} onclick={() => does.person(name)} />{/each}</Section>{/snippet}
{#snippet planets()}<Section title="Universes" steps>{#each worlds as { name, line, arts } (name)}<World {name} {line} {arts} onclick={() => {}} />{/each}</Section>{/snippet}

{#if as === 'front'}
  {#snippet hero()}<Hero titles={deck.slice(0, 5).map((one) => ({ ...one }))} {covered} {actions} />{/snippet}
  {#snippet says()}<Text role="title">Because you loved</Text><Cutout text={because.name} art={wide(because)} onclick={() => does.open(because.id)} />{/snippet}
  <Page {hero}>
    <Section title="Top 10 this week" foot steps>{#each top as one, i (one.id)}<Rank place={i + 1} art={one.tall ?? undefined}><Posters all={[one]} {does} /></Rank>{/each}</Section>
    <Section title={`Because you loved ${because.name}`} {says} steps><Posters all={alikes} {does} /></Section>
    {@render networks()}
    <Section title="Friends love these" steps><Posters all={loved} {does} /></Section>
    {@render walls('What are you in the mood for?', moods)}
    <Section title="Not in your library yet" steps><Posters all={notHere} {does} /></Section>
    {@render people()}
    <Section title="Lists people made" foot steps>{#each lists as { name, line, titles } (name)}<Deck {name} {line} arts={titles.map(({ tall }) => tall!)} />{/each}</Section>
  </Page>
{:else if as === 'doors'}
  <Page>
    {@render walls('What are you in the mood for?', moods)}
    {@render walls('Genres', genres)}
    <Section title="Decades" steps>{#each decades as { decade, titles } (decade)}<Rank place={`${String(decade).slice(2)}s`} art={wide(titles[0])}><Deck name={`${decade}s`} line={`${titles.length * 9} titles`} arts={titles.map(({ tall }) => tall!)} onclick={() => does.go(10)} /></Rank>{/each}</Section>
    {@render networks()}
    {@render planets()}
    {@render people()}
  </Page>
{:else if as === 'one'}
  {#snippet hero()}<div {@attach feed}><Hero full hold={0} titles={[deck[shown]!]} {covered} actions={does1} /></div>{/snippet}
  <Page {hero} />
{:else}
  {#snippet part(key: keyof typeof said)}{#snippet options()}{#each choice[key] as one (one)}<Cell label={one} pressed={said[key] === one} onclick={() => { said = { ...said, [key]: one }; }} />{/each}{/snippet}<Button label={said[key]} menu={options} />{/snippet}
  {#snippet says()}<Text role="title">Show me</Text>{@render part('kind')}{@render part('what')}<Text role="title">from</Text>{@render part('when')}{@render part('seen')}{/snippet}
  {#snippet end()}<Button icon="shuffle" label="Surprise me" onclick={surprise} />{/snippet}
  {#snippet nothing()}<Empty caption sky="clear" title="Nothing like that" line="Try another time, or another kind."><Button material="clear" label="Surprise me" onclick={surprise} /></Empty>{/snippet}
  <Page><Section title="Show me" {says} {end} list="cards" shown={Object.values(said).join(' ')} instead={found.length ? undefined : nothing}><Posters all={found} {does} /></Section></Page>
{/if}
