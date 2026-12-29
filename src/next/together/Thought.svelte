<!-- What someone said, on the card of its title. On the title's own page it is a `Quote`. -->
<script lang="ts">
  import { Bubble, type CardBadge } from 'coastal';
  import Title from '../card/Title.svelte';
  import { useHub } from '../hub/hub.svelte';
  import { about, type Said } from './model';
  import { face, lineOf, placeOf } from './words';
  import { many } from '../when';
  let { one, on }: { one: Said; on?: 'person' } = $props();
  const hub = useHub();
  const { title, word } = $derived(one);
  const stars = $derived(many(word.stars ?? 0, 'star'));
  const line = $derived(word.kind === 'comment' ? placeOf(word.place) : [
    on ? '' : word.username, word.sealed ? 'The words wait until you finish it' : word.body ? stars : `${stars}, no words`,
  ].filter(Boolean).join(' · '));
  const badges = $derived<CardBadge[]>([
    ...(!on ? [{ id: 'who', faces: [face(word)], label: word.username }] : []),
    ...(word.stars ? [{ id: 'stars', icon: 'star' as const, on: true, label: String(word.stars) }] : []),
  ]);
  const open = () => hub.talk(word.kind === 'review'
    ? { view: 'review', title: about(title), reviewId: word.id }
    : { view: 'comments', title: about(title) });
</script>

{#snippet spoken()}<Bubble line={lineOf(word)} lines={3} you={face(word)} onclick={open} />{/snippet}
<Title title={{ ...title, line }} wide caption onopen={open}
  more={{ badges, corners: { 'top-left': ['who'], 'top-right': ['stars'] }, nest: word.body ? spoken : undefined, action: undefined }} />
