<!-- The new interface round every page: what is always there, and the work nobody sees. Pages only fill the content. -->
<script lang="ts">
  import { innerHeight, scrollY } from 'svelte/reactivity/window';
  import { onMount, tick, untrack, type Snippet } from 'svelte';
  import { afterNavigate, goto } from '$app/navigation';
  import { page } from '$app/state';
  import { Caption, Dock, Edge, Frame, Player, Reel, Stack, Stage, Swap, Greys, Pages, Weather, blurs, device, grey, onGlassStop, screen, softer, watchDevice, type NoteContent } from 'coastal';
  import { greyAreaAt, isGreyIn, type GreyArea } from '#lib/media/grey-areas.js';
  import Picking from './card/Picking.svelte';
  import Viewport from './Viewport.svelte';
  import Grown from './card/Grown.svelte';
  import type { Beside } from 'coastal/studio';
  import { growing } from './card/growing.svelte';
  import type { Kind } from './card/badges';
  import { forgetAll } from './card/trailers';
  import { picks } from './card/picks.svelte';
  import { analyticsVisit, configureCollection, flushObservations } from '#lib/analytics/client.js';
  import { startPresence, userStatus, chooseStatus } from '#lib/social/status.svelte.js';
  import { api, refreshRouteDependencies } from '#lib/ui/client.js';
  import { holdContentRevision } from '#lib/ui/content-revision.svelte.js';
  import { falls } from './falls';
  import { clearEmpty, isEmpty, passing } from './empty.svelte';
  import { along, clearFoot, foot } from './foot.svelte';
  import { keepPictures } from './kept';
  import { onScreenPress, push, settleScreen } from './push.svelte';
  import { letGoOfLink } from './links';
  import { softerOf } from './pictures';
  import { levelOf, openAreas } from '#lib/auth/admin-areas.js';
  import { glassStopped, installBrowserDiagnostics } from '#lib/ui/diagnostics.js';
  import type { LayoutData } from '../routes/$types';
  import { places as cards } from './card/places.svelte';
  import { planning } from './planning/opening';
  import { taste } from './taste/taste.svelte';
  import { telling } from './reports/telling';
  import { askFor, asking } from './requests/asking';
  import { leftToAsk } from './requests/words';
  import { asker } from './ask.svelte';
  import { Hub, provideHub } from './hub/hub.svelte';
  import { Yours } from './settings/yours.svelte';
  import { onDevice, wearThemes } from './settings/themes.svelte';
  import { safe } from './settings/yours/safety.svelte';
  import { built } from './settings/yours/tabs';
  import { addressOf, isCanvas, sees } from './settings/backstage/parts';
  import { runningOf } from './settings/backstage/running.svelte';
  import { whole } from './whole.svelte';
  import { statuses } from './hub/statuses';
  import type { StatusPreference } from '#lib/social/status.js';
  import HubPill from './hub/HubPill.svelte';
  import HubRail from './hub/HubRail.svelte';
  import HubSide from './hub/HubSide.svelte';
  import { History } from './notes/history.svelte';
  import { told } from './notes/told';
  import { player, stopPlayback } from '#lib/playback/client.svelte.js';
  import { actionFeedback } from '#lib/ui/action-feedback.svelte.js';
  import { leaveSynced, pollSynced, restoreSynced, syncedPlayer } from '#lib/playback/synced/client.svelte.js';
  import Listen from './listening/Listen.svelte';
  import { Listening } from './listening/listening.svelte';
  import { Playback } from './player/playback.svelte';
  import { Sleep } from './player/sleep.svelte';
  import { partyHere, Talk } from './player/talk.svelte';
  import { closeReading, reader } from '#lib/reading/client.svelte.js';
  import { MediaQuery } from 'svelte/reactivity';
  import { making } from './lists/making.svelte';
  import Putting from './lists/Putting.svelte';
  import { leads } from './makers/leads.svelte';
  import Tells from './player/Beside.svelte';
  import Whole from './player/Whole.svelte';
  import Book from './reading/Book.svelte';
  import { Reading } from './reading/reading.svelte';
  import { plays } from './plays.svelte';
  import { Welcome } from './welcome/welcome.svelte';
  import { Bar, provideBar } from './search/bar.svelte';
  import { House } from './search/house.svelte';
  import SearchBar from './search/SearchBar.svelte';
  import Face from './switching/Face.svelte';
  import { Switching } from './switching/switching.svelte';

  afterNavigate(letGoOfLink);
  // The kit shows a smaller copy of a picture until the picture itself is in, and only Coast knows where those are.
  softer.of = softerOf;

  let { data, children }: { data: LayoutData; children: Snippet } = $props();
  const user = $derived(data.user);
  const name = $derived(user?.settings.profile?.displayName || user?.username || 'You');

  // The way to the pages and the search. Opening it closes the hub.
  const search = new Bar();
  provideBar(search);
  $effect(() => { if (search.open) untrack(() => hub.close()); });
  // The page before is still in sight while it makes way, but what it said to the rest of the screen is over as soon as another one is there.
  $effect.pre(() => { void search.page; untrack(() => { search.turned(); clearFoot(); clearEmpty(); growing.leave(); }); });
  // On a phone the open search takes the whole width.
  const alone = $derived(screen.phone && search.open);

  // How the cards look is kept with the account, and read from it whenever that is.
  $effect(() => cards.take(user?.settings.cards));

  // What is not there is in black and white, where someone wants that. Guests have no library, so nothing is missing for them. The page says it for everything but the search and the side.
  const isGrey = (area: GreyArea) => !!user && isGreyIn(area, yours.account.settings);
  $effect(() => { grey.on = isGrey(greyAreaAt(page.url.pathname)); });
  $effect(() => () => { grey.on = false; });

  // Nights and weeks are counted where someone is, and only their browser knows where that is.
  $effect(() => {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (user && zone && user.settings.timeZone !== zone) untrack(() => void api('settings', { timeZone: zone }).catch(() => {}));
  });

  // Everything Coast tells whoever looks: the pill says it, and Activity keeps it. Read anew when the count of what is unread changes.
  // One for each account: `user` is another object after every look at the session, and a new one takes what just came as already there.
  let history: History | undefined = $state.raw();
  const teller = $derived(user?.id);
  $effect(() => {
    if (!teller) return;
    const now = untrack(() => new History({ runs: () => user?.role === 'admin', news: () => ({ unread: data.unreadNotifications, asks: data.friendRequestCount }), go,
      ontalk: (topic) => hub.talk(topic),
      me: () => user?.id ?? '', onplay: (id) => plays.media(id), onstart: async (plan) => { const on = await hub.planning.begun(plan, hub.going.invite, hub.going.with); if (on === false) go('/planning'); return on; }, onalong: (friend) => hub.going.along(friend), onjoin: (id) => hub.going.join(id), show: (side) => hub.hear(side), away: () => hub.open, quiet: () => userStatus.quiet, fewer: (from, less) => yours.fewer(from, less),
      holds: () => (playback.whole && player.session?.mediaType !== 'audio' ? 'film' : busy() ? 'busy' : undefined) }));
    history = now; untrack(() => told.by(now));
    return () => { now.stop(); told.by(); history = undefined; };
  });

  /** Busy, and not past the end they gave it. The clock is the one of the history, so it ends by itself. */
  const busy = () => { const { preference, quiet } = userStatus; return preference === 'busy' && !(quiet?.until && (history?.now ?? 0) >= new Date(quiet.until).getTime()); };

  // The hub knows what is going on, for the side, the strip and the pill alike.
  const admin = $derived(user?.role === 'admin'), locked = $derived(user?.adminLocked === true), restricted = $derived(user?.access?.libraryOnly === true);
  // What everything is made of is known before the first piece is drawn, so nothing is glass for a moment that someone made plain.
  const themes = wearThemes(onDevice());
  const yours = new Yours(() => data.settingsPolicy, () => restricted, (patch) => hub.saved(patch), () => admin);
  $effect(() => yours.take(user?.settings));
  const hub: Hub = new Hub(() => user?.id, () => ({ social: data.capabilities.social && !restricted, friends: data.capabilities.social && !restricted || !!data.homeParts?.friends, parties: data.capabilities.parties && !restricted, planning: !!data.experiments?.planning, requests: data.capabilities.requests && data.capabilities.screen, reports: !!user && !restricted, looks: admin && !restricted && levelOf(user, user?.areas ?? openAreas, 'requests') !== 'hidden', admin, locked }), () => history, { backstage: () => hub.go('backstage') }, yours, () => user ?? undefined, themes);
  provideHub(hub);
  const welcome = new Welcome(hub, () => hub.go('backstage'));
  $effect(() => { if (teller) return untrack(() => welcome.watch()); });
  // Whoever came in with a PIN says who they are before Backstage opens, also when they did for something else a moment ago.
  hub.proves = (run) => { if (user) void safe.read(user.id).then(() => { safe.asks = run; }); };
  /** Only whoever sets up their cards needs it. */
  const exampleOf = () => import('./card/Example.svelte'), spokenOf = () => import('./player/Spoken.svelte');
  $effect(() => hub.take(user?.settings));
  // On a phone it stands over the whole film, so it steps away once you are in.
  hub.going.oncame = () => { if (screen.phone) hub.close(); };
  planning.open = (begins) => hub.planning.begin(begins); planning.going = () => hub.planning.going; planning.see = (id) => hub.plan(`party:${id}`);
  asking.open = (id, more) => { hub.requests.meant = { id, ...more }; hub.ask(...(more?.seasons ? [`ask:${id}`, `pick:${id}`] : [`ask:${id}`])); };
  asking.more = (id) => hub.requests.choices(id).then(({ about, servers }) => leftToAsk(about, servers));
  asking.see = (item) => void hub.requests.nearest(item).then((one) => { if (one) hub.ask('list', `one:${one.id}`); else askFor(item); });
  telling.open = (id, caught) => { hub.reports.begin(id, caught); hub.report(`tell:${id}`); };
  // A pin or playback update replaces page.data. Only a change of viewer
  // or of permission ends the lifetime of the private answers.
  const tasteViewer = $derived(page.data.capabilities?.personalisation ? page.data.user?.id : undefined);
  $effect(() => { const viewer = tasteViewer; return untrack(() => taste.watch(viewer)); });
  $effect(() => { taste.publication = page.data.tastePublication?.revision ?? ''; });
  taste.open = (what, about) => { taste.about = about; hub.weigh(`${what}:${about.id}`); };
  // Something new came in, and it may be an invite to a party: the hub looks at once, and not at its next half minute.
  $effect(() => { if (hub.open) untrack(() => hub.fresh()); });
  /** Opens settings and requests in the sidebar, for an address of the classic ones. Says whether it is one. What stands after the # is a key or what is wrong. */
  function opens({ pathname, searchParams, hash }: { pathname: string; hash: string; searchParams: Pick<URLSearchParams, 'get' | 'has'> }) {
    const [, first, section] = pathname.split('/'), service = searchParams.get('service'), home = searchParams.get('home');
    if (first === 'requests' && hub.may().requests) {
      const ask = searchParams.get('ask'), one = searchParams.get('one'), answer = searchParams.get('answer'), mine = searchParams.has('mine');
      if (ask) asking.open(ask); else if (one) hub.ask('list', `one:${one}`); else if (answer) hub.ask('people', `answer:${answer}`); else hub.ask(admin && !mine ? 'people' : 'list');
      return true;
    }
    if (first === 'reports' && hub.may().reports) {
      const tell = searchParams.get('tell'), one = searchParams.get('one'), answer = searchParams.get('answer'), looks = hub.may().looks;
      if (tell) telling.open(tell); else if (one) hub.report('list', `one:${one}`); else if (answer && looks) hub.report('waits', `answer:${answer}`); else hub.report('list');
      return true;
    }
    // The search has no page: it opens over the one someone is on.
    if (first === 'search') { if (page.url.pathname !== '/search') void search.seek(searchParams); return true; }
    if (first === 'planning' && hub.planning.can && searchParams.has('party')) { void hub.planning.read(); hub.plan(`party:${searchParams.get('party')}`); return true; }
    // What an email or another app leads to.
    // Join the party on someone's Discord profile. A browser only plays after a press, so it asks here.
    if (first === 'for-you' && searchParams.has('join')) {
      const who = searchParams.get('join')!;
      if (hub.may().parties && who !== user?.id) asker.now = { title: 'Join the party?', message: 'You watch along from where they are.', yes: 'Join', run: () => void hub.going.along(who) };
      return true;
    }
    if (first === 'for-you' && searchParams.has('friends') && hub.may().friends) { hub.meet(); return true; }
    if (first === 'for-you' && searchParams.has('notifications')) { hub.hear('activity'); return true; }
    // An address in Backstage someone came to with a PIN.
    if (first === 'for-you' && searchParams.has('backstage')) return opens({ pathname: `/backstage/${searchParams.get('backstage')}`, hash, searchParams });
    // Backstage has no page but the canvas of an automation. Everything else in it opens here, for whoever runs the server.
    if (first === 'backstage') { const path = pathname.split('/').slice(2).filter(Boolean).map(decodeURIComponent); if (locked && isCanvas(path)) { hub.proves?.(() => void goto(`/${['backstage', ...path].map(encodeURIComponent).join('/')}`)); return true; } if (!(admin || locked) || restricted || isCanvas(path)) return false; hub.see(addressOf(path)); return true; }
    if (first !== 'settings') return false;
    hub.set(section === 'notifications' || section === 'playback' ? [section] : section === 'connections' ? ['services', ...(service ? [service] : [])] : section !== 'account' ? [] : restricted || searchParams.get('view') === 'profile' ? ['profile', ...(home && !restricted ? [home] : [])] : ['security']);
    const behind = new URLSearchParams(hash.slice(1)), link = behind.get('confirm'), lets = behind.get('let');
    if (link && user) void safe.read(user.id).then(() => safe.confirm(link));
    if (lets && user) void safe.read(user.id).then(() => { safe.lets = { code: lets }; });
    if (hash === '#stolen') safe.stolen = true;
    return true;
  }
  /** To an address of Coast's. Settings and requests come up beside the page someone is on. */
  const go = (href: string) => { if (!opens(new URL(href, location.origin))) void goto(href); };
  // An address of the classic settings, which signing in to Trakt or Steam comes back to, opens the same place in the sidebar.
  $effect(() => {
    const { url } = page;
    untrack(() => { if (!opens(url)) return; passing.is = true; void goto('/for-you', { replaceState: true }).then(() => { if (url.pathname === '/search') void search.seek(url.searchParams); }).finally(() => { passing.is = false; }); });
  });
  // The search finds the settings too, and sets the simple ones where it stands.
  search.sets = {
    yours, statuses: [...statuses], status: () => userStatus.preference, choose: (to) => void chooseStatus(to as StatusPreference),
    // Backstage is found by an admin, area by area as the owner left them open.
    reaches: (path) => (path[0] === 'you' ? built(path[1]!, yours.account.managed) !== false
      : admin && !restricted && sees(path.slice(1).join('/'), (area) => levelOf(user, user?.areas ?? openAreas, area))),
    leads: (path) => { search.hide(); if (path[0] === 'you') hub.set(path.slice(1)); else if (isCanvas(path.slice(1))) { runningOf(hub).leaves(page.url); void goto(`/${['backstage', ...path.slice(1)].join('/')}`); } else hub.see((path[1] === 'services' && path[2] ? ['services', search.house!.serviceOf(path[2]), ...path.slice(3)] : path.slice(1)).join('/')); },
  };
  let counted: number | undefined;
  $effect(() => { const unread = data.unreadNotifications; if (counted !== undefined && unread > counted && hub.may().parties) untrack(() => { void hub.going.read(); void hub.planning.read(); }); counted = unread; });
  // Whoever is pressed in a cast comes up in the sidebar first.
  $effect(() => { leads.person = hub.person; return () => { leads.person = undefined; }; });
  // A list that is being made stands in the sidebar, and what goes into it is pressed on the page beside that. Put away, one that is there already is done.
  $effect(() => { making.show = hub.list; making.hide = () => { if (hub.place === 'list') hub.close(); }; return () => { making.show = making.hide = undefined; }; });
  const listing = $derived(hub.open && hub.place === 'list');
  $effect(() => { if (listing) untrack(() => { picks.stop(); making.beside(true); }); else untrack(() => making.beside(false)); });
  const rail = $derived(hub.rail && !screen.phone && hub.may().friends);
  // By what they may see and not by the answer that says so, which is another one on every page: all of it was read again each time.
  const may = $derived(teller && JSON.stringify(hub.may()));
  $effect(() => { if (may) return untrack(() => hub.watch(() => rail || page.url.pathname.startsWith('/profile/') || page.url.searchParams.get('view') === 'friends')); });
  // On another page it is read again when that was a while ago, once the page itself has asked for what it shows.
  // by hand: long enough for a page's own first questions on a small server, and nothing on the screen waits for it.
  $effect(() => { void page.url.pathname; if (!may) return; const soon = setTimeout(() => hub.fresh(30_000), 2000); return () => clearTimeout(soon); });
  const you = $derived({ id: user?.id ?? 'you', name, face: user?.settings.profile?.avatar ?? '' });

  // Everyone in the home, and the whole screen that asks who is watching. Whoever just came in starts on it, and it lets them go once the page is there.
  const switching = new Switching(() => hub.close(), () => admin || !data.activeHomeProfile), { picking } = switching;
  onMount(() => { void switching.arrive(); });
  // Whatever else there is to open is found by the search as well.
  search.house = new House(hub, () => ({ ...hub.may(), planning: hub.planning.can, screen: data.capabilities.screen === true, admin: admin && !restricted, managed: yours.account.managed, pins: !restricted || !!data.homeParts?.later, lists: !restricted || !!data.homeParts?.lists, media: data }), {
    activity: () => hub.hear('activity'), settings: () => hub.set([]), friends: () => hub.meet(), asked: () => hub.ask('list'), asking: () => hub.ask('people'), told: () => hub.report('list'), reports: () => hub.report('waits'), plan: () => hub.planning.begin(), list: () => making.begin(),
    who: () => void switching.widen(), leave: () => { hub.open = hub.who = true; }, classic: () => location.assign('/classic'), backstage: () => hub.see(''), served: () => hub.hear('backstage'), card: (kind) => hub.makes?.(kind),
  }, (address) => search.sets!.reaches(['server', ...address.split('/')]));

  /** The kind of card, or how subtitles look, that is being set up, over the page. Its options stand in the hub, and closing that is the way back. */
  let dressed = $state<Kind | 'subtitles'>(), dressing = $state(false);
  /** Its options are still in the hub while that closes, when the card itself has gone. */
  let worn: Kind = 'film';
  const wears = () => (worn = dressed && dressed !== 'subtitles' ? dressed : worn);
  const dress = (what: Kind | 'subtitles') => { dressed = what; void tick().then(() => (dressing = true)); };
  hub.makes = dress;
  const dresses = (beside: Beside | undefined) => { if (beside || dressing) hub.beside = beside; };
  // What plays is a better example than one that is made up.
  hub.says = () => { if (playback.whole && !playback.engine.audioMode) playback.tells = 'which'; else dress('subtitles'); };
  $effect(() => { void page.url.pathname; untrack(() => { if (dressing) hub.close(); }); });

  // What plays, for every page. Cards, menus and pages start it through `plays`.
  const playback = new Playback();
  /** The audiobook someone listens to. It stops for whatever else plays. */
  const listening = new Listening(playback);
  /** One sleep timer for whatever plays. */
  const sleep = new Sleep(playback, listening);
  /** What someone reads: a book, a comic or a document. */
  const side = () => yours.now('pill-side') as 'middle', reading = new Reading(side);
  /** Its subtitles are set beside it, so what plays is not covered by the hub. */
  const aired = $derived(!!playback.tells && hub.open && !hub.place && !screen.narrow);
  /** Something has the whole screen. */
  const full = $derived(playback.whole || listening.whole || reading.open || picking.open || !!whole.is);
  // A card only grows on a page that is in view, and its trailer waits for whatever comes over it.
  $effect(() => { growing.covered = full || hub.open || search.open; });
  $effect(() => { growing.read = !!listening.book && !listening.paused; });
  $effect(() => { void user?.id; return forgetAll; });
  // Over a film the pill is away, so what there is to say stands over the film: the next episode first, then the rest. On a page only what is for right now does, like a seat someone saved you or a plan that starts, and what you just did in the open sidebar.
  const loud = $derived([...hub.going.ready, ...(playback.whole ? [...hub.going.late, ...playback.offer, ...(history?.notes ?? [])] : (history?.notes.filter(history.loud) ?? []))]);
  const leave = (note: NoteContent, sent?: boolean) => { if (hub.going.ready.some(({ id }) => id === note.id)) hub.going.later(); else if (hub.going.late.some(({ id }) => id === note.id)) hub.going.hushed(); else if (playback.offer.some(({ id }) => id === note.id)) playback.stay(); history?.leave(note, sent); };
  let said: NoteContent | undefined = $state.raw(), stands = $state(0);
  // On a page the pill with the chat makes way for that, where the two would meet.
  /** On a phone on its side the top of a page fills the screen, down to its Play. The bar would lie over that, so it comes once someone goes on down. */
  const opening = $derived(screen.low && (scrollY.current ?? 0) < (innerHeight.current ?? 0) / 2);
  /** The foot of the page is there for what the page has there. */
  const free = $derived(!full && !alone && !picks.on && !(making.on && !listing) && !(screen.narrow && hub.open)), goes = $derived(free && !opening ? along.is : undefined);
  // What is said stands over the bar of a page, as over the controls of a film.
  const lifted = $derived(!playback.whole && !listening.whole && !goes && said && (screen.phone || side() === 'middle') ? stands : 0);
  // By whether there is one alone: who it is changes while it lasts.
  const waiting = $derived(hub.going.holds);
  $effect(() => { if (waiting) return untrack(hub.going.watchWaits); });
  /** The small player stands still for someone, and says so where its own line is. */
  const resting = $derived(hub.going.waits && playback.small && { ...playback.small, line: hub.going.waits.title });
  /** The chat of the party you are in. */
  const talk = new Talk(partyHere(() => user?.id, () => levelOf(user, user?.areas ?? openAreas, 'people') === 'change'));
  $effect(() => { plays.with = playback; plays.ears = listening; return () => { plays.with = plays.ears = undefined; }; });
  let wide = $state(0), over = $state(false);
  // What the shared workings have to say, like progress that could not be saved, is said here as a note, once each.
  let heard = '';
  $effect(() => {
    const notice = actionFeedback.current, party = syncedPlayer.notice;
    const text = notice && notice.id !== heard ? notice.text : party;
    if (!text) return;
    if (notice && notice.id !== heard) heard = notice.id; else syncedPlayer.notice = '';
    const [title, ...rest] = text.split(/(?<=[.!?…])\s+/);
    untrack(() => told.say({ icon: notice?.kind === 'info' ? 'info' : 'warning', tone: notice?.kind === 'info' ? undefined : 'danger', title: title!.replace(/\.$/, ''), line: rest.join(' ').replace(/\.$/, '') || undefined }));
  });
  // Someone who may no longer play, or no longer this kind of thing, stops. The same goes for a party.
  $effect(() => {
    const can = data.capabilities, kind = (audio: boolean) => (audio ? can.music : can.screen);
    if ((player.session || player.loading) && (!can.playback || (player.session && !kind(player.session.mediaType === 'audio')) || (player.loading && !kind(player.preparationMediaType === 'audio')))) void stopPlayback();
    if (listening.book && (!can.playback || !can.book)) listening.stop();
    if ((reader.session || reader.loading) && (!can.reader || (reader.session && !can[reader.session.kind]))) void closeReading(true, false);
    if (syncedPlayer.room && !can.parties) void leaveSynced(true);
  });
  // A party someone is in goes on after a reload, and is looked at every two seconds, as in the classic interface.
  const parties = $derived(!!user && data.capabilities.parties);
  $effect(() => { syncedPlayer.userId = user?.id || ''; });
  $effect(() => { if (parties) untrack(() => void restoreSynced()); });
  // By the party's id alone: every pause, play and jump replaces what is known of the party, and must not start the two seconds over.
  const partyId = $derived(syncedPlayer.room?.id);
  $effect(() => { if (!parties || !partyId) return; const timer = setInterval(() => void pollSynced(), 2000); return () => clearInterval(timer); });

  // One watch for a device that cannot keep up, for every page.
  $effect(() => watchDevice());
  // What someone chose for a slow device reaches every blur in the kit. Until then there is none. On Automatic a device held in the hand fades what scrolls away and keeps every blur that stands, and so does one that struggles.
  const handheld = new MediaQuery('pointer: coarse');
  $effect(() => {
    const chosen = yours.now('progressive');
    blurs.none = chosen === 'none';
    blurs.progressive = chosen !== 'off';
    blurs.away = chosen === 'on' || (chosen !== 'off' && !handheld.current && !device.struggles);
  });
  // How many pictures this browser keeps is set for the browser and not for the account.
  const keeps = $derived(yours.now('kept-pictures') as number);
  $effect(() => { if (user) void keepPictures(user.id, keeps); });
  // What their device tells them while Coast is closed goes on in this browser, and what it still shows is gone once they are here.
  const me = $derived(user?.id);
  $effect(() => { const who = me; if (who) untrack(() => void push.look(who)); });
  $effect(() => onScreenPress(go));
  // Rain and snow, once someone turned them on. Their own mix says which. Left to the season it is the season's theme, unless they turned it off. A device that struggles gets half, unless they set how much themselves.
  const season = $derived(yours.account.settings.seasonalEffects), usual = 65;
  const falling = $derived(falls(season));
  const amount = $derived((yours.now('strength') as number) * (yours.now('strength') === usual && device.struggles > 1 ? 0.5 : 1));

  // Visits are counted under the address, as the same pages are in the classic interface.
  const collects = $derived(data.analyticsEnabled && user ? data.analyticsPeriod : null);
  $effect(() => { if (!collects) return; const actor = user?.id ?? null; untrack(() => configureCollection(actor)); return () => configureCollection(undefined); });
  $effect(() => { if (!collects) return; const visit = `${page.url.pathname}:next`; untrack(() => analyticsVisit(visit)); });
  // Going somewhere else is done with picking several.
  $effect(() => { void page.url.pathname; untrack(picks.stop); });

  $effect(() => {
    userStatus.preference = user?.settings.activityStatus ?? 'automatic';
    userStatus.quiet = user?.settings.busy ?? null;
    userStatus.sharePresence = (user?.settings.social?.sections?.presence ?? user?.settings.social?.audience ?? 'friends') !== 'private';
  });
  const present = $derived(!!user && (data.capabilities.social && data.capabilities.presence || !!data.homeParts?.friends));
  $effect(() => { if (present) return startPresence(() => !!player.session && !player.paused, () => false, () => !!player.session); });

  // While something plays the rows of a page stay as they are, also when a look at the session finds something new, like the progress of what plays. They catch up
  // on the next page, once it is over, and when it was on hold for a while.
  const runs = $derived(playback.engine.active ? !player.paused : !!listening.book && !listening.paused), on = $derived(playback.engine.active || !!listening.book);
  let rests = $state(false);
  // by hand: a minute on hold, longer than a party ever waits for someone, and as long as between two looks at the session.
  $effect(() => { if (runs || !on) { rests = false; return; } const timer = setTimeout(() => { rests = true; }, 60_000); return () => clearTimeout(timer); });
  $effect(() => { void page.url.pathname; if (on && !rests) return untrack(() => holdContentRevision(page.data)); });

  // The session is looked at once a minute and when the window comes back. One that ran out leads to signing in, and back here after.
  onMount(() => {
    const stop = user ? installBrowserDiagnostics() : () => {}, deaf = user ? onGlassStop(glassStopped) : () => {};
    const expire = () => void goto(`/login?next=${encodeURIComponent(page.url.pathname + page.url.search)}`);
    let busy = false;
    const look = () => {
      if (document.visibilityState === 'visible') void settleScreen();
      if (data.expiresAt && Date.now() > new Date(data.expiresAt).getTime()) expire();
      else if (user && !busy && document.visibilityState === 'visible') { busy = true; void refreshRouteDependencies(['session']).catch(() => {}).finally(() => { busy = false; }); }
    };
    void settleScreen();
    const timer = setInterval(look, 60_000), seen = () => { if (document.visibilityState === 'visible') look(); };
    window.addEventListener('coast:auth-expired', expire);
    document.addEventListener('visibilitychange', seen);
    return () => { stop(); deaf(); clearInterval(timer); window.removeEventListener('coast:auth-expired', expire); document.removeEventListener('visibilitychange', seen); };
  });
  // An account that is held to its libraries from now on gets the classic interface, with a fresh page.
  $effect(() => { if (user && !data.capabilities.newInterface) location.reload(); });
