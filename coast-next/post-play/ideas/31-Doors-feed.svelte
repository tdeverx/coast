<!-- 31. Taylor's pick of 12 and 18 as one. It opens on the three doors, with your stars floating at the foot. Scroll on and the doors give way to the feed, and the stars stay afloat over all of it. The feed still asks between the picks, but an answer only steers this feed, tonight. Your taste learns from your stars alone. -->
<script module lang="ts">
  export const idea = { group: 'Picked together', name: 'Three doors, then the feed that asks', says: 'Three doors first, your stars afloat at the foot. Scroll on for the feed. Its questions steer tonight only, stars are what teach your taste.' };
</script>
<script lang="ts">
  import { Feed, friends, picks, type FeedCard, type Now } from '../lib';
  let { now }: { now: Now } = $props();
  const pick = (i: number): FeedCard => ({ kind: 'title', title: picks[i]! });
  const tonight = { before: 'Only steers this feed, tonight. Your taste stays as it is', after: 'The feed under this follows it, for tonight only' };
  const cards = $derived<FeedCard[]>([{ kind: 'doors' }, pick(0), { kind: 'ask', question: `More like ${now.it.title.name} tonight?`, about: `You finished ${now.it.name}`, art: now.it.still, answers: ['More like it', 'Something else', 'Surprise me'], ...tonight }, pick(1), { kind: 'friend', friend: friends[0]! }, pick(3), { kind: 'ask', question: 'How long have you got?', about: 'Picks under this fit the time', art: picks[5]!.large!, answers: ['An episode', 'A movie', 'All night'], ...tonight }, pick(4), { kind: 'friend', friend: friends[2]! }, pick(6)]);
</script>

<Feed {now} {cards} bar />
