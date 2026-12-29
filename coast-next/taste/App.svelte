<!-- Eight ideas for teaching Coast a taste, all about the same made-up person. The bar at the foot goes from one to the next, `#4` opens one, and what someone says in one counts in all of them. -->
<script lang="ts">
  import { Button, Card, Cell, Cells, Dialog, Dock, Edge, Frame, Page, Pill, Section, Side, Stack, Surface, Swap, Text, lasts, screen, type NoteContent, type SidePage } from '../../coastal';
  import Ask from './Ask.svelte';
  import Bubbles from './Bubbles.svelte';
  import { ideas } from './ideas';
  import Learn from './Learn.svelte';
  import Line from './Line.svelte';
  import List from './List.svelte';
  import { people } from './people';
  import { artOf, Taste, word, type Shown } from './taste.svelte';
  import Wall from './Wall.svelte';
  import type { Movie } from './titles';
  import Why from './Why.svelte';
  import { type Trait } from './weigh';

  const clean = new URLSearchParams(location.search).has('clean');
  const read = () => ideas.find(({ n }) => `#${n}` === location.hash) ?? ideas[0]!;
  const taste = new Taste();
  let idea = $state.raw(read()), telling = $state(false), beside = $state(read().n === 1), about = $state.raw<{ movie: Movie; as: 'why' | 'not' }>(), room = $state(0);
  let notes = $state.raw<NoteContent[]>([]);
  const who = $derived(people.find(({ id }) => id === taste.who)!);
  const hear = () => { idea = read(); about = undefined; beside = idea.n === 1; };
  const step = (by: number) => { location.hash = `${ideas[(idea.n - 1 + by + ideas.length) % ideas.length]!.n}`; };
  const be = (id: string) => { taste.be(id); about = undefined; notes = []; beside = idea.n === 1; };
  const open = $derived(beside || !!about);
  const close = () => { beside = false; about = undefined; };

  const drop = (movie: Movie) => {
    taste.no = [...taste.no, movie.id];
    const gone = () => (notes = notes.filter(({ id }) => id !== movie.id));
    notes = [{ id: movie.id, title: `${movie.name} is gone`, line: 'Only this one', art: artOf(movie.id), stays: lasts.read, actions: [
      { text: 'Say why', run: () => { gone(); about = { movie, as: 'not' }; } }, { text: 'Undo', icon: 'undo', runs: true, run: () => { gone(); taste.no = taste.no.filter((id) => id !== movie.id); } }] }, ...notes.slice(0, 1)];
  };
  const changed = (trait: Trait) => { const id = `less-${trait}`, gone = () => (notes = notes.filter((one) => one.id !== id)); about = undefined; notes = [{ id, title: `Less ${word(trait)} from now on`, line: 'You find it under Your taste', icon: 'minus', stays: lasts.read, actions: [{ text: 'Undo', icon: 'undo', runs: true, run: () => { gone(); taste.tell(trait); } }] }]; };

  const page = $derived<SidePage>(about ? { id: `${about.as}-${about.movie.id}`, title: about.as === 'why' ? 'Why this one' : 'Not interested', art: artOf(about.movie.id), content: told } : { id: 'taste', title: 'Your taste', content: list });
  const says = ({ movie, match }: Shown) => (idea.n === 7 ? taste.whyOf(movie) : `${match.score}% match`);
  const moves = ({ match }: Shown) => `Was ${match.today}%, now ${match.score}%`;
</script>

<svelte:window onhashchange={hear} onkeydown={(event) => { if (event.defaultPrevented || telling || (event.target as Element).closest?.('[role=radiogroup], [role=group], input')) return; if (event.key === 'Escape') close(); const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key]; if (by && !open) step(by); }} />

