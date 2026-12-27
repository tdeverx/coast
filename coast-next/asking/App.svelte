<!-- Every idea in the sidebar of the same page. The buttons at the bottom left go from one to the next, and are only for trying. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Cell, Dock, Edge, Frame, Hero, Page, Pill, Rows, Card, Section, Side, Stack, Switcher, screen, type NoteContent, type SidePage } from '../../coastal';
  import { from } from '../for-you/media';
  import { people, unlock } from '../hub/people';
  import { statuses } from '../settings/list.svelte';
  import { Asks, show } from './asks.svelte';
  import { ideas, parts } from './ideas';
  import Ideas from './Ideas.svelte';
  import Together from './Together.svelte';

  const asks = new Asks();
  const asked = () => ideas.find(({ n }) => `idea-${n}` === location.hash.slice(1)) ?? ideas.at(-1)!;
  let idea = $state.raw(asked()), open = $state(true), on = $state<'idea' | 'sent' | 'change' | 'rows'>('idea');
  let me = $state('morgan'), who = $state(false), status = $state('online'), rest = $state(0), room = $state(0), over = $state(false);
  const you = $derived(people.find(({ id }) => id === me)!);
  /** Idea 17: the pages that lie over each other, and whose they are. */
  let way = $state.raw<string[]>(['ask']), admin = $state(false);
  const go = (to: string) => { way = way.includes(to) ? way.slice(0, way.indexOf(to) + 1) : to === 'list' ? [way[0]!, to] : [...way, to]; };
  const less = () => { way = way.length > 1 ? way.slice(0, -1) : way; };
  const flow = (at: string): SidePage => ({ id: at, title: { ask: 'How much?', list: 'Your requests' }[at] ?? asks.mine.find(({ id }) => at === `follow:${id}`)?.name ?? (at.startsWith('why') ? 'Say why' : asks.title.name), named: ['pick', 'change', 'people'].includes(at) || at.startsWith('answer'), content: together });
  /** Idea 2 has nothing to fill in: opening it already asked. */
  const begin = () => { asks.reset(); way = [admin ? 'people' : 'ask']; on = 'idea'; open = idea.n !== 8; if (idea.n === 2) asks.send(); };
  const to = (n: number) => { idea = ideas[(n - 1 + ideas.length) % ideas.length]!; history.replaceState(null, '', `#idea-${idea.n}`); begin(); };
  untrack(begin);
  const back = () => { if (idea.n === 17) return less(); if (on === 'change') on = idea.n === 2 ? 'idea' : 'sent'; else if (on === 'sent') { asks.drop('new'); on = 'idea'; } else on = 'rows'; };
  const under = $derived.by((): SidePage | undefined => (!open || on === 'rows' || idea.n === 8 ? undefined : idea.n === 17 ? flow(way[0]!) : {
    id: `idea-${idea.n}`, title: idea.title === 'Winterkeep' && asks.movie && idea.both ? asks.title.name : idea.title, named: [1, 5, 10, 11, 13, 15].includes(idea.n),
    content: page,
  }));
  const deeper = $derived.by((): SidePage | undefined => (!under ? undefined : idea.n === 17 ? (way.length > 1 ? flow(way.at(-1)!) : undefined) : on === 'change' ? { id: 'x-change', title: asks.title.name, named: true, content: page } : on === 'sent' ? { id: 'w-sent', title: 'Your requests', content: page } : undefined));
  /** What the page is about is behind it. */
  const behind = $derived(idea.n === 12 ? from(9)[0]!.wide : idea.title === 'Winterkeep' || [4, 8, 16, 17].includes(idea.n) ? asks.title.wide : from(idea.n % 12)[0]!.wide);
  // Idea 8: what the pill says and holds.
  const moves = $derived(asks.mine.find(({ id }) => way.at(-1) === `follow:${id}`) ?? asks.mine.find(({ id }) => id === 'new'));
  const inPill = $derived.by((): NoteContent | undefined => idea.n === 17 ? (admin || open || !moves || moves.step < 1 ? undefined : { id: `pill-${moves.step}`, title: moves.step === 3 ? `${moves.name} is here` : moves.name, line: moves.step === 3 ? moves.what : moves.step === 2 ? `On its way, ${Math.round((moves.done ?? 0) * 100)}%` : 'Morgan said yes', art: moves.wide, done: moves.step === 2 ? moves.done : undefined, actions: moves.step === 3 ? [{ text: 'Play', tone: 'success', run: () => {} }] : undefined }) : idea.n !== 8 || asks.step < 1 ? undefined : { id: `pill-${asks.step}`, title: asks.step === 3 ? 'Winterkeep is here' : 'Winterkeep', line: asks.step === 3 ? 'Seasons 4 and 5' : asks.step === 2 ? `On its way, ${Math.round(asks.done * 100)}%` : 'Morgan said yes', art: show.wide, done: asks.step === 2 ? asks.done : undefined, actions: asks.step === 3 ? [{ text: 'Play', tone: 'success', run: () => {} }] : undefined });
  const rows: NoteContent[] = [{ id: 'requests', icon: 'ticket', title: 'Your requests', line: '4 of them', open: () => (on = 'idea') }];
