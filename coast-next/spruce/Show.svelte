<!-- A show. `line`: all of it on the line at the foot, cut into seasons. `row`: every season in one row. `picture`: the episodes stand in the picture of their season. `airing`: what is still to come has its day. `best`: how good each one is. `all`: the best of them. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Card, Hero, Page, Section, Segmented, Strip, Swap, Text, Tracker, type Featured } from '../../coastal';
  import { long } from '../card/badges';
  import { mine } from '../card/yours.svelte';
  import { heroOf } from '../search/brain/library';
  import { nextOf } from '../title/pages';
  import { yoursOf } from '../title/play';
  import Actions from './Actions.svelte';
  import { airing, seasonArt, seasonTall, seasonsOf, show, starsOf, weekly } from './data';
  import type { Does, Foot } from './ideas.svelte';
  import Rest from './Rest.svelte';
  import Slices from './Slices.svelte';
  let { as, does, foot, covered = false }: { as: string; does: Does; foot: Foot; covered?: boolean } = $props();

  const comes = $derived(as === 'airing'), title = $derived(comes ? weekly : show), seasons = $derived(comes ? airing : seasonsOf(show));
  const all = $derived(seasons.flatMap((season) => season.episodes.map((episode, at) => ({ season, at, episode })))), next = $derived(nextOf(seasons, yoursOf));
  const here = $derived(next ? all.findIndex(({ episode }) => episode === next.episode) : all.findIndex(({ episode }) => yoursOf(episode).comes));
  let open = $state(untrack(() => next && all[here]?.episode.id)), season = $state(untrack(() => all[Math.max(0, here)]!.season.id)), chosen = $state<string>(), clip = $state<string>(), told = $state(false), whole = $state<Page>(), pointed = $state<string>();
  const one = $derived(all.find(({ episode }) => episode.id === chosen)), s = $derived(seasons.findIndex(({ id }) => id === season)), look = $derived(Math.max(0, all.findIndex(({ episode }) => episode.id === open)));
  const day = (date?: Date) => date?.toLocaleDateString('en-GB', { weekday: 'long' }) ?? '', lined = $derived(as === 'line' || as === 'all');
  const choose = (id: string) => { chosen = chosen === id ? undefined : id; clip = undefined; whole?.top(); };
  const place = ({ season, at }: { season: { name: string }; at: number }) => `${season.name}, episode ${at + 1}`;
  const lead = $derived.by<Featured>(() => {
    const plain = { ...heroOf(title), trailer: undefined }, [kind, year, ...rest] = plain.facts ?? [];
    const facts = [kind!, year!, `${seasons.length} season${seasons.length > 1 ? 's' : ''}`, ...rest], base = { ...plain, facts, ...(as === 'picture' && { id: `${title.id} ${season}`, art: seasonArt(s) }) };
    if (one) { const now = yoursOf(one.episode); return { ...base, id: one.episode.id, name: one.episode.name, logo: undefined, art: one.episode.art, path: `${title.name}, ${place(one).toLowerCase()}`, story: one.episode.story, facts: [one.episode.out?.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })].filter((one) => !!one) as string[], note: now.comes ? `Comes ${day(one.episode.out)}` : now.left ? `${long(now.left)} left` : now.watched ? 'You have seen it' : 'Not seen yet' }; }
    if (comes) return { ...base, note: `Episode ${here + 1} comes ${day(all[here]?.episode.out)} at 21:00` };
    if (as === 'best') return { ...base, note: 'You have seen all of it' };
    return { ...base, note: next && `${place(next)}${yoursOf(next.episode).left ? `, ${long(yoursOf(next.episode).left!)} left` : ''}` };
  });
  /** The line goes by episodes, and lies a little way into the one that is not over yet. */
  const at = $derived(next ? here + 0.5 : all.length); // by hand: halfway in it
  const what = (to: number) => { const i = Math.min(all.length - 1, Math.floor(to)), it = all[i]!, now = yoursOf(it.episode), sealed = !now.watched && !now.left; return { id: it.episode.id, name: sealed ? `Episode ${it.at + 1}` : it.episode.name, line: place(it), art: sealed ? undefined : it.episode.art, at: `${i + 1} of ${all.length}`, rest: `${all.length - i - 1} to go` }; };
  const to = (i: number) => { const it = all[i]; if (!it) return; open = it.episode.id; season = it.season.id; };
  $effect(() => { if (!lined) return; const mine = line; foot.line = mine; return () => { if (foot.line === mine) foot.line = undefined; }; });
  // In one long row the open one is brought into sight when the line moved to it.
  let row = $state<HTMLElement>();
  const follows = (to?: number) => { if (to === undefined) return; this_is = true; toEpisode(Math.floor(to)); };
  let this_is = false;
  const toEpisode = (i: number) => { to(Math.min(all.length - 1, Math.max(0, i))); if (as === 'all') queueMicrotask(() => row?.querySelectorAll('.strip')[look]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })); };
  const before = $derived((it: (typeof all)[number]) => (comes ? (yoursOf(it.episode).comes ? { place: it.episode.out!.getDate(), label: it.episode.out!.toLocaleDateString('en-GB', { weekday: 'short' }), art: it.episode.art } : undefined) : (as === 'row' || as === 'all') && !it.at ? { place: seasons.indexOf(it.season) + 1, art: seasonTall(seasons.indexOf(it.season)) } : undefined));
  const least = $derived(Math.min(...starsOf.map(({ stars }) => stars)));
  const says = $derived(starsOf.find(({ episode }) => episode.id === pointed));
