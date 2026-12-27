<!-- A movie. `stopped`: the top is the picture you stopped at, and the line at the foot goes through the rest. `scenes`: its scenes as slices. `states`: the page goes by whether you have seen it. `night`: when to watch it, and with whom. `place`: the collection stands in its picture. `all`: the best of them. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Card, Heads, Hero, Page, Rating, Section, Strip, Tracker, type Featured } from '../../coastal';
  import { mine } from '../card/yours.svelte';
  import { heroOf } from '../search/brain/library';
  import { pageOf } from '../title/library';
  import Actions from './Actions.svelte';
  import { AT, LONG, begin, clock, evenings, movie, names, sceneAt, scenes, set, spoken, stateOf } from './data';
  import type { Does, Foot, Where } from './ideas.svelte';
  import Posters from './Posters.svelte';
  import When from './When.svelte';
  import Rest, { type Row } from './Rest.svelte';
  let { as, where = 'half', does, foot, covered = false }: { as: string; where?: Where; does: Does; foot: Foot; covered?: boolean } = $props();
  begin(untrack(() => where));
  $effect(() => { const now = where; untrack(() => { begin(now); look = undefined; clip = undefined; }); });

  /** The minute someone looks at, on the line or in the row of scenes. Without it, where they are. */
  let look = $state<number>(), clip = $state<string>(), evening = $state<number>(), invited = $state(false), at = $state(untrack(() => movie.id)), whole = $state<Page>();
  const here = $derived(where === 'half' ? AT : where === 'seen' ? LONG : 0), minute = $derived(look ?? here), now = $derived(sceneAt(Math.min(minute, LONG - 1)));
  const sealed = (from: number) => from > here;
  let open = $derived(where === 'half' ? sceneAt(AT).name : undefined);
  const lined = $derived((as === 'stopped' || as === 'all') && where === 'half'), staged = $derived(as === 'states' || as === 'all');
  const one = $derived(as === 'place' ? set.titles.find(({ id }) => id === at)! : movie), film = $derived(pageOf(movie.id)?.page.clips?.find(({ id }) => id === clip));
  const picked = $derived(evening === undefined ? undefined : evenings[evening]), facts = $derived(stateOf(one));
  const lead = $derived.by<Featured>(() => {
    const plain = { ...heroOf(one), trailer: undefined };
    if (film) return { ...plain, id: `${one.id} ${film.id}`, note: film.name, art: film.art ?? plain.art, trailer: { src: film.src, part: film.part } };
    if (as === 'night') return { ...plain, note: picked ? `Tonight at ${clock(picked.at)}, over at ${clock(picked.at + LONG)}` : `${spoken(LONG - AT)} left` };
    if (as === 'place') return { ...plain, note: !one.here ? 'Not in your library' : facts.left ? `${spoken(facts.left)} left` : facts.watched ? 'You have seen it' : `${set.titles.indexOf(one) + 1} of ${set.titles.length}` };
    if (staged && where === 'new') return { ...plain, note: '94% your taste' };
    if (staged && where === 'seen') return { ...plain, note: facts.rating ? `You gave it ${facts.rating}` : 'What did you think?' };
    if (as === 'states') return { ...plain, note: `${spoken(LONG - AT)} left` };
    const still = lined || look !== undefined;
    return { ...plain, art: still ? (sealed(now.at) ? now.soft : now.art) : plain.art, story: look === undefined ? plain.story : undefined, note: look === undefined ? `${spoken(LONG - AT)} left` : sealed(now.at) ? `${spoken(minute)} in, still ahead of you` : `${spoken(minute)} in, ${now.name}` };
  });
  const rows = $derived<Row[]>(!staged ? ['story', 'friends', 'cast', 'trailers', 'alike', 'about'] : where === 'new' ? ['story', 'trailers', 'cast', 'friends', 'set', 'alike', 'about'] : where === 'half' ? ['cast', 'friends', 'set', 'trailers', 'alike', 'about'] : ['friends', 'cast', 'alike', 'trailers', 'about']);
  const later = $derived(set.titles.slice(set.titles.indexOf(movie) + 1));
  const show = (id: string) => { clip = clip === id ? undefined : id; whole?.top(); };
  const turn = (by: number) => { const i = scenes.indexOf(now) + by; return scenes[i] && (() => { look = scenes[i]!.at === sceneAt(here).at ? undefined : scenes[i]!.at; }); };
  $effect(() => { if (!lined) return; const mine = line; foot.line = mine; return () => { if (foot.line === mine) foot.line = undefined; }; });
  const what = (at: number) => { const one = sceneAt(at), ahead = sealed(one.at); return { id: `${one.name} ${ahead}`, name: ahead ? `Scene ${scenes.indexOf(one) + 1}` : one.name, line: ahead ? 'Still ahead of you' : undefined, art: ahead ? one.soft : one.small, at: clock(at).replace(/^0/, ''), rest: `${spoken(LONG - at)} left` }; };
