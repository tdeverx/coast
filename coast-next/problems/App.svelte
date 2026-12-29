<!-- Every idea in the sidebar of the same page. The buttons at the bottom left go from one to the next, and are only for trying. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Card, Cell, Chat, Dock, Edge, Frame, Hands, Hero, Page, Pill, Player, Rows, Section, Side, Stack, Switcher, lasts, screen, type Held, type NoteContent, type SidePage } from '../../coastal';
  import { from } from '../for-you/media';
  import { people, unlock } from '../hub/people';
  import { episode, film as ferry, Playback } from '../player/playback.svelte';
  import Sets from '../player/Sets.svelte';
  import Whole from '../player/Whole.svelte';
  import { statuses } from '../settings/list.svelte';
  import { ideas, parts } from './ideas';
  import Pages from './Pages.svelte';
  import { film, kinds, wheres, type Kind, type Report, Reports } from './reports.svelte';

  const reports = new Reports(), playback = new Playback(), hands = new Hands();
  const asked = () => ideas.find(({ n }) => `idea-${n}` === location.hash.slice(1)) ?? ideas.at(-1)!;
  let idea = $state.raw(asked()), open = $state(false), way = $state.raw<string[]>([]), admin = $state(false);
  let me = $state('rowan'), who = $state(false), status = $state('online'), rest = $state(0), room = $state(0), over = $state(false), volume = $state(70), controls = $state(false), stands = $state(0);
  const you = $derived(people.find(({ id }) => id === me)!), last = $derived(idea.n === 11), answers = $derived(admin || [8, 9, 10].includes(idea.n));

  const only = { 1: 'telling', 3: 'moment', 4: 'chat', 5: 'steps', 6: 'check', 7: 'together', 9: 'fix', 10: 'quick' } as const;
  const starts: Record<number, string> = { 1: 'tell', 2: 'sentence', 3: 'tell', 4: 'one:dub', 5: 'one:dub', 6: 'one:stop', 7: 'tell', 8: 'waits', 9: 'answer:late', 10: 'answer:late' };
  /** What plays for the title someone is at. */
  const watch = (at?: number) => { playback.start(reports.kind === 'show' ? { ...episode({ id: 'winterkeep-4', name: 'The Thaw', series: 'Winterkeep', season: 'Season 4', at: 3, art: film('winterkeep').wide, minutes: 48 }), at: at ?? 1452 } : { ...ferry, at: at ?? 2520 }); playback.full(); };
  const go = (to: string) => { way = way.includes(to) ? way.slice(0, way.indexOf(to) + 1) : to === 'list' ? ['list'] : [...way, to]; open = true; };
  const less = () => { if (way.length > 1) way = way.slice(0, -1); else if (last) way = []; else way = [starts[idea.n]!]; };
  const begin = () => {
    playback.stop(); reports.reset(); if (![1, 2, 11].includes(idea.n)) reports.kind = idea.n === 3 ? 'movie' : 'show';
    me = answers ? 'morgan' : 'rowan';
    if (idea.n === 3) { way = []; open = false; watch(); } else if (last) { way = admin ? ['waits'] : []; open = admin; } else { way = [starts[idea.n]!]; open = true; }
  };
  const to = (n: number) => { idea = ideas[(n - 1 + ideas.length) % ideas.length]!; admin = false; reports.kind = 'show'; history.replaceState(null, '', `#idea-${idea.n}`); begin(); };
  untrack(begin);

  /** From the page there is no moment, from the player it is where the movie is, which waits meanwhile. */
  const tell = (where?: string) => { reports.at = undefined; if (where) reports.where = where; way = ['tell']; open = true; };
  const flag = () => { reports.at = Math.floor(playback.last.at); reports.where = wheres[0]!; if (!playback.last.paused) playback.flip(); way = ['tell']; open = true; };
  const look = (one: Report) => { if (one.kind !== 'show' && one.kind !== 'movie') return; reports.kind = one.kind; open = false; watch(Math.max(0, (one.at ?? 0) - 10)); };
  const close = () => { open = false; if (playback.whole && playback.last.paused) playback.flip(); };

  const titled: Record<string, string> = { tell: 'What’s wrong?', sentence: 'What’s wrong?', list: 'Your reports', waits: 'Reports', find: 'Other subtitles', why: 'Say why' };
  const paged = (at: string): SidePage => ({ id: at, title: titled[at.split(':')[0]!] ?? reports.one(at.split(':')[1])?.name ?? '', content: page });
  const under = $derived(way.length ? paged(way[0]!) : undefined), deeper = $derived(way.length > 1 ? paged(way.at(-1)!) : undefined);
  const mine = $derived(reports.mine), checks = $derived(mine.find(({ stage, no }) => stage === 2 && !no));
  const rows = $derived<NoteContent[]>(answers ? [{ id: 'waits', icon: 'flag', title: 'Reports', line: `${reports.waits.length} to look at`, open: () => go('waits') }] : [{ id: 'mine', icon: 'flag', title: 'Your reports', line: checks ? 'Something is fixed' : `${mine.length} of them`, open: () => go('list') }]);
  let heard = $state<string[]>([]);
  const said = $derived<NoteContent[]>(last && !admin && !open && !playback.whole && checks && !heard.includes(checks.id) ? [{ id: `fixed-${checks.id}`, title: `${checks.name} is fixed`, line: 'Is it right for you too?', art: checks.art, stays: lasts.undo, actions: [{ text: 'Check it', tone: 'success', run: () => go(`one:${checks.id}`) }] }] : []);
  /** The one of yours that goes a step further when someone tries it out alone. */
  const moves = $derived(reports.mine.find(({ stage, no }) => stage < 2 && !no));
  const held = $derived<Held | undefined>(playback.whole ? { hands, playing: playback.last, volume: screen.phone ? undefined : volume, muted: playback.muted, onplay: playback.flip, onstop: playback.stop, onseek: playback.seek, onvolume: (to) => { volume = to; playback.muted = false; }, onmute: () => (playback.muted = !playback.muted),
    pages: [{ id: 'flag', icon: 'flag', label: 'Report a problem', onclick: flag }, { id: 'set', icon: 'subtitles', label: 'Subtitles, sound and quality', content: sets }] } : undefined);
  const episodes = $derived(['Ashfall', 'Below the Wall', 'Lanterns', 'The Thaw', 'Winter Road', 'Embers'].map((name, i) => ({ name, art: from(i + 3)[0]!.wide, line: `Episode ${i + 1}`, where: `Season 4, episode ${i + 1}` })));
