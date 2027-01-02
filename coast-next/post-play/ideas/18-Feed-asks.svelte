<!-- 18. The same feed, but it talks back. It opens on your stars, and between the picks it asks one thing about your taste, or shows what a friend said about what you just saw. Every answer changes what is under it. -->
<script module lang="ts">
  export const idea = { group: 'A feed', name: 'The feed that asks', says: 'It opens on your stars. Between the picks it asks one thing about your taste, or shows what a friend said.' };
</script>
<script lang="ts">
  import { Feed, friends, picks, type FeedCard, type Now } from '../lib';
  let { now }: { now: Now } = $props();
  const pick = (i: number): FeedCard => ({ kind: 'title', title: picks[i]! });
  const cards = $derived<FeedCard[]>([{ kind: 'rate' }, { kind: 'title', title: { ...now.it.next.title, match: 100, why: '' }, next: true }, { kind: 'ask', question: 'More stories that play with time?', about: `You finished ${now.it.name}`, art: picks[1]!.large! }, pick(0), { kind: 'friend', friend: friends[0]! }, pick(3), { kind: 'ask', question: 'Is two hours too long on a weeknight?', about: 'You stopped three movies halfway this month', art: picks[5]!.large! }, pick(4), { kind: 'friend', friend: friends[2]! }, pick(6)]);
</script>

<Feed {now} {cards} />
