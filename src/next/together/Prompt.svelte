<script lang="ts">
  import { goto } from '$app/navigation';
  import { Button, Hero } from 'coastal';
  import { change } from '#lib/ui/client.js';
  import Reactions from '../card/menu/Reactions.svelte';
  import { useHub } from '../hub/hub.svelte';
  import { told } from '../notes/told';
  import { heroOf, shownOf, workHero } from '../titles';
  import { about, type Ask } from './model';
  let { ask }: { ask: Ask } = $props();
  const hub = useHub();
  const title = $derived(shownOf(ask.item));
  const open = () => void goto(title.href);
  const one = $derived({
    ...('href' in ask.item ? workHero(ask.item) : heroOf(ask.item)),
    note: ask.note, story: ask.story,
  });
  let busy = $state(false);
  async function react(sign: string) {
    const { event } = ask;
    if (!event || busy) return;
    busy = true;
    try {
      await change('social/reactions', { targetKind: 'activity', targetId: event.id, emoji: event.felt === sign ? null : sign });
    } catch (cause) {
      told.failed('Your reaction', cause);
    } finally {
      busy = false;
    }
  }
  function run() {
    if (ask.does === 'plan') hub.planning.begin({ friends: ask.with?.map(({ id }) => id), titles: title.item && !ask.another ? [title.item] : [] });
    else hub.talk({ view: ask.does === 'review' ? 'write' : 'comments', title: about(title) });
  }
  const does = { review: { icon: 'star', label: 'Review' }, comment: { icon: 'chat', label: 'Comment' }, plan: { icon: 'calendar', label: 'Plan a night' } } as const;
</script>

<Hero place="across" titles={[one]} onopen={open}>
  {#snippet actions()}
    {#if ask.does === 'react'}
      <Button material="clear" icon="smile" label="React" pressed={!!ask.event?.felt} {busy}>
        {#snippet menu()}<Reactions value={ask.event?.felt} disabled={busy} onpick={react} />{/snippet}
      </Button>
    {:else}
      <Button material="clear" {...does[ask.does]} onclick={run} />
    {/if}
    <Button bare material="none" icon="info" label="Learn more" onclick={open} />
  {/snippet}
</Hero>
