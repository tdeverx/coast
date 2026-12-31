<!-- A planned party as a ticket: what is on, when, and who comes. Empty it is the way to what is on. -->
<script lang="ts">
  import { Card, Stub, type Face } from 'coastal';
  import { lasts, type PlannedParty } from '#lib/planning/parties.js';
  import { iconOf } from '../pictures';
  import { shownOf } from '../titles';
  import { spoken } from './moments';
  import { coverOf, whatOf } from './planning.svelte';
  import { time } from '../when';
  let { party, when, startsAt, faces = [], wide = true, onclick }: { /** As wide as the sidebar. Else it is one of a row. */ wide?: boolean; party: Pick<PlannedParty, 'name' | 'titles' | 'pause' | 'look'>; /** In words. */ when: string; /** Once there is one time. */ startsAt?: string | null; faces?: Face[]; onclick?: () => void } = $props();
  const cover = $derived(coverOf(party)), shown = $derived(cover && shownOf(cover, true)), long = $derived(lasts(party.titles, party.pause)), called = $derived(party.name?.trim());
</script>

<Stub {wide} day={when} line={!shown ? undefined : startsAt ? `Over at ${time(new Date(new Date(startsAt).getTime() + long * 60_000))}` : spoken(long)} art={shown?.wide || undefined} faces={faces.slice(0, 5)} {onclick}>
  <Card shape="wide" caption="inside" art={shown?.thumbs} icon={cover ? iconOf(cover.kind) : 'plus'} name={called || (shown ? whatOf(party) : 'Pick something')} line={called && shown ? whatOf(party) : shown?.line} {onclick} />
</Stub>