</script>

<svelte:window onpagehide={() => void flushObservations()} onkeydown={(event) => { if (!picking.open) return search.shortcut(event); if (event.key === 'Escape') { event.preventDefault(); picking.leave(); } }} />
<svelte:document onvisibilitychange={() => { if (document.hidden) void flushObservations(); }} />

<!-- A card that has grown belongs to its page, and leaves with it. -->
{#snippet content()}<Pages id={search.page} turn={search.comes} empty={isEmpty}>{@render children()}{#each growing.ups as up (up.key)}<Grown {up} />{/each}</Pages>{/snippet}

{#snippet bar()}
  <Dock at="top" shown={!hub.over && !over && !full} whole={alone} start={screen.phone ? hub.corner : undefined} leave={hub.open ? hub.rest : wide} under={hub.below}>
    <!-- An open page's own choices take the place of the pages on a phone. Where there is room they stand after the search, until that opens. -->
    {#snippet beside(room)}<Stack across><Greys on={isGrey('search')}><SearchBar {room} back={!hub.corner} small={screen.phone && (hub.corner ? true : 'beside')} /></Greys>{@const corner = search.open || screen.phone ? undefined : hub.corner}<Swap fit id={corner && 'corner'} what={corner}>{#snippet children(corner)}{@render corner()}{/snippet}</Swap></Stack>{/snippet}
  </Dock>
  <!-- The bar of a page steps aside for whatever has the whole screen, and for the open search on a phone. -->
  {#if foot.is}{@render foot.is(free && !said)}{/if}
{/snippet}

{#snippet blur()}<Greys on={isGrey('side')}><Edge at="bottom" by="focus" shade shown={!!said && !playback.controls && !listening.controls} {stands} art={said?.art} /><Edge at="right" shade={!listing || screen.narrow} shown={hub.open && !hub.canvas} rail={rail && !hub.canvas && (!full || hub.open)} /></Greys>{/snippet}

{#snippet beside()}<Tells {playback} onbeside={(beside) => { if (beside || hub.beside?.id === 'subtitles') hub.beside = beside; }} /><Greys on={isGrey('side')}><HubRail {hub} there={rail && !alone && (!full || hub.open)} /><HubSide {hub} {you} {welcome} switching={data.canSwitchProfile ? switching : undefined}>{#snippet over()}{#if screen.narrow}<Edge at="bottom" by="focus" shade above shown={!!said && hub.open} {stands} />{/if}{/snippet}</HubSide></Greys>{/snippet}
{#snippet pill()}
  <!-- In a party a book can be put away and stay open. -->
  {@const away = reading.there ? undefined : reading.playing}
  {@const small = playback.small ? playback : listening.playing ? listening : undefined}
  <Player playing={resting ?? playback.away ?? playback.small ?? listening.playing ?? away} reel={playback.aloft.is ? undefined : playback.engine.video} keys={!search.open && !full && !dressed} onmute={listening.mute} onaloft={small === playback ? playback.window : undefined} aloft={playback.aloft.is} shown={!alone} aside={hub.open} lasting={playback.rolls} above={goes?.hands.high} bind:width={wide} bind:over host={small === listening ? undefined : away ? reading.host : playback.host} onplay={(small ?? playback).flip} onskip={(small ?? playback).skip} onstop={small?.stop ?? (away ? reading.stop : playback.stop)} onseek={small?.seek ?? (away ? reading.toPage : playback.seek)} onfull={small?.full ?? (away ? reading.again : playback.full)}>
    <HubPill {hub} you={{ name, art: user?.settings.profile?.avatar ?? undefined }} shown={!alone && (!full || picking.open || !!playback.upNext || playback.controls || listening.controls || reading.open || hub.open)} upright={rail} instead={picking.open ? { icon: 'close', label: 'Close', onclick: picking.leave } : undefined} />
  </Player>
{/snippet}

{#snippet who()}<Stage art={switching.art} open={picking.open} ongone={picking.gone} who={picking.person?.name}>{#if picking.person}<Face {picking} />{/if}</Stage>{/snippet}
{#snippet stage()}<Whole {playback} {talk} part="stage" covered={hub.open && !aired} beside={aired} under={said || (loud.length && playback.hands.shows) ? stands : 0} />{/snippet}
{#snippet ears()}<Listen {listening} {playback} covered={hub.open} under={said ? stands : 0} />{/snippet}
{#snippet book()}<Book {reading} aside={hub.open && !screen.narrow} covered={hub.open && screen.narrow} />{/snippet}
{#snippet card()}<Stage open={dressing} ongone={() => (dressed = undefined)} over={dressing ? example : undefined} />{/snippet}
{#snippet example()}{#if dressed === 'subtitles'}{#await spokenOf() then { default: Spoken }}<Spoken bind:look={playback.look} open={hub.open} onbeside={dresses} onclose={() => (dressing = false)} />{/await}{:else if dressed}{#await exampleOf() then { default: Example }}<Example bind:kind={wears, (kind) => (dressed = kind)} friends={hub.friends.all.slice(0, 2).map(({ note }) => note.faces?.[0]).filter((face) => !!face)} open={hub.open} onbeside={dresses} onclose={() => (dressing = false)} />{/await}{/if}{/snippet}
{#snippet held()}<Whole {playback} {reading} {listening} {sleep} {talk} you={{ name, art: user?.settings.profile?.avatar ?? undefined }} part="pill" along={goes} covered={hub.open && !aired} beside={aired} aside={hub.open} at={side()} above={lifted} shown={!alone} />{/snippet}

{#snippet sfx()}{#if falling}<Weather kind={falling} strength={amount} shown={!!yours.now('weather') && !season?.mix.paused && !full && !hub.canvas} />{/if}{/snippet}
{#snippet toast()}<Greys on={isGrey('side')}><Caption notes={loud} above={reading.open ? reading.hands.high : playback.whole ? playback.stands : listening.whole ? listening.stands : goes ? goes.hands.high : hub.open && screen.narrow} aside={hub.open && !screen.narrow} waits={goes ? goes.hands.shows : playback.hands.shows} onleave={leave} bind:saying={said} bind:stands /></Greys><Picking /><Putting />{/snippet}

<Viewport />
<Frame {content} stage={picking.there ? who : playback.there ? stage : listening.there ? ears : reading.there ? book : whole.is ? whole.is : dressed ? card : undefined} {bar} {blur} hub={beside} {pill} player={held} {sfx} {toast} />
<!-- After the frame, so a browser can put its own button for a film over the picture of it. -->
<Reel bind:video={playback.engine.video} bind:audio={playback.engine.audio} bind:holder={playback.engine.host} name={playback.last?.title} tracks={playback.engine.tracks}
  film={playback.engine.listen.film} sound={playback.engine.listen.sound} ontrack={playback.engine.subtitleOutcome} oncues={playback.engine.updateCaptions} />
<!-- The debug view. Beside the frame, since the glass redraws for what changes in it, and loaded only by whoever turned it on. -->
{#if yours.now('numbers')}{#await import('coastal/tools') then { FrameRate }}<FrameRate all />{/await}{/if}
