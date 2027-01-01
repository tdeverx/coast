<!-- The hub's own rows, in the order of what matters most: what you are in or said yes to, the way Backstage, what came in lately with what cannot wait first, your week, your friends and what they passed on, two quick links, and at the foot everything there is to set. -->
<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { page } from '$app/state';
  import { Arrives, Bars, Named, Page, Rows, Section, Stack, Surface, Titled, Widget, type NoteContent } from 'coastal';
  import { levelOf, openAreas } from '#lib/auth/admin-areas.js';
  import { profilePath } from '#lib/profile/url.js';
  import { canOf } from '../card/menu/can';
  import Title from '../card/Title.svelte';
  import Mini from '../settings/Mini.svelte';
  import { artOf } from '../settings/backstage/art';
  import { runningOf } from '../settings/backstage/running.svelte';
  import { sharesOf } from '../settings/backstage/shares';
  import { faceOf } from '../settings/backstage/watching.svelte';
  import { own } from '../mix/own.svelte';
  import { taste } from '../taste/taste.svelte';
  import { shownOf } from '../titles';
  import type { Welcome } from '../welcome/welcome.svelte';
  import { lasting, many, weekday } from '../when';
  import type { Hub } from './hub.svelte';
  let { hub, welcome, here, glide }: {
    hub: Hub;
    welcome: Welcome;
    /** It is what the hub shows, and not on its way out. */
    here: boolean;
    /** Brings the part of that name to the top, or the start of it all. */
    glide: (to?: string) => void;
  } = $props();
  const may = $derived(hub.may()), told = $derived(hub.told()), running = untrack(() => runningOf(hub)), { watching } = running;
  /** Its own rows are what someone looks at. */
  const seen = $derived(here && hub.open && !hub.place);
  /** Everything in it is made, not only what is near. */
  let whole = $state(false);
  // The settings stand at its foot, so whatever leads to them goes there.
  $effect(() => { if (!here) return; hub.inline = () => { whole = true; void tick().then(() => glide('settings')); }; return () => { hub.inline = undefined; }; });

  // Whatever you join or say yes to goes to the top, and so do you.
  const parties = $derived(hub.pinned.filter(({ id }) => id !== 'server')), going = $derived([...parties, ...hub.planning.rows].filter(({ big }) => big)), asked = $derived([...parties, ...hub.planning.rows].filter(({ big }) => !big));
  let was = untrack(() => going.length);
  $effect(() => { const more = going.length > was; was = going.length; if (more && untrack(() => seen)) glide(); });

  /** Who uses the line, for whoever may see that. */
  const line = $derived(may.admin && !may.locked && levelOf(hub.user(), hub.user()?.areas ?? openAreas, 'server') !== 'hidden');
  $effect(() => { if (seen && line) return untrack(() => watching.watch(running.look)); });
  const streams = $derived(line ? watching.now.all : []), { shares, rate } = $derived(sharesOf(streams));
  let over = $state<string>();
  const one = $derived(streams.find(({ id }) => id === over));
  const server = $derived(hub.pinned.filter(({ id }) => id === 'server').map((note): NoteContent => {
    const says = one ? [faceOf(one).name, one.bitrate && `${one.bitrate} Mb/s`] : streams.length && !told?.needs ? [`${streams.length} watching`, rate && `${rate} Mb/s`] : undefined;
    return says ? { ...note, line: says.filter(Boolean).join(', ') } : note;
  }));

  /** by hand: enough to see what is new, the rest is in Activity */
  const FEW = 3;
  const activity = () => hub.hear('activity');
  /** What stands above by itself already: who saved you a seat, and who asks you along. */
  const lately = $derived((told?.lately(({ told, moment }) => !!moment.waits && ((!!told.party && may.parties) || (told.from?.kind === 'plans' && hub.planning.can))) ?? []).map(({ note, waits }) => ({ waits, note: { ...note, open: note.open ?? activity } })));
  const waits = $derived(lately.filter(({ waits }) => waits).map(({ note }) => note)), rest = $derived(lately.filter(({ waits }) => !waits).map(({ note }) => note));
  const recent = $derived([...asked, ...waits, ...hub.rows, ...rest.slice(0, FEW), { id: 'activity', icon: 'bell', title: 'All activity', line: lately.length ? undefined : 'Nothing yet', news: hub.news || undefined, open: activity } satisfies NoteContent]);

  const days = $derived(welcome.week?.days ?? []), most = $derived(Math.max(...days.map(({ minutes }) => minutes), 0));
  let day = $state<string>();
  const picked = $derived(days.find((one) => one.day === day));
  /** The day itself, whatever the clock says where it is read. */
  const dayOf = (day: string) => weekday(new Date(`${day}T12:00`));
  const bars = $derived(days.map(({ day, minutes, title }) => { const it = title ? welcome.week!.titles[title] : undefined, shown = it && shownOf(it); return { id: day, short: dayOf(day)[0], label: [dayOf(day), minutes ? lasting(minutes) : 'nothing', shown && `mostly ${shown.name}`].filter(Boolean).join(', '), art: shown?.tall || shown?.wide || undefined, much: minutes / most }; }));

  const faces = $derived(new Map(hub.friends.all.map(({ name, note }) => [name, note.faces?.[0]?.art])));
  const passed = $derived((welcome.sent?.sent ?? []).flatMap(({ id, workId, username }) => { const item = welcome.sent!.titles[workId]; return item ? [{ id, title: shownOf(item, true), by: { name: username, art: faces.get(username), href: profilePath(username) } }] : []; }));

  const tastes = $derived(canOf(page.data).suggest);
  $effect(() => { if (tastes && !untrack(() => taste.all)) void taste.again(); });
  const liked = $derived((taste.all?.said ?? []).filter(({ how }) => how > 0)), loved = $derived(liked.find(({ face }) => face)?.face);
  $effect(() => { if (may.requests && seen) untrack(() => void hub.requests.read()); });
  const wished = $derived(hub.requests.own ?? []);
  const mixed = $derived(own.list[0]?.item);
  $effect(() => { if (may.mix && seen) untrack(() => void own.read()); });
  /** A few pages people come back to. */
  const ways = $derived([
    ...(tastes ? [{ name: 'Taste', line: liked.length ? `${liked.length} you like` : 'What you like', art: loved && shownOf(loved).wide || undefined, onclick: () => hub.way('library', 'taste') }] : []),
    ...(may.requests && (page.data.asks !== false || wished.length) ? [{ name: 'Requests', line: wished.length ? many(wished.length, 'title') : 'Nothing asked for', art: wished[0] && shownOf(wished[0].item).wide || undefined, onclick: () => hub.ask('list') }] : []),
    ...(may.mix ? [{ name: 'Your mix', line: own.titles.length ? many(own.titles.length, 'title') : 'A channel of your own', art: mixed && shownOf(mixed, true).wide || undefined, onclick: () => hub.mix() }] : []),
  ]);
