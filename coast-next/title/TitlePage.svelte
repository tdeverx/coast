<!--
  The page of a film or a series. The top is the only place that tells you something: choose an episode or a trailer
  further down and it comes up there, with what you can do. Everything under it is something to choose.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Card, Cell, Cells, Hero, Page, Rating, Rows, Section, Segmented, Swap, Text, screen, type Featured } from '../../coastal';
    import { long } from '../card/badges';
  import Titled from '../card/Title.svelte';
  import TitleMenu from '../card/TitleMenu.svelte';
  import { mine, type Yours } from '../card/yours.svelte';
  import { heroOf, madeOf, type Title } from '../search/brain/library';
  import { nextOf, type Episode, type TitlePageOf } from './pages';
  let { title, page, alike = [], saved, owner = false, covered = false, from, onplace, onsave, onplay, onopen }: {
    title: Title; page: TitlePageOf;
    /** Others you may like for the same reasons. */
    alike?: Title[];
    /** Whether a title is on your list. */
    saved: (id: string) => boolean;
    owner?: boolean;
    covered?: boolean;
    /** Where its trailer was seen up to elsewhere, in seconds. */
    from?: number;
    onplace: (id: string, seconds: number) => void;
    onsave: (id: string) => void;
    onplay: (what: { id: string; name: string; line?: string; art?: string; minutes?: number; left?: number }) => void;
    onopen: (id: string) => void;
  } = $props();

  const facts = $derived<Yours>({ ...page.facts, ...mine.of(title.id) });
  const of = (episode: Episode): Yours => ({ ...episode.facts, ...mine.of(episode.id) });
  const seasons = $derived(page.seasons ?? []), series = $derived(title.kind === 'show');
  const next = $derived(nextOf(seasons, of));
  let season = $state(untrack(() => next?.season.id ?? seasons.at(-1)?.id ?? ''));
  /** What was chosen further down: an episode or a clip. Without one the top is about the title itself. */
  let chosen: string | undefined = $state(), whole = $state<Page>();
  const episode = $derived(seasons.flatMap((one) => one.episodes.map((episode, at) => ({ season: one, at, episode }))).find(({ episode }) => episode.id === chosen));
  const clip = $derived(page.clips?.find(({ id }) => id === chosen));
  const choose = (id: string) => { chosen = chosen === id ? undefined : id; whole?.top(); };

  const day = (date: Date) => date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
  const place = (at: { season: { name: string }; at: number }) => [seasons.length > 1 && at.season.name, `${seasons.length > 1 ? 'episode' : 'Episode'} ${at.at + 1}`].filter(Boolean).join(', ');
  const left = ({ left }: Yours) => (left ? `${long(left)} left` : undefined);
  const said = ({ watched, again }: Yours) => (watched && !again ? 'You have seen it' : undefined);
  const plain = $derived.by(() => {
    const one = heroOf(title, { from: untrack(() => from) }), [kind, year, ...rest] = one.facts ?? [];
    return seasons.length ? { ...one, facts: [kind, year, `${seasons.length} season${seasons.length > 1 ? 's' : ''}`, ...rest].filter((fact) => fact !== undefined) } : one;
  });
  /** One line beside the buttons: where you are, or else why this is one for you. */
  const note = $derived(facts.comes ? `Comes ${day(facts.comes)}` : facts.request === 'asked' ? 'You asked for it' : facts.request === 'coming' ? 'On its way' : !title.here ? 'Not in your library'
    : next && of(next.episode).left ? `${place(next)}, ${left(of(next.episode))}` : next ? place(next) : left(facts) ?? (series && seasons.length ? 'You are all caught up' : said(facts)) ?? (facts.match ? `${facts.match}% your taste` : undefined));
  const lead = $derived<Featured>(episode ? {
    id: episode.episode.id, name: episode.episode.name, art: episode.episode.art ?? plain.art, tint: plain.tint, path: `${title.name}, ${place(episode).toLowerCase()}`, story: episode.episode.story,
    facts: [episode.episode.out && day(episode.episode.out), episode.episode.minutes && long(episode.episode.minutes)].filter((one) => !!one) as string[],
    note: of(episode.episode).comes ? 'Still to come' : left(of(episode.episode)) ?? said(of(episode.episode)) ?? 'Not seen yet',
  } : clip ? { ...plain, id: `${title.id}-${clip.id}`, art: clip.art ?? plain.art, note: clip.name, trailer: { src: clip.src, part: clip.part } }
    : { ...plain, note });

  const run = (at: { season: { name: string }; at: number; episode: Episode }) => onplay({ id: at.episode.id, name: at.episode.name, line: `${title.name}, ${place(at).toLowerCase()}`, art: at.episode.art, minutes: at.episode.minutes, left: of(at.episode).left });
  const play = (start = false) => { if (episode) run(episode); else if (next) run(next); else if (seasons[0]) run({ season: seasons[0], at: 0, episode: seasons[0].episodes[0]! }); else onplay({ id: title.id, name: title.name, art: plain.art, minutes: title.minutes ?? undefined, left: start ? undefined : facts.left }); };
  const here = $derived(episode ? !of(episode.episode).comes : title.here && !facts.comes);
  const halfway = $derived(episode ? !!of(episode.episode).left : !!(next ? of(next.episode).left : facts.left));
  const again = $derived(!episode && !next && !facts.left && (!!facts.watched || (series && seasons.length > 0)));
  const shown = (one: Title) => ({ id: one.id, name: one.name, tall: one.tall ?? '', wide: one.wide ?? '', facts: {} });
