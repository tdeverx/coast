<!--
  The page of a film or a series. The top is the only place that tells you something: choose an episode or a trailer
  further down and it comes up there, with what you can do. Everything under it is something to choose.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Card, Cell, Cells, Hero, Page, Rating, Rows, Section, Segmented, Strip, Swap, Text, screen, type Corners, type Featured } from '../../coastal';
  import { long } from '../card/badges';
  import Titled from '../card/Title.svelte';
  import Poster from './Poster.svelte';
  import TitleMenu from '../card/TitleMenu.svelte';
  import { mine, type Yours } from '../card/yours.svelte';
  import { heroOf, madeOf, type Title } from '../search/brain/library';
  import { nextOf, type Episode, type TitlePageOf } from './pages';
  import { yoursOf as of, type Pick } from './play';
  let { title, page, alike = [], saved, owner = false, featured, covered = false, from, onplace, onsave, onplay, onopen, onperson, onfeature }: {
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
    /** With an episode that was picked, or where you are in it. `start` is from the beginning. */
    onplay: (title: Title, pick?: Pick, start?: boolean) => void;
    onopen: (id: string) => void;
    /** Someone in it was pressed. Without it the picture is a link to their page. */
    onperson?: (name: string) => void;
    /** Whether a title stands on top of For You, and what puts it there or takes it away. For whoever looks after the server. */
    featured?: (id: string) => boolean; onfeature?: (id: string) => void;
  } = $props();

  const facts = $derived<Yours>({ ...page.facts, ...mine.of(title.id) });
  const seasons = $derived(page.seasons ?? []), series = $derived(title.kind === 'show');
  const next = $derived(nextOf(seasons, of));
  let season = $state(untrack(() => next?.season.id ?? seasons.at(-1)?.id ?? ''));
  /** What was chosen further down: an episode or a clip. Without one the top is about the title itself. */
  let chosen: string | undefined = $state(), whole = $state<Page>();
  /** Not begun yet, so its picture says nothing before you ask for it, and pointing at it does not count as asking. */
  const sealed = (one: Episode) => !of(one).watched && !of(one).left;
  /** The episode that is wide: the one you are in the middle of, until you point at one you have seen or press one you have not. */
  let open = $derived(next?.season.id === season && of(next.episode).left ? next.episode.id : undefined);
  const only: Corners = { 'top-left': ['watched'], 'top-right': [], 'bottom-left': [], 'bottom-right': [] };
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

  const play = (start = false) => onplay(title, episode, start);
  const here = $derived(episode ? !of(episode.episode).comes : title.here && !facts.comes);
  const halfway = $derived(episode ? !!of(episode.episode).left : !!(next ? of(next.episode).left : facts.left));
  const again = $derived(!episode && !next && !facts.left && (!!facts.watched || (series && seasons.length > 0)));
</script>

