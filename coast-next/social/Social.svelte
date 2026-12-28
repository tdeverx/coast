<!-- The social page as one: what is new on top, who is on, and then back in time day by day. Between the days stands what goes with them, like what you could see together and how the week was. -->
<script lang="ts">
  import { Lazy, Page } from '../../coastal';
  import Days from './Days.svelte';
  import { talks } from './feed';
  import type { Does } from './ideas';
  import Moments from './Moments.svelte';
  import Now from './Now.svelte';
  import Plans from './Plans.svelte';
  import { one } from './pool';
  import Round from './Round.svelte';
  import Together from './Together.svelte';
  import type { Told } from './told.svelte';
  import WeekBetween from './WeekBetween.svelte';
  let { told, does, covered }: { told: Told; does: Does; covered: boolean } = $props();
  const seen = one('lanterns', 1), fresh = $derived(told.posts.filter(({ says, days }) => says && days < 2).slice(0, 4));
  const all = ['now', 'talk 0', 'plans', 'day 0', 'wanted', 'day 1', 'most', 'apart', 'talk 1', 'nearly', 'day 2', 'kept', 'nights', 'day 3'] as const;
  type Part = (typeof all)[number];
  /** Narrowed down there is only what they did, or it would be hard to see what is left. */
  const parts = $derived<Part[]>(told.narrowed ? all.filter((part) => part.startsWith('day') && told.days[Number(part.slice(4))]) : [...all]);
</script>

{#snippet lead()}<Moments {told} {does} {covered} posts={fresh} asks={told.yours(seen.id).length ? undefined : seen} />{/snippet}
<Page hero={told.narrowed ? undefined : lead}>
  <Lazy label="Social" gap="section" items={parts} key={(part) => part} kind={(part) => part.split(' ')[0]!}>{#snippet children(part)}
    {#if part === 'now'}<Now {does} />
    {:else if part === 'plans'}<Plans {does} clubs />
    {:else if part.startsWith('talk')}<Round talk={talks[Number(part.slice(5))]!} {does} {told} />
    {:else if part.startsWith('day')}<Days {told} {does} from={Number(part.slice(4))} many={1} />
    {:else if part === 'wanted' || part === 'nearly' || part === 'nights'}<Together {does} {part} />
    {:else if part === 'most' || part === 'apart' || part === 'kept'}<WeekBetween {does} {part} />{/if}
  {/snippet}</Lazy>
</Page>
