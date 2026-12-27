<!-- A title as Coast shows it anywhere: its card, with what is known about it, in the corners someone picked, and its menu. -->
<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import { Card } from '../../coastal';
  import { paged } from './acts';
  import { badgesOf, hereOf, type BadgeId, type Kind, type Made } from './badges';
  import type { Can } from './can';
  import type { Picks } from './picks.svelte';
  import { places } from './places.svelte';
  import TitleMenu from './TitleMenu.svelte';
  import type { Shown } from './titles';
  import { mine } from './yours.svelte';
  let { title, more = {}, kind = 'film', wide: lies = false, large = false, caption = false, guide = false, here: top = false, away = false, saved, owner = false, can, entry, picks, featured, onopen, onplay = () => {}, onsave, onfeature }: {
    title: Shown; kind?: Made;
    /** What only the card has to know, like what happens when someone stays on it. */
    more?: Partial<ComponentProps<typeof Card>>;
    /** Its wide picture, whatever it is. */
    wide?: boolean;
    /** One of a few worth stopping at. */
    large?: boolean;
    caption?: boolean;
    /** Among all the parts of one thing, where what you have seen is worth knowing whichever badges you picked. There it is a button too, so each can be ticked off right here. */
    guide?: boolean;
    /** It is what the page is showing now. */
    here?: boolean;
    /** Not in the library, so there is nothing to play. */
    away?: boolean;
    /** Whether it is on your list, for a page that keeps that itself. */
    saved?: boolean;
    /** Looks after the server, so its menu has more in it. */
    owner?: boolean;
    /** What this person may do with it. Without it, what a member may, or an admin with `owner`. */
    can?: Can;
    /** It stands in a list someone ordered themselves, so it can be moved and taken out there. */
    entry?: ComponentProps<typeof TitleMenu>['entry'];
    /** The cards round it can be picked together. While that goes on a press picks it, and nothing else comes up. */
    picks?: Picks;
    /** Whether it stands on top of For You. */
    featured?: boolean;
    onopen?: () => void;
    /** `start` is from the beginning, wherever you were. */
    onplay?: (start?: boolean) => void;
    onsave?: () => void; onfeature?: () => void;
  } = $props();
  /** The kind whose look and badges it has. */
  const as = $derived<Kind | undefined>(kind === 'film' || kind === 'series' || kind === 'episode' || kind === 'album' ? kind : kind === 'season' ? 'series' : kind === 'collection' ? 'film' : kind === 'track' || kind === 'artist' ? 'album' : undefined);
  // A row of wide pictures stays one, whatever shape you picked for the rest.
  const shape = $derived(lies || large ? 'wide' : as ? places.shape(as) : 'poster'), wide = $derived(shape !== 'poster');
  const now = $derived({ ...title.facts, ...mine.of(title.id), ...(saved !== undefined && { saved }) });
  // Asking for it does not bring it, so this goes by what the library says.
  const here = $derived(!away && hereOf(title.facts));
  const { badges: extra = [], corners: put, ...rest } = $derived(more);
  const picking = $derived(!!picks?.on), picked = $derived(picking && picks!.has(title.id));
  /** Whether you have seen it, as a button. Not seen yet, it only offers that while it is pointed at. */
  const tick = $derived({ id: 'watched' as const, icon: now.watched ? 'checkCircle' as const : 'check' as const, on: now.watched, bare: true, large: true, asks: !now.watched, label: now.watched ? 'Watched' : 'Mark as watched', onclick: () => (now.watched ? mine.set(title.id, { watched: false }) : mine.watched(title.id)) });
  const badges = $derived([...badgesOf(now).filter(({ id }) => !guide || id !== 'watched'), ...(guide && here ? [tick] : []), ...extra, ...(top ? [{ id: 'here' as const, icon: 'eye' as const, bare: true, label: 'Shown at the top' }] : []), ...(picked ? [{ id: 'picked' as const, icon: 'checkCircle' as const, bare: true, lit: true, label: 'Selected' }] : [])]);
  const corners = $derived.by(() => {
    const set = places.now[as ?? 'film'], placed = Object.values(set).some((ids) => ids.includes('watched'));
    return { ...set, ...put, ...(guide && !placed && { 'top-left': [...(set['top-left'] ?? []), 'watched'] }), ...(top && { 'top-right': ['here'] }), ...(picking && { 'top-right': ['picked'] }) };
  });
</script>

<TitleMenu {title} {kind} {now} {here} {owner} {can} {entry} {featured} {onopen} {onplay} onsave={onsave ?? (() => mine.set(title.id, { saved: !now.saved }))} {onfeature} onpick={picks && (() => picks.start(title.id, kind))}>
  {#snippet children(menu, behind, request)}
    <!-- The one thing to do right here: play it, read it, or ask for it when it is not there. A game has none, and neither has someone who only looks. -->
    {@const action = !menu || kind === 'game' || kind === 'volume' ? undefined : here ? { icon: paged(kind) ? 'book' as const : 'play' as const, label: `${paged(kind) ? 'Read' : 'Play'} ${title.name}`, onclick: () => onplay() } : request && !now.request ? { icon: 'download' as const, label: `Request ${title.name}`, onclick: request } : undefined}
    <Card name={title.name} size={large ? 'large' : 'card'} logo={title.logo} art={wide ? title.wide : title.tall} {shape} caption={as && !lies ? places.caption(as, caption) : caption} line={title.line} leads={large ? { icon: 'info', label: 'Learn more' } : undefined}
      badges={badges.map((badge) => ({ ...badge, menu: picking || badge.id === 'here' || badge.id === 'picked' || (guide && badge.id === 'watched') ? undefined : behind[badge.id as BadgeId] }))} {corners} action={picking ? undefined : action} menu={picking ? undefined : menu}
      onclick={() => (picking ? picks!.flip(title.id, kind) : onopen?.())} {...rest} />
  {/snippet}
</TitleMenu>
