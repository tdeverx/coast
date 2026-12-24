<!-- A title as Coast shows it anywhere: its card, with what is known about it, in the corners someone picked, and its menu. -->
<script lang="ts">
  import { Card } from '../../coastal';
  import { badgesOf, hereOf, type Kind } from './badges';
  import { places } from './places.svelte';
  import TitleMenu from './TitleMenu.svelte';
  import type { Shown } from './titles';
  import { mine } from './yours.svelte';
  let { title, kind = 'film', caption = false, saved, owner = false, featured, onopen, onplay = () => {}, onsave, onfeature }: {
    title: Shown; kind?: Kind; caption?: boolean;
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
  const wide = $derived(kind === 'episode' || kind === 'album');
  const now = $derived({ ...title.facts, ...mine.of(title.id), ...(saved !== undefined && { saved }) });
  // Asking for it does not bring it, so this goes by what the library says.
  const here = $derived(hereOf(title.facts));
</script>

<TitleMenu {title} {kind} {now} {here} {owner} {featured} {onopen} {onplay} onsave={onsave ?? (() => mine.set(title.id, { saved: !now.saved }))} {onfeature}>
  {#snippet children(menu, behind)}
    <Card name={title.name} art={wide ? title.wide : title.tall} shape={kind === 'episode' ? 'wide' : kind === 'album' ? 'square' : 'poster'} {caption} line={title.line}
      badges={badgesOf(now).map((badge) => ({ ...badge, menu: behind[badge.id] }))} corners={places.now[kind]} action={here ? { icon: 'play', label: `Play ${title.name}`, onclick: () => onplay() } : undefined} {menu} onclick={() => onopen?.()} />
  {/snippet}
</TitleMenu>
