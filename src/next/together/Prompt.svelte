<script lang="ts">
  import { goto } from '$app/navigation';
  import { Button, Hero } from 'coastal';
  import type { ShelfItem } from '#lib/ui/shelves/types.js';
  import { change } from '#lib/ui/client.js';
  import Reactions from '../card/menu/Reactions.svelte';
  import type { Known } from '../hub/friends.svelte';
  import { useHub } from '../hub/hub.svelte';
  import { told } from '../notes/told';
  import { heroOf, shownOf, workHero } from '../titles';
  import { about } from './model';
  let { item, friend }: { item: ShelfItem; friend?: Known } = $props();
  const hub = useHub();
  const title = $derived(shownOf(item));
  const event = $derived(item.captionActivity);
  const open = () => void goto(title.href);
  const one = $derived({
    ...('href' in item ? workHero(item) : heroOf(item)),
    note: event ? [item.captionActor?.username, item.captionSubtitle].filter(Boolean).join(' · ')
      : friend ? `${friend.name} sent you this` : item.kind === 'movie' ? 'You watched it' : 'You finished it',
    story: event ? undefined : friend ? 'It could be a night together.' : 'Your friends see your stars at once, and your words once they have finished it.',
  });
  let busy = $state(false);
  async function react(sign: string) {
    if (!event || busy) return;
    busy = true;
    try {
      await change('social/reactions', { targetKind: 'activity', targetId: event.id, emoji: event.myReaction === sign ? null : sign });
    } catch (cause) {
      told.failed('Your reaction', cause);
    } finally {
      busy = false;
    }
  }
  function ask() {
    if (friend && title.item) hub.planning.begin({ friends: [friend.id], titles: [title.item] });
    else hub.talk({ view: 'write', title: about(title) });
  }
</script>

<Hero place="across" titles={[one]} onopen={open}>
  {#snippet actions()}
    {#if event}
      <Button material="clear" icon="smile" label="React" pressed={!!event.myReaction} {busy}>
        {#snippet menu()}<Reactions value={event.myReaction} disabled={busy} onpick={react} />{/snippet}
      </Button>
    {:else}
      <Button material="clear" icon={friend ? 'calendar' : 'star'} label={friend ? 'Plan a night' : 'Review'} onclick={ask} />
    {/if}
    <Button bare material="none" icon="info" label="Learn more" onclick={open} />
  {/snippet}
</Hero>
