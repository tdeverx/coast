<!-- What you can do with a title or an episode, on its hero: the same in every way of opening it. -->
<script lang="ts">
  import { Button, screen } from '../../coastal';
  import { mine } from '../card/yours.svelte';
  import { useBar } from '../search/brain/bar.svelte';
  import { factsAt } from '../title/library';
  import Marks from '../title/Marks.svelte';
  import { yoursOf, type Pick } from '../title/play';
  import type { Title } from '../search/brain/library';
  import { episodeOf, titleOf, type Going, type Step } from './going.svelte';
  let { step, going, shut = false, whole = false, onplay }: {
    step: Step; going: Going;
    /** Stands in the page itself, so what takes it away is one of these. */
    shut?: boolean;
    /** Only a part of it is shown, and this leads to all of it. */
    whole?: boolean;
    onplay: (title: Title, pick?: Pick, start?: boolean) => void;
  } = $props();
  const bar = useBar(), title = $derived(titleOf(step.id)), at = $derived(episodeOf(step)), now = $derived(at && yoursOf(at.episode));
  const saved = $derived(bar.later.includes(title.id)), save = () => { bar.later = saved ? bar.later.filter((id) => id !== title.id) : [...bar.later, title.id]; };
</script>

{#if at && now}
  <Button material="clear" icon="play" label={now.left ? 'Resume' : 'Play'} disabled={!!now.comes} onclick={() => onplay(title, at)} />
  <Button bare material="none" icon="check" label="Mark as watched" pressed={!!now.watched} whenOn={{ icon: 'checkCircle', label: 'Watched' }} onclick={() => (now.watched ? mine.set(at.episode.id, { watched: false }) : mine.watched(at.episode.id))} />
  <Button bare material="none" icon="heart" label="Like" pressed={!!now.liked} whenOn={{ label: 'Liked' }} onclick={() => mine.set(at.episode.id, { liked: !now.liked })} />
  <Button bare material="none" icon="skip" label="Next episode" onclick={() => going.step(1)} />
{:else}
  <Button material="clear" icon={title.here ? 'play' : 'download'} label={title.here ? (factsAt(title).left ? 'Resume' : 'Play') : 'Request'} onclick={() => title.here && onplay(title)} />
  {#if whole}<Button material="clear" bare={screen.phone} icon={screen.phone ? 'fullscreen' : undefined} label="See all" onclick={() => going.go(title.id, { as: 'grow', row: step.row, name: step.name })} />{/if}
  <Marks {title} {saved} onplay={(start) => onplay(title, undefined, start)} onsave={save} />
{/if}
{#if shut}<Button bare material="none" icon="close" label={at ? `Back to ${title.name}` : 'Close'} onclick={going.back} />{/if}
