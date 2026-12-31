<!-- The seasons of a show as posters, to pick from. One that can't be asked for says why, and who has it already. -->
<script lang="ts">
  import { Card, Section, type CardBadge } from 'coastal';
  import type { RequestAbout } from '#lib/media/request-pages.js';
  import type { RequestDestination } from '#lib/media/requests.js';
  import { seasonsOf } from '../card/menu/request';
  import { picturedAs } from '../pictures';
  import { shownOf } from '../titles';
  import { openSeasons, seasonLine } from './words';
  let { about, server, sharp, own = [], alone = false, picks = $bindable(), fixed = false }: {
    about: RequestAbout;
    /** Where it would go. */
    server?: RequestDestination;
    sharp: boolean;
    /** In the request already. */
    own?: number[];
    /** Without what others asked for: that can't move into another request. */
    alone?: boolean;
    picks: number[];
    /** Only to look at. */
    fixed?: boolean;
  } = $props();
  const open = $derived(openSeasons(server, sharp, own, alone)), known = $derived(seasonsOf(server, sharp)), why = $derived(new Map(known.map((one) => [one.number, one.why]))), joins = $derived(known.filter((one) => one.joins).map(({ number }) => number));
  /** What Seerr knows of and what Coast has: a season that was only just announced has no picture here yet. */
  const all = $derived([...new Set([...about.seasons.map(({ number }) => number), ...why.keys()])].sort((a, b) => a - b).map((number) => about.seasons.find((one) => one.number === number) ?? { number }));
  const show = $derived(shownOf(about.item));
  const marks = (number: number, by: RequestAbout['seasons'][number]['by']): CardBadge[] => {
    if (own.includes(number) || open.includes(number) && !joins.includes(number)) return [];
    if (why.get(number) === 'In your library') return [{ id: 'why', label: 'In your library', icon: 'check', bare: true }];
    return by ? [{ id: 'why', label: `${by.name} asked for it`, faces: [{ name: by.name, art: by.avatar ?? undefined }] }] : [];
  };
  const flip = (number: number) => { if (open.includes(number)) picks = (picks.includes(number) ? picks.filter((one) => one !== number) : [...picks, number]).sort((a, b) => a - b); };
</script>

<Section title={show.name} list="cards">
  {#each all as one (one.number)}
    {@const free = open.includes(one.number)}
    <Card art={one.item?.artwork?.primary || one.item?.poster ? shownOf(one.item).talls : picturedAs(show.talls, one.item ?? {})} name={one.item?.seasonTitle ?? `Season ${one.number}`} caption line={seasonLine(one, free ? undefined : why.get(one.number) ?? (own.includes(one.number) ? undefined : 'Not to be had'), own.includes(one.number), undefined, joins.includes(one.number))}
      badges={marks(one.number, one.by)} corners={{ 'top-left': ['why'] }} aside={!free && !fixed} picked={free || own.includes(one.number) ? picks.includes(one.number) : undefined} onclick={fixed ? undefined : () => flip(one.number)} />
  {/each}
</Section>