{#snippet actions(it: Featured)}
  {@const it_is = episode?.episode}
  {@const now = it_is ? of(it_is) : { ...facts, saved: saved(title.id) }}
  <TitleMenu title={it_is ? { id: it_is.id, name: it_is.name, out: it_is.out } : title} kind={it_is ? 'episode' : madeOf(title)} {now} {here} {owner} featured={!it_is && featured?.(title.id)} onplay={play} onsave={() => onsave(title.id)} onfeature={!it_is && onfeature ? () => onfeature(title.id) : undefined}>
    {#snippet children(menu, behind)}
      {#if here}<Button material="clear" icon="play" label={halfway ? 'Resume' : again ? 'Watch again' : 'Play'} onclick={() => play()} />
      {:else if facts.comes}<Button material="clear" icon="bell" label="Tell me" pressed={saved(title.id)} whenOn={{ icon: 'check', label: 'You will hear' }} onclick={() => onsave(title.id)} />
      {:else}<Button material="clear" icon="download" label={facts.request === 'asked' ? 'Requested' : facts.request === 'coming' ? 'On its way' : 'Request'} menu={behind.request} />{/if}
      {#if it_is}<Button bare material="none" icon="check" label="Mark as watched" pressed={!!now.watched} whenOn={{ icon: 'checkCircle', label: 'Watched' }} disabled={!here} onclick={() => (now.watched ? mine.set(it_is.id, { watched: false }) : mine.watched(it_is.id))} />
      {:else}<Button bare material="none" icon="bookmark" label="Keep for later" pressed={saved(title.id)} whenOn={{ label: 'Kept for later' }} onclick={() => onsave(title.id)} />{/if}
      <Button bare material="none" icon="heart" label="Like" pressed={!!now.liked} whenOn={{ label: 'Liked' }} onclick={() => mine.set(it_is?.id ?? title.id, { liked: !now.liked })} />
      {#if menu}<Button bare material="none" icon="more" label="More" {menu} />{/if}
      {#if it.id !== title.id}<Button bare material="none" icon="close" label={`Back to ${title.name}`} onclick={() => (chosen = undefined)} />{/if}
    {/snippet}
  </TitleMenu>
{/snippet}
{#snippet hero()}<Hero titles={[lead]} hold={clip ? 0 : undefined} {covered} {actions} onplace={(id, seconds) => { if (id === title.id) onplace(id, seconds); }} />{/snippet}

{#snippet posters(list: Title[])}
  {#each list as one (one.id)}<Poster title={one} saved={saved(one.id)} {owner} featured={featured?.(one.id)} {onopen} onplay={(one, start) => onplay(one, undefined, start)} {onsave} onfeature={onfeature && (() => onfeature(one.id))} />{/each}
{/snippet}
{#snippet choices()}<Segmented label="Season" options={seasons.map(({ id, name }) => ({ value: id, label: name }))} bind:value={season} />{/snippet}
{#snippet reviews()}{#each page.reviews ?? [] as { by, says, value } (by)}<Cell label={by} line={says} long value={value ? String(value) : undefined} />{/each}{/snippet}

<Page {hero} bind:this={whole}>
  {#if seasons.length}
    <Section title="Episodes" shown={season} at={next?.season.id === season ? next.at : 0} end={seasons.length > 1 ? choices : undefined}>
      {#snippet children(which)}
        {#each seasons.find(({ id }) => id === which)?.episodes ?? [] as one, at (one.id)}
          {@const wide = open === one.id}
          <!-- All of a season side by side, and the one to go on with is wide. What is narrow says its number, and whether you have seen it. -->
          <Strip name={one.name} line={`Episode ${at + 1}`} short={String(at + 1)} art={one.art} open={wide} sealed={sealed(one)}>{#snippet children(picture)}<Titled guide wide here={wide && chosen === one.id} kind="episode" {owner} more={{ picture, slim: !wide, onpoint: (is) => { if (is && !sealed(one)) open = one.id; }, corners: wide ? { 'top-left': ['comes', 'watched'] } : only }} title={{ id: one.id, name: one.name, wide: one.art ?? '', tall: '', out: one.out, facts: one.facts }} onopen={() => { if (wide) choose(one.id); else open = one.id; }} onplay={(start) => onplay(title, { season: seasons.find(({ id }) => id === which)!, at }, start)} />{/snippet}</Strip>
        {/each}
      {/snippet}
    </Section>
  {/if}
  <!-- The top has no room for it on a narrow screen. It is about whatever stands up there. -->
  {#if screen.narrow && lead.story}<Section title="Story" list><Swap id={lead.id} what={lead.story}>{#snippet children(story)}<Text as="p" role="read">{story}</Text>{/snippet}</Swap></Section>{/if}
  {#if page.friends?.length}<Section title="Friends" list>{#each page.friends.slice(0, 3) as friend (friend.id)}<Rows label={friend.title} notes={[friend]} />{/each}</Section>{/if}
  {#if page.people?.length}<Section title="Cast and crew" href="#people">{#each page.people as { name, as, art } (name)}<Card shape="circle" caption {name} line={as} {art} {...(onperson ? { onclick: () => onperson(name) } : { href: '#person' })} />{/each}</Section>{/if}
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
