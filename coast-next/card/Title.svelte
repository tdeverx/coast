<!-- A title as Coast shows it anywhere: its card, with what is known about it, in the corners someone picked, and its menu. -->
<script lang="ts">
  import { Card } from '../../coastal';
  import { badgesOf, hereOf, type Made } from './badges';
  import { places } from './places.svelte';
  import TitleMenu from './TitleMenu.svelte';
  import type { Shown } from './titles';
  import { mine } from './yours.svelte';
  let { title, kind = 'film', wide: lies = false, caption = false, guide = false, here: top = false, away = false, saved, owner = false, featured, onopen, onplay = () => {}, onsave, onfeature }: {
    title: Shown; kind?: Made;
    /** Its wide picture, whatever it is. */
    wide?: boolean;
    caption?: boolean;
    /** Among all the parts of one thing, where what you have seen is worth knowing whichever badges you picked. */
    guide?: boolean;
    /** It is what the page is showing now. */
    here?: boolean;
    /** Not in the library, so there is nothing to play. */
    away?: boolean;
    /** Whether it is on your list, for a page that keeps that itself. */
    saved?: boolean;
    /** Looks after the server, so its menu has more in it. */
    owner?: boolean;
    /** Whether it stands on top of For You. */
    featured?: boolean;
    onopen?: () => void;
    /** `start` is from the beginning, wherever you were. */
    onplay?: (start?: boolean) => void;
    onsave?: () => void; onfeature?: () => void;
  } = $props();
  /** The kind whose look and badges it has. */
  const as = $derived(kind === 'comic' || kind === 'game' ? undefined : kind);
  // A row of wide pictures stays one, whatever shape you picked for the rest.
  const shape = $derived(lies ? 'wide' : as ? places.shape(as) : 'poster'), wide = $derived(shape !== 'poster');
  const now = $derived({ ...title.facts, ...mine.of(title.id), ...(saved !== undefined && { saved }) });
  // Asking for it does not bring it, so this goes by what the library says.
  const here = $derived(!away && hereOf(title.facts));
  const badges = $derived([...badgesOf(now), ...(top ? [{ id: 'here' as const, icon: 'eye' as const, bare: true, label: 'Shown at the top' }] : [])]);
  const corners = $derived.by(() => {
    const set = places.now[as ?? 'film'], placed = Object.values(set).some((ids) => ids.includes('watched'));
    return { ...set, ...(guide && !placed && { 'top-left': [...(set['top-left'] ?? []), 'watched'] }), ...(top && { 'top-right': ['here'] }) };
  });
</script>

<TitleMenu {title} {kind} {now} {here} {owner} {featured} {onopen} {onplay} onsave={onsave ?? (() => mine.set(title.id, { saved: !now.saved }))} {onfeature}>
  {#snippet children(menu, behind)}
    <Card name={title.name} art={wide ? title.wide : title.tall} {shape} caption={as && !lies ? places.caption(as, caption) : caption} line={title.line}
      badges={badges.map((badge) => ({ ...badge, menu: badge.id === 'here' ? undefined : behind[badge.id] }))} {corners} action={here ? { icon: 'play', label: `Play ${title.name}`, onclick: () => onplay() } : undefined} {menu} onclick={() => onopen?.()} />
  {/snippet}
</TitleMenu>
