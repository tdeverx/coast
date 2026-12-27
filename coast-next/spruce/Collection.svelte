<!-- A collection. `panels`: its top is made of what is in it. `scroll`: each title across the page, one after another. `fan`: its posters as a hand of cards. `order`: in order, with the number of each. `marathon`: all of it in one go. `all`: the best of them. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Card, Cell, Hero, Page, Rank, Section, Stack, Strip, Text, Tracker, type Featured } from '../../coastal';
  import { mine } from '../card/yours.svelte';
  import { heroOf, type Title } from '../search/brain/library';
  import Actions from './Actions.svelte';
  import { RAN, RUN, begin, clock, movie, panelOf, run, set, spoken, stateOf, wide } from './data';
  import Fan from './Fan.svelte';
  import type { Does, Foot } from './ideas.svelte';
  import Numbered from './Numbered.svelte';
  import Panels from './Panels.svelte';
  import Posters from './Posters.svelte';
  import Rest from './Rest.svelte';
  let { as, does, foot, covered = false }: { as: string; does: Does; foot: Foot; covered?: boolean } = $props();
  untrack(() => begin());

  let open = $state(movie.id), spot = $state<number>(), starts = $state(11 * 60), planned = $state(false), nodes = $state<HTMLElement[]>([]), aimed = false;
  const it = $derived(set.titles.find(({ id }) => id === open)!), i = $derived(set.titles.indexOf(it)), lined = $derived(as === 'panels' || as === 'scroll' || as === 'all');
  const seen = $derived(set.titles.filter((one) => stateOf(one).watched).length), away = $derived(set.titles.filter((one) => !one.here && !stateOf(one).request));
  const note = (one: Title) => { const { left, watched, rating, request } = stateOf(one); return left ? `${spoken(left)} left` : watched ? (rating ? `You gave it ${rating}` : 'You have seen it') : request === 'asked' ? 'You asked for it' : one.here ? [one.year, one.minutes && spoken(one.minutes)].filter(Boolean).join(', ') : 'Not in your library'; };
  const whole = $derived<Featured>({ id: `${set.name} ${as}`, name: set.name, art: wide(as === 'order' ? movie : set.titles[0]), tint: movie.tint ?? undefined, story: set.story, facts: ['Collection', `${set.titles.length} movies`, spoken(RUN)], note: `${seen} of ${set.titles.length} seen` });
  const lead = $derived<Featured>(as === 'fan' ? { ...heroOf(it), trailer: undefined, path: set.name, note: note(it) } : as === 'marathon' ? { ...whole, note: `Over at ${clock(ends)}${ends >= 24 * 60 ? ', the next day' : ''}` } : whole);
  /** With a break of a quarter of an hour between them. */
  const REST = 15, day = $derived(run.map((one, i) => ({ ...one, from: starts + one.at + i * REST }))), ends = $derived(starts + RUN + (run.length - 1) * REST);

  const at = (to: number) => run.findLast((one) => one.at <= to) ?? run[0]!;
  const what = (to: number) => { const { title, at: from } = at(to); return { id: title.id, name: title.name, line: note(title), art: title.wide ?? undefined, at: spoken(to - from), rest: `${spoken(RUN - to)} left` }; };
  const bring = (one: Title) => { open = one.id; if (as === 'scroll') { aimed = true; const node = nodes[set.titles.indexOf(one)]; if (node) scrollTo({ top: node.offsetTop - (innerHeight - node.offsetHeight) / 2, behavior: 'smooth' }); setTimeout(() => { aimed = false; }, 700); } }; // by hand: as long as a browser takes to get there
  const turn = (by: number) => { const one = set.titles[i + by]; return one && (() => { spot = undefined; bring(one); }); };
  const look = $derived(spot ?? (open === movie.id ? RAN : run[i]!.at));
  $effect(() => { if (!lined) return; const mine = line; foot.line = mine; return () => { if (foot.line === mine) foot.line = undefined; }; });
  /** The one in the middle of the screen is the one the line is at. */
  const read = () => { if (as !== 'scroll' || aimed) return; const far = nodes.map((node) => { const { top, height } = node.getBoundingClientRect(); return Math.abs(top + height / 2 - innerHeight / 2); }); const near = set.titles[far.indexOf(Math.min(...far))]; if (near && near.id !== open) { open = near.id; spot = undefined; } };
  const askAll = () => { for (const one of away) mine.set(one.id, { request: 'asked' }); };
</script>

<svelte:window onscroll={read} />