</script>

<svelte:window onhashchange={() => to(asked().n)} onkeydown={(event) => { if (event.target instanceof HTMLInputElement) return; if (event.key === 'Escape') back(); if (event.key === 'ArrowRight') to(idea.n + 1); if (event.key === 'ArrowLeft') to(idea.n - 1); }} />

{#snippet page(_: boolean, it: SidePage)}<Ideas n={it.id === 'x-change' ? 'change' : it.id === 'w-sent' ? 'sent' : Number(it.id.slice(5))} {asks} onsent={() => (on = 'sent')} onchange={() => (on = 'change')} onback={back} />{/snippet}

{#snippet together(_: boolean, it: SidePage)}<Together at={it.id} {asks} {go} back={less} />{/snippet}

{#snippet hero()}<Hero titles={[{ id: `${idea.n}`, name: idea.name, path: `${idea.n}. ${idea.part}`, story: idea.says, art: behind }]} covered={open}>{#snippet actions()}<Button material="clear" icon="play" label={idea.n === 8 ? 'Next step' : 'Try it'} onclick={idea.n === 8 ? asks.next : begin} />{/snippet}</Hero>{/snippet}
{#snippet content()}<Page {hero}><Section title="New to you">{#each from(3) as { id, name, tall } (id)}<Card {name} art={tall} />{/each}</Section></Page>{/snippet}
{#snippet blur()}<Edge at="right" shade shown={open} />{/snippet}

{#snippet side()}
  <Side label="Your hub" {open} onclose={() => (open = false)} covered={who} page={under} {deeper} back={deeper && back}>
    {#snippet header()}<Switcher {people} bind:value={me} bind:open={who} {unlock} bind:status {statuses} leave={room} />{/snippet}
    <Stack><Rows label="What’s going on" notes={rows} /></Stack>
  </Side>
{/snippet}

{#snippet pill()}
  <Pill notes={inPill ? [inPill] : []} you={{ name: you.name, art: you.face }} label="Your hub" pressed={open} onclick={() => (open = !open)} bind:width={rest} bind:reach={room} bind:over>
    {#snippet beside(connected)}<Button bare icon="close" label="Close" {connected} onclick={() => (open = false)} />{/snippet}
  </Pill>
{/snippet}

<!-- Only for trying: which idea it is, and what goes on in it. -->
{#snippet toast()}
  <Dock at="left" above={screen.phone && !!deeper}>
    <Stack across gap="nest">
      <Button bare icon="left" label="The one before" onclick={() => to(idea.n - 1)} />
      <Button label={screen.phone ? `${idea.n}` : `${idea.n}. ${idea.name}`}>{#snippet menu()}{#each parts as part (part)}<Cell heading label={part} />{#each ideas.filter((one) => one.part === part) as one (one.n)}<Cell label={`${one.n}. ${one.name}`} pressed={one.n === idea.n} onclick={() => to(one.n)} />{/each}{/each}{/snippet}</Button>
      <Button bare icon="right" label="The next one" onclick={() => to(idea.n + 1)} />
      {#if idea.both}<Button icon={asks.movie ? 'film' : 'tv'} label={asks.movie ? 'Movie' : 'Show'} onclick={() => { asks.movie = !asks.movie; begin(); }} />{/if}
      {#if idea.n === 17}<Button icon={admin ? 'server' : 'user'} label={admin ? 'Admin' : 'Member'} onclick={() => { admin = !admin; begin(); }} />{#if !admin && moves}<Button bare={screen.phone} icon="skip" label="Next step" onclick={() => asks.advance(moves.id)} />{/if}{/if}
      {#if idea.steps}<Button icon="skip" label="Next step" onclick={asks.next} />{/if}
    </Stack>
  </Dock>
{/snippet}

<Frame {content} {blur} hub={side} {pill} {toast} />