</script>

{#snippet uses()}<Bars lying label="Who uses the line" bars={streams.map((one) => ({ id: one.id, label: [faceOf(one).name, one.title, one.bitrate && `${one.bitrate} megabits a second`].filter(Boolean).join(', '), art: artOf(one), much: shares.get(one.id) ?? 0 }))} onpoint={(id) => { over = id; }} onpick={(id) => { watching.open = id; hub.go('backstage'); }} />{/snippet}
{#snippet place({ name, line, art, onclick }: (typeof ways)[number])}<Surface material="glass" size="row" {art} {onclick}><Named {name} {line} /></Surface>{/snippet}

<Arrives><Stack>
  <Rows label="What’s going on" notes={[...going, ...server, ...recent]} under={uses} lower={({ id }) => id === 'server' && !!streams.length} />
  {#if most}<Widget title="Your week" number={lasting(picked?.minutes ?? days.reduce((all, { minutes }) => all + minutes, 0))} word={picked ? dayOf(picked.day) : 'This week'}><Bars label="Your week" {bars} onpoint={(id) => { day = id; }} /></Widget>{/if}
  {#if may.friends}<Arrives waits={!whole}><Rows named label="Friends" notes={[...hub.friends.rows, ...hub.planning.another]} /></Arrives>{:else if hub.planning.can}<Rows label="Parties" notes={hub.planning.another} />{/if}
  {#if passed.length}<Arrives waits={!whole}><Titled title="From friends" runs><Page><Section title="From friends" alone>{#each passed.slice(0, 12) as { id, title, by } (id)}<Title {title} caption still more={{ by }} />{/each}</Section></Page></Titled></Arrives>{/if}
  {#if ways.length}<Arrives waits={!whole}><Stack><Stack across>{#each ways.slice(0, 2) as way (way.name)}{@render place(way)}{/each}</Stack>{#each ways.slice(2) as way (way.name)}{@render place(way)}{/each}</Stack></Arrives>{/if}
  <Arrives name="settings" waits={!whole}><Mini settings={hub.settings} themes={hub.themes} who={hub.user()?.id ?? ''} onopen={(tab) => hub.set([tab])} /></Arrives>
</Stack></Arrives>