{#snippet begins()}<Button bare icon="play" label="Resume" onclick={() => does.play(movie)} />{/snippet}
{#snippet line()}<Tracker label={set.name} at={RAN} length={RUN} {look} chapters={run.map(({ title, at }) => ({ title: title.name, at }))} step={10} {what} onlook={(to) => { spot = to; if (to !== undefined && at(to).title.id !== open) bring(at(to).title); }} onback={turn(-1)} onnext={turn(1)} start={begins} />{/snippet}

{#snippet buttons(one: Title)}<Actions title={one} {does} />{/snippet}
{#snippet times()}{#each [9, 10, 11, 12, 14] as hour (hour)}<Cell label={clock(hour * 60)} value={`Over at ${clock(ends - starts + hour * 60)}`} pressed={starts === hour * 60} onclick={() => (starts = hour * 60)} />{/each}{/snippet}
{#snippet actions()}
  {#if as === 'fan'}{@render buttons(it)}
  {:else if as === 'marathon'}<Button material="clear" icon={planned ? 'check' : 'party'} label={planned ? 'Planned' : 'Plan it with friends'} onclick={() => (planned = !planned)} /><Button bare material="none" icon="bookmark" label="Keep for later" onclick={() => does.keep(movie.id)} />
  {:else}<Button material="clear" icon="play" label="Resume" onclick={() => does.play(movie)} />{#if away.length}<Button material="none" icon="download" label="Request the rest" onclick={askAll} />{/if}<Button bare material="none" icon="bookmark" label="Keep for later" onclick={() => does.keep(movie.id)} />{/if}
{/snippet}
{#snippet hero()}
  {#if as === 'panels' || as === 'all'}<Panels name={set.name} titles={set.titles} bind:open {note} actions={buttons} />
  {:else if as === 'fan'}<div style:position="relative" style:overflow="clip"><Hero titles={[lead]} {covered} {actions} /><Fan titles={set.titles} bind:open onopen={does.open} /></div>
  {:else}<Hero titles={[lead]} {covered} {actions} />{/if}
{/snippet}

{#snippet order()}<Section title={as === 'all' ? set.name : 'In order'} foot steps>{#each set.titles as one, i (one.id)}<Rank place={i + 1} art={panelOf(one)}><Posters all={[one]} {does} /></Rank>{/each}</Section>{/snippet}
{#snippet people()}<Section title="In all of them" href="#people">{#each set.people as { name, as, art } (name)}<Card shape="circle" caption {name} line={as} {art} onclick={() => does.meet(name)} />{/each}</Section>{/snippet}
{#snippet from()}<Text role="title">All in one go, from</Text><Button material="none" icon="clock" label={clock(starts)} menu={times} />{/snippet}
{#snippet marathon()}<Section title="All in one go" says={from} steps>{#each day as { title, minutes, from } (title.id)}<Strip as="length" name={title.name} line={`${clock(from)} to ${clock(from + minutes)}`} art={title.wide ?? undefined} part={minutes / 120} done={stateOf(title).watched ? undefined : title.id === movie.id ? 1 - (stateOf(title).left ?? 0) / minutes : undefined}>{#snippet children(picture)}<Card name={title.name} shape="wide" {picture} badges={stateOf(title).watched ? [{ id: 'watched', icon: 'checkCircle', bare: true, label: 'Watched' }] : []} corners={{ 'top-left': ['watched'] }} onclick={() => does.open(title.id)} />{/snippet}</Strip>{/each}</Section>{/snippet}

{#snippet across(one: Title, i: number)}<Numbered place={i + 1} bind:node={nodes[i]!}>{#snippet children()}{#snippet its()}{@render buttons(one)}{/snippet}<Hero place={i ? 'across' : 'top'} titles={[{ ...heroOf(one), trailer: undefined, path: `${set.name}, ${i + 1} of ${set.titles.length}`, note: note(one) }]} {covered} actions={its} onopen={i ? () => does.open(one.id) : undefined} />{/snippet}</Numbered>{/snippet}
{#snippet first()}{@render across(set.titles[0]!, 0)}{/snippet}

{#if as === 'scroll'}
  <Page hero={first}>
    <Stack>
      {#each set.titles.slice(1) as one, i (one.id)}{@render across(one, i + 1)}{/each}
    </Stack>
    {@render people()}
  </Page>
{:else}
  <Page {hero}>
    {#if as === 'marathon'}{@render marathon()}{/if}
    {#if as === 'order' || as === 'all' || as === 'marathon'}{@render order()}{/if}
    {#if as === 'all'}{@render marathon()}{/if}
    {@render people()}
    <Rest title={movie} {does} rows={['trailers', 'friends', 'alike']} onclip={() => does.play(movie)} />
  </Page>
{/if}