</script>

<svelte:window onhashchange={() => to(asked().n)} onkeydown={(event) => { if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || playback.whole) return; if (event.key === 'Escape') { if (way.length > 1) less(); else close(); } if (event.key === 'ArrowRight') to(idea.n + 1); if (event.key === 'ArrowLeft') to(idea.n - 1); }} />

{#snippet page(_: boolean, it: SidePage)}<Pages at={it.id} {reports} only={only[idea.n as keyof typeof only]} me={you.name} still={playback.last.still} {go} back={less} onwatch={look} />{/snippet}
{#snippet sets()}<Sets {playback} />{/snippet}

{#snippet hero()}<Hero covered={open || playback.there} titles={[{ id: `${idea.n}-${reports.kind}`, name: last ? reports.title.name : idea.name, path: last ? 'Report a problem' : `${idea.n}. ${idea.part}`, story: last ? 'Three ways to tell: the flag here, the menu of an episode, and the flag while something plays.' : idea.says, art: reports.title.wide }]}>
  {#snippet actions()}
    {#if last}<Button material="clear" icon="play" label={reports.of.seerr ? 'Play' : 'Open'} onclick={() => reports.of.seerr && watch()} /><Button material="none" bare icon="flag" label="Report a problem" onclick={() => tell()} />
    {:else}<Button material="clear" icon="play" label="Try it" onclick={begin} />{/if}
  {/snippet}
</Hero>{/snippet}
{#snippet content()}<Page {hero}>
  {#if reports.kind === 'show'}<Section title="Season 4">{#each episodes as one (one.name)}<Card shape="wide" name={one.name} art={one.art} caption line={one.line}>{#snippet menu()}<Cell icon="play" label="Play" onclick={() => watch()} /><Cell icon="flag" label="Report a problem" onclick={() => tell(one.where)} />{/snippet}</Card>{/each}</Section>
  {:else}<Section title="New to you">{#each from(3) as { id, name, tall } (id)}<Card {name} art={tall} />{/each}</Section>{/if}
</Page>{/snippet}
{#snippet stage()}<Whole {playback} covered={open} {hands} bind:volume bind:controls bind:stands />{/snippet}
{#snippet blur()}<Edge at="right" shade shown={open} />{/snippet}

{#snippet side()}
  <Side label="Your hub" {open} onclose={close} covered={who} page={under} {deeper} back={way.length > 1 || (last && way.length) ? less : undefined}>
    {#snippet header()}<Switcher {people} bind:value={me} bind:open={who} {unlock} bind:status {statuses} leave={room} />{/snippet}
    <Stack><Rows label="What’s going on" notes={rows} /></Stack>
  </Side>
{/snippet}

{#snippet pill()}
  <Player playing={playback.playing} shown={!open} onplay={playback.flip} onstop={playback.stop} onseek={playback.seek} onfull={playback.full}>
    <Pill notes={said} onleave={() => checks && (heard = [...heard, checks.id])} you={{ name: you.name, art: you.face }} label="Your hub" pressed={open} shown={!playback.whole || controls || open} onclick={() => (open = !open)} bind:width={rest} bind:reach={room} bind:over>
      {#snippet beside(connected)}<Button bare icon="close" label="Close" {connected} onclick={close} />{/snippet}
    </Pill>
  </Player>
{/snippet}
{#snippet player()}<Chat lines={[]} alone player={held} at="middle" aside={open} shown={!!held && controls && !open} onsend={() => {}} onreact={() => {}} ongone={() => {}} />{/snippet}

<!-- Only for trying: which idea it is, and what goes on in it. -->
{#snippet toast()}
  <Dock at="left" wide above={(screen.phone && !!deeper) || (playback.whole && !open)} shown={!playback.whole || open || (controls && !screen.phone)}>
    <Stack across>
      <Button bare icon="left" label="The one before" onclick={() => to(idea.n - 1)} />
      <Button label={screen.phone ? `${idea.n}` : `${idea.n}. ${idea.name}`}>{#snippet menu()}{#each parts as part (part)}<Cell heading label={part} />{#each ideas.filter((one) => one.part === part) as one (one.n)}<Cell label={`${one.n}. ${one.name}`} pressed={one.n === idea.n} onclick={() => to(one.n)} />{/each}{/each}{/snippet}</Button>
      <Button bare icon="right" label="The next one" onclick={() => to(idea.n + 1)} />
      {#if [1, 2, 11].includes(idea.n)}<Button bare={screen.phone} icon={reports.of.icon} label={reports.of.name}>{#snippet menu()}{#each Object.entries(kinds) as [id, { name, icon }] (id)}<Cell {icon} label={name} pressed={reports.kind === id} onclick={() => { playback.stop(); reports.kind = id as Kind; reports.at = undefined; }} />{/each}{/snippet}</Button>{/if}
      {#if last}<Button bare={screen.phone} icon={admin ? 'server' : 'user'} label={admin ? 'Admin' : 'Member'} onclick={() => { admin = !admin; begin(); }} />{/if}
      {#if !answers && moves && [4, 5, 11].includes(idea.n)}<Button bare={screen.phone} icon="skip" label="Morgan’s next step" onclick={() => reports.next(moves.id)} />{/if}
    </Stack>
  </Dock>
{/snippet}

<Frame {content} stage={playback.there ? stage : undefined} {blur} hub={side} {pill} {player} {toast} />
