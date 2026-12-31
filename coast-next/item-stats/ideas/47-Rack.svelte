<!-- 47. The rack in the shop: it turns, there is a pocket for every month, and the ones without an issue stay empty. -->
<script lang="ts">
  import { Carousel, Stage, issues } from '../lib';
  const months = ['April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December', 'January', 'February', 'March', 'April', 'May', 'June', 'July'], has = [0, 1, 2, 3, 4, 5, -1, 6, 7, 8, 9, -1, 10, -1, -1, 11];
  const says = (at?: number) => (at === undefined ? { big: '12 in 16 months', line: 'The last one took three months to come' } : { big: has[at]! < 0 ? 'Nothing came' : `Issue ${has[at]! + 1}`, line: `${months[at]} ${at < 9 ? 2005 : 2006}` });
</script>

<Stage no={47} name="When they came out" count={16} tall low {says}>
  {#snippet children({ w, h, phone, at })}<Carousel {w} {h} {phone} {at} front={3} all={has.map((n) => (n < 0 ? undefined : issues[n]!.art))} />{/snippet}
</Stage>
