<!-- A title shows who reviewed it. A profile already says who it is, so the card shows the title. -->
<script lang="ts">
  import { Bubble, Card, type CardBadge } from 'coastal';
  import Title from '../card/Title.svelte';
  import { useHub } from '../hub/hub.svelte';
  import { about, type Said } from './model';
  import { face, lineOf, placeOf } from './words';
  import { many } from '../when';
  let { one, on }: { one: Said; on?: 'person' | 'thing' } = $props();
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
{#if on === 'thing'}
  <Card shape="circle" caption name={word.username} line={stars} art={word.avatar ?? undefined} icon="user" onclick={open} />
{:else}
  <Title title={{ ...title, line }} wide caption onopen={open}
    more={{ badges, corners: { 'top-left': ['who'], 'top-right': ['stars'] }, nest: word.body ? spoken : undefined, action: undefined }} />
{/if}