</script>

{#snippet actions(it: Featured)}
  {@const it_is = episode?.episode}
  {@const now = it_is ? of(it_is) : { ...facts, saved: saved(title.id) }}
  <TitleMenu title={it_is ? { id: it_is.id, name: it_is.name, out: it_is.out } : title} kind={it_is ? 'episode' : madeOf(title)} {now} {here} {owner} onplay={play} onsave={() => onsave(title.id)}>
    {#snippet children(menu, behind)}
      {#if here}<Button material="clear" icon="play" label={halfway ? 'Resume' : again ? 'Watch again' : 'Play'} onclick={() => play()} />
      {:else if facts.comes}<Button material="clear" icon="bell" label="Tell me" pressed={saved(title.id)} whenOn={{ icon: 'check', label: 'You will hear' }} onclick={() => onsave(title.id)} />
      {:else}<Button material="clear" icon="download" label={facts.request === 'asked' ? 'Requested' : facts.request === 'coming' ? 'On its way' : 'Request'} menu={behind.request} />{/if}
      {#if it_is}<Button bare material="none" icon="check" label="Mark as watched" pressed={!!now.watched} whenOn={{ label: 'Watched' }} disabled={!here} onclick={() => (now.watched ? mine.set(it_is.id, { watched: false }) : mine.watched(it_is.id))} />
      {:else}<Button bare material="none" icon="bookmark" label="Keep for later" pressed={saved(title.id)} whenOn={{ label: 'Kept for later' }} onclick={() => onsave(title.id)} />{/if}
      <Button bare material="none" icon="heart" label="Like" pressed={!!now.liked} whenOn={{ label: 'Liked' }} onclick={() => mine.set(it_is?.id ?? title.id, { liked: !now.liked })} />
      <Button bare material="none" icon="more" label="More" {menu} />
      {#if it.id !== title.id}<Button bare material="none" icon="close" label={`Back to ${title.name}`} onclick={() => (chosen = undefined)} />{/if}
    {/snippet}
  </TitleMenu>
{/snippet}
{#snippet hero()}<Hero titles={[lead]} hold={clip ? 0 : undefined} {covered} {actions} onplace={(id, seconds) => { if (id === title.id) onplace(id, seconds); }} />{/snippet}

{#snippet posters(list: Title[])}
  {#each list as one (one.id)}<Titled title={shown(one)} kind={one.kind === 'show' ? 'series' : 'film'} saved={saved(one.id)} {owner} onopen={() => onopen(one.id)} onplay={() => onplay({ id: one.id, name: one.name, art: one.wide ?? undefined, minutes: one.minutes ?? undefined })} onsave={() => onsave(one.id)} />{/each}
{/snippet}
{#snippet choices()}<Segmented label="Season" options={seasons.map(({ id, name }) => ({ value: id, label: name }))} bind:value={season} />{/snippet}
{#snippet reviews()}{#each page.reviews ?? [] as { by, says, value } (by)}<Cell label={by} line={says} long value={value ? String(value) : undefined} />{/each}{/snippet}

<Page {hero} bind:this={whole}>
  {#if seasons.length}
    <Section title="Episodes" shown={season} at={next?.season.id === season ? next.at : 0} end={seasons.length > 1 ? choices : undefined}>
      {#snippet children(which)}
        {#each seasons.find(({ id }) => id === which)?.episodes ?? [] as one, at (one.id)}
          <Titled guide here={chosen === one.id} kind="episode" caption {owner} title={{ id: one.id, name: one.name, wide: one.art ?? '', tall: '', line: `Episode ${at + 1}`, out: one.out, facts: one.facts }} onopen={() => choose(one.id)} onplay={() => run({ season: seasons.find(({ id }) => id === which)!, at, episode: one })} />
        {/each}
      {/snippet}
    </Section>
  {/if}
  <!-- The top has no room for it on a narrow screen. It is about whatever stands up there. -->
  {#if screen.narrow && lead.story}<Section title="Story" list><Swap id={lead.id} what={lead.story}>{#snippet children(story)}<Text as="p" role="read">{story}</Text>{/snippet}</Swap></Section>{/if}
  {#if page.friends?.length}<Section title="Friends" list>{#each page.friends.slice(0, 3) as friend (friend.id)}<Rows label={friend.title} notes={[friend]} />{/each}</Section>{/if}
  {#if page.people?.length}<Section title="Cast and crew" href="#people">{#each page.people as { name, as, art } (name)}<Card shape="circle" caption {name} line={as} {art} href="#person" />{/each}</Section>{/if}
  {#if page.set}<Section title={page.set.name}>{@render posters(page.set.titles)}</Section>{/if}
  {#if page.clips?.length}<Section title="Trailers">{#each page.clips as one (one.id)}<Card shape="wide" caption name={one.name} art={one.art} badges={chosen === one.id ? [{ id: 'here', icon: 'eye', bare: true, label: 'Shown at the top' }] : []} corners={{ 'top-right': ['here'] }} action={{ icon: 'play', label: `Play ${one.name}`, onclick: () => choose(one.id) }} onclick={() => choose(one.id)} />{/each}</Section>{/if}
  {#if alike.length}<Section title="More like this" href="#alike">{@render posters(alike)}</Section>{/if}
  {#if title.here || page.scores || page.about}
    <Section title={page.about ? 'About' : 'Ratings'} list>
      {#if !facts.comes || page.scores}<Cells label="Ratings">
        {#if !facts.comes}<Cell icon="star" label="You"><Rating value={facts.rating ?? 0} onchange={(rating) => mine.set(title.id, { rating })} /></Cell>{/if}
        {#each page.scores ?? [] as { from, value } (from)}<Cell icon="globe" label={from} {value} />{/each}
        {#if page.reviews?.length}<Cell icon="list" label="Reviews" value={String(page.reviews.length)} details={reviews} />{/if}
      </Cells>{/if}
      {#if page.about?.length}<Cells label="Details">{#each page.about as { icon, label, value } (label)}<Cell {icon} {label} {value} />{/each}</Cells>{/if}
    </Section>
  {/if}
</Page>