</script>

{#snippet begins()}<Button bare icon="play" label="Resume" onclick={() => does.play(movie)} />{/snippet}
{#snippet line()}<Tracker label={movie.name} at={here} length={LONG} look={minute} chapters={scenes.map(({ name, at }) => ({ title: name, at }))} step={1} {what} onlook={(to) => { if (to !== undefined) { clip = undefined; look = Math.abs(to - here) < 1 ? undefined : to; } }} onback={turn(-1)} onnext={turn(1)} start={begins} />{/snippet}

{#snippet stars()}<Rating label="Your stars" value={facts.rating ?? 0} onchange={(rating) => mine.set(movie.id, { rating })} />{/snippet}
{#snippet company()}{#if picked}<Heads faces={picked.faces} />{/if}{/snippet}
{#snippet actions()}
  {#if clip}<Actions title={one} {does} back={`Back to ${one.name}`} onback={() => (clip = undefined)} />
  {:else if as === 'night' && picked}<Actions title={one} {does} icon={invited ? 'check' : 'party'} label={invited ? 'Invited' : `Invite ${names(picked.faces)}`} onplay={() => (invited = !invited)} extra={company} back="Another time" onback={() => (evening = undefined)} />
  {:else if look !== undefined}<Actions title={one} {does} label={`Play from ${clock(minute).replace(/^0/, '')}`} onplay={() => does.play(one)} back="Back to where you are" onback={() => (look = undefined)} />
  {:else}<Actions title={one} {does} extra={staged && where === 'seen' ? stars : undefined} />{/if}
{/snippet}
{#snippet row()}<Section title={set.name} href="#14">{#each set.titles as one (one.id)}<Card name={one.name} art={one.tall ?? undefined} badges={one.id === at ? [{ id: 'here', icon: 'eye', bare: true, label: 'Shown at the top' }] : stateOf(one).watched ? [{ id: 'watched', icon: 'checkCircle', bare: true, label: 'Watched' }] : []} corners={{ 'top-right': ['here'], 'top-left': ['watched'] }} onclick={() => (at = one.id)} />{/each}</Section>{/snippet}
{#snippet hero()}<Hero titles={[lead]} place={as === 'place' ? 'across' : 'top'} hold={clip ? 0 : undefined} {covered} {actions} row={as === 'place' ? row : undefined} />{/snippet}

{#snippet cut()}<Section title={where === 'seen' ? 'See it again from' : 'Scenes'} at={where === 'half' ? Math.max(0, scenes.indexOf(sceneAt(AT)) - 3) : 0} steps>
  {#each scenes as one, i (one.name)}{@const ahead = sealed(one.at)}{@const wide = open === one.name}
    <Strip name={ahead ? `Scene ${i + 1}` : one.name} line={clock(one.at).replace(/^0/, '')} short={String(i + 1)} art={one.small} open={wide} sealed={ahead} done={one.name === sceneAt(AT).name && where === 'half' ? (AT - one.at) / ((scenes[i + 1]?.at ?? LONG) - one.at) : undefined}>{#snippet children(picture)}<Card name={ahead ? `Scene ${i + 1}` : one.name} shape="wide" {picture} slim={!wide} action={{ icon: 'play', label: `Play from ${clock(one.at)}`, onclick: () => does.play(movie) }} onpoint={(is) => { if (is && !ahead) open = one.name; }} onclick={() => { if (!wide) open = one.name; else { look = one.at; whole?.top(); } }} />{/snippet}</Strip>
  {/each}
</Section>{/snippet}

<Page {hero} bind:this={whole}>
  {#if as === 'night'}
    <Section title="Start tonight at" steps>{#each evenings as one, i (one.at)}<When time={clock(one.at)} art={scenes[(i * 3 + 1) % scenes.length]!.small} faces={one.faces} over={`Over at ${clock(one.at + LONG)}`} aside={evening !== undefined && evening !== i} onclick={() => { evening = evening === i ? undefined : i; invited = false; whole?.top(); }} />{/each}</Section>
  {/if}
  {#if as === 'scenes' || (as === 'all' && where !== 'new')}{@render cut()}{/if}
  {#if staged && where === 'seen'}<Section title="What comes next" size="large" steps><Posters all={later} {does} large /></Section>{/if}
  <Rest title={movie} {does} {rows} quiet={staged && where !== 'seen'} {clip} onclip={show} />
</Page>