{#snippet card(one: Shown, line: string)}
  {#snippet menu()}
    <Cell icon="info" label="Why this one" opens onclick={() => (about = { movie: one.movie, as: 'why' })} />
    <Cell icon="bookmark" label="Add to Later" disabled />
    <Cell icon="eyeOff" label="Not interested" onclick={() => drop(one.movie)} />
  {/snippet}
  <Card name={one.movie.name} art={artOf(one.movie.id)} caption {line} {menu} onclick={() => (about = { movie: one.movie, as: 'why' })} />
{/snippet}
{#snippet row(title: string, all: Shown[], line = says)}{#if all.length}<Section {title} shown={`${title} ${taste.who}`}>{#each all as one (one.movie.id)}{@render card(one, line(one))}{/each}</Section>{/if}{/snippet}
{#snippet nothing()}<Section title="For you" list="whole"><Text quiet>Nothing to go by yet. Say what you like, or rate something.</Text></Section>{/snippet}

{#snippet home()}
  {@const top = taste.picks.slice(0, 14)}
  {@const rest = taste.picks.slice(14, 28)}
  <Page>
    {#if top.length}{@render row('For you', top)}{:else}{@render nothing()}{/if}
    {@render row('Also worth a look', rest)}
  </Page>
{/snippet}
{#snippet versus()}
  <Page>
    <Section title={`${who.name}. ${who.asks}`} list="whole"><Stack across="wrap">{#each taste.said as [trait, how] (trait)}<Line {taste} {trait} {how} badge />{/each}</Stack></Section>
    {@render row('What changes most', taste.moved.slice(0, 14), moves)}
    {#if taste.before.length}{@render row('Suggested today', taste.before.slice(0, 14), ({ match }) => `${match.today}% match`)}{:else}<Section title="Suggested today" list="whole"><Text quiet>Nothing. Without ratings Coast has no idea yet.</Text></Section>{/if}
    {@render row('Suggested with this', taste.picks.slice(0, 14), ({ match }) => `${match.score}% match`)}
  </Page>
{/snippet}
{#snippet content()}
  <Swap id={`${idea.n > 1 && idea.n < 6 ? idea.n : idea.n === 8 ? 8 : 'home'}`} what={idea.n}>{#snippet children(n)}
    {#if n === 2}<Wall {taste} />{:else if n === 3}<Bubbles {taste} />{:else if n === 4}<Ask {taste} />{:else if n === 5}<Learn {taste} />{:else if n === 8}{@render versus()}{:else}{@render home()}{/if}
  {/snippet}</Swap>
{/snippet}

{#snippet list()}<List {taste} />{/snippet}
{#snippet told()}{#if about}<Why {taste} movie={about.movie} as={about.as} onless={changed} onnot={() => { const { movie } = about!; about = undefined; drop(movie); }} />{/if}{/snippet}

{#snippet blur()}<Edge at="right" shade shown={open} />{/snippet}
{#snippet hub()}<Side label="Your taste" {open} onclose={close} {page}>{#snippet children()}{/snippet}</Side>{/snippet}
{#snippet pill()}
  <Pill {notes} onleave={(note) => (notes = notes.filter(({ id }) => id !== note.id))} you={{ name: who.name }} label="Your taste" pressed={open} onclick={() => { if (open) close(); else beside = true; }} bind:width={room}>
    {#snippet beside(connected)}<Button bare icon="close" label="Close" {connected} onclick={close} />{/snippet}
  </Pill>
{/snippet}

<!-- Only for trying: which idea it is, and whose taste. -->
{#snippet names()}{#each ideas as { n, part, name }, i (n)}{#if ideas[i - 1]?.part !== part}<Cell heading label={part} />{/if}<Cell label={`${n}. ${name}`} pressed={n === idea.n} onclick={() => (location.hash = `${n}`)} />{/each}{/snippet}
{#snippet whos()}{#each people as { id, name, asks } (id)}<Cell label={name} line={asks} long pressed={id === taste.who} onclick={() => be(id)} />{/each}{/snippet}
{#snippet start()}<Button icon="user" label={`${who.name}, made up`} menu={whos} />{/snippet}
{#snippet bar()}{#if !clean}<Dock at="top" {start} shown={!(screen.narrow && open)} />{/if}{/snippet}
{#snippet toast()}{#if !clean}<Dock at="bottom" shown={!(screen.narrow && open)}><Stack center gap="nest"><Surface fit>
  <Button bare icon="left" label="The idea before" onclick={() => step(-1)} /><Button label={screen.phone ? `${idea.n}` : `${idea.n}. ${idea.name}`} menu={names} /><Button bare icon="info" label="About this idea" opens="dialog" onclick={() => (telling = true)} /><Button bare icon="right" label="The next idea" onclick={() => step(1)} />
</Surface></Stack></Dock>{/if}
<Dialog bind:open={telling} title={`${idea.n}. ${idea.name}`} message={idea.line}>
  <Cells material="fill"><Cell icon="plus" label="Good" line={idea.good} long /><Cell icon="minus" label="Less good" line={idea.bad} long /><Cell icon="user" label={`${who.name}, made up`} line={who.asks} long /></Cells>
  {#snippet actions()}<Button tinted label="Got it" onclick={() => (telling = false)} />{/snippet}
</Dialog>{/snippet}

<Frame {content} {bar} {blur} {hub} {pill} {toast} />
