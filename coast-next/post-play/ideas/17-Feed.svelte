<!-- 17. A feed by your taste, one title to a screen. The first is what comes next, and under it Coast's picks with how well each fits and why. Later, more like this and not for me teach it as you go. -->
<script module lang="ts">
  export const idea = { group: 'A feed', name: 'The feed', says: 'One title to a screen, by your taste. The first is what comes next. Scroll, or use the arrow keys.' };
</script>
<script lang="ts">
  import { Feed, picks, type FeedCard, type Now } from '../lib';
  let { now }: { now: Now } = $props();
  const cards = $derived<FeedCard[]>([{ kind: 'title', title: { ...now.it.next.title, match: 100, why: '' }, next: true }, ...picks.map((title): FeedCard => ({ kind: 'title', title }))]);
</script>

<Feed {now} {cards} />