</script>

{#snippet begins()}<Button bare icon="play" label="Resume" onclick={() => does.play(show)} />{/snippet}
{#snippet line()}<Tracker label={show.name} {at} length={all.length} look={look + 0.5} chapters={seasons.map(({ name, episodes }, i) => ({ title: name, at: seasons.slice(0, i).reduce((sum, { episodes }) => sum + episodes.length, 0) }))} step={1} {what} onlook={follows} onback={look > 0 ? () => toEpisode(look - 1) : undefined} onnext={look < all.length - 1 ? () => toEpisode(look + 1) : undefined} start={begins} />{/snippet}

{#snippet actions()}
  {#if one}{@const now = yoursOf(one.episode)}<Actions {title} {does} icon={now.comes ? 'bell' : 'play'} label={now.comes ? 'Tell me' : now.left ? 'Resume' : now.watched ? 'Watch again' : 'Play'} onplay={() => (now.comes ? (told = true) : does.play(title, false, one))} back={`Back to ${title.name}`} onback={() => (chosen = undefined)} />
  {:else if comes}<Actions {title} {does} icon={told ? 'check' : 'bell'} label={told ? 'You will hear' : 'Tell me'} onplay={() => (told = !told)} />
  {:else}<Actions {title} {does} label={as === 'best' ? 'Watch again' : 'Resume'} onplay={() => does.play(title)} />{/if}
{/snippet}
{#snippet choices()}<Segmented label="Season" options={seasons.map(({ id, name }) => ({ value: id, label: name }))} bind:value={season} onchange={() => { chosen = undefined; }} />{/snippet}
{#snippet inside()}<Section title="Episodes" shown={season} end={choices}>{#snippet children(which)}<Slices {title} all={all.filter((one) => one.season.id === which)} bind:open {chosen} {does} onchoose={choose} />{/snippet}</Section>{/snippet}
{#snippet hero()}<Hero titles={[lead]} place={as === 'picture' ? 'across' : 'top'} {covered} {actions} row={as === 'picture' ? inside : undefined} />{/snippet}
{#snippet named()}<Swap id={says?.episode.id ?? 'all'} what={says ? `${says.episode.name}` : 'How good each one is'}>{#snippet children(text)}<Text role="title">{text}</Text>{/snippet}</Swap>{/snippet}

<Page {hero} bind:this={whole}>
  {#if as === 'line'}{@render inside()}
  {:else if as === 'row' || as === 'all' || comes}<div bind:this={row} style:display="contents"><Section title="Episodes" at={as === 'airing' ? 0 : Math.max(0, here - 2)} steps><Slices {title} {all} bind:open {chosen} {before} {does} onchoose={choose} /></Section></div>
  {:else if as === 'best'}
    <Section title="How good each one is" says={named} foot steps>{#each starsOf as { episode, s, at, stars, season } (episode.id)}<Strip as="bar" name={episode.name} art={episode.art} part={0.3 + 0.7 * ((stars - least) / (5 - least))} count={String(stars)}>{#snippet children(picture)}<Card name={`${episode.name}, season ${s + 1}, episode ${at + 1}`} shape="wide" {picture} action={{ icon: 'play', label: `Play ${episode.name}`, onclick: () => does.play(show, true, { season, at }) }} onpoint={(is) => { pointed = is ? episode.id : pointed === episode.id ? undefined : pointed; }} onclick={() => choose(episode.id)} />{/snippet}</Strip>{/each}</Section>
  {/if}
  <Rest {title} {does} rows={['story', ...(comes ? [] : ['friends' as const]), 'cast', 'trailers', 'alike', 'about']} {clip} onclip={(id) => { clip = id; does.play(title); }} />
</Page>
