<!-- Which seasons, or which movies of a collection, by their posters, filled in with what was pressed before. The same page changes a request that still waits. -->
<script lang="ts">
  import { Button, Card, Empty, Section, Stack, Waiting } from 'coastal';
  import type { FollowMode, RequestAbout, RequestEntry } from '#lib/media/request-pages.js';
  import { requestCost, type RequestDestination } from '#lib/media/requests.js';
  import { shownOf } from '../titles';
  import type { Requests } from './requests.svelte';
  import Seasons from './Seasons.svelte';
  import Where from './Where.svelte';
  import { many } from '../when';
  import { joined, moviesOf, openSeasons, startOf } from './words';
  let { id, change, requests, onsent }: { /** Of the title. */ id: string; /** The request that becomes another one. */ change?: RequestEntry; requests: Requests; onsent: () => void } = $props();
  let about = $state.raw<RequestAbout>(), servers = $state.raw<RequestDestination[]>([]), failed = $state(false), busy = $state(false);
  // svelte-ignore state_referenced_locally
  let server = $state(''), sharp = $state(change?.is4k ?? false), picks = $state<number[]>(change ? [...change.seasons] : []), movies = $state<string[]>([]), follow = $state<FollowMode>(), leaves = $state(false);
  const read = async () => {
    failed = false;
    try {
      const all = await requests.choices(id), meant = requests.meant?.id === id ? requests.meant : undefined;
      ({ about, servers } = all);
      if (change) { server = servers.find((one) => change.seasons.length ? one.variants[change.is4k ? 'fourK' : 'standard']?.seasons.some(({ mine }) => mine) : one.variants[change.is4k ? 'fourK' : 'standard']?.requested)?.id ?? servers[0]?.id ?? ''; return; }
      const start = startOf(servers, meant?.seasons ?? about.seasons.map(({ number }) => number), !!meant?.sharp);
      ({ server, sharp } = start);
      const open = openSeasons(on, sharp);
      follow = meant?.follow ?? about.follows;
      movies = meant?.items ?? [about.item.id];
      picks = meant?.seasons ? meant.seasons.filter((one) => open.includes(one)) : open;
    } catch { failed = true; }
  };
  $effect(() => { void id; void read(); });
  const on = $derived(servers.find((one) => one.id === server)), variant = $derived(on?.variants[sharp ? 'fourK' : 'standard']), series = $derived(about?.item.kind === 'show');
  /** What is in the request stays to be had, in the quality it has. */
  const own = $derived(change && change.is4k === sharp ? [...change.seasons] : []);
  /** The collection it is part of, as far as there is something of it to pick. */
  const set = $derived(change || !about || series ? [] : moviesOf(about, on, sharp)), group = $derived(set.length > 1 ? about?.collection : undefined);
  const wanted = $derived(group ? movies.filter((one) => set.includes(one)) : undefined);
  const flip = (one: string) => { if (set.includes(one)) movies = movies.includes(one) ? movies.filter((other) => other !== one) : [...movies, one]; };
  /** The season Automatic begins with. It comes with it, so without that season there is no Automatic. */
  const begins = $derived(about?.needs !== undefined && openSeasons(on, sharp).includes(about.needs) ? about.needs : undefined), turned = $derived(!change && follow !== about?.follows);
  const put = (mode?: FollowMode) => { follow = mode; if (mode === 'auto' && begins && !picks.includes(begins)) picks = [...picks, begins].sort((a, b) => a - b); };
  const choose = (now: number[]) => { if (follow === 'auto' && begins && picks.includes(begins) && !now.includes(begins)) follow = undefined; picks = now; };
  const refresh = () => { const open = openSeasons(on, sharp, own, !!change); picks = picks.filter((one) => open.includes(one)); };
  const left = $derived(variant?.quotaRemaining), more = $derived(requestCost(variant, picks.filter((one) => !own.includes(one)), true) - (change ? own.filter((one) => !picks.includes(one)).length : 0));
  const short = $derived(!variant?.queues && left !== undefined && (series ? more : change ? 0 : wanted?.length ?? requestCost(variant, [])) > left);
  const same = $derived(!!change && change.is4k === sharp && picks.length === change.seasons.length && picks.every((one) => change.seasons.includes(one)));
  const free = $derived(series ? picks.length > 0 || turned : wanted ? wanted.length > 0 : change?.is4k === sharp || !!variant?.requestable);
  const send = async () => {
    busy = true;
    try {
      if (!(change ? same || await requests.save(change.id, { server, sharp, seasons: picks }) : await requests.send(about!, { server, sharp, seasons: picks }, { items: wanted, follow: turned ? follow : undefined, leaves }))) return;
      if (turned && !follow) await requests.unfollow(about!.item.id);
      onsent();
    } finally { busy = false; }
  };
  const says = $derived(change ? 'Save' : wanted ? wanted.length ? `Request ${many(wanted.length, 'movie')}` : 'Pick a movie' : !series ? 'Request' : picks.length ? `Request ${many(picks.length, 'season')}` : !turned ? 'Pick a season' : !follow ? 'Save' : follow === 'new' ? 'Request new seasons' : 'Turn on Automatic request');
</script>

{#if failed}<Stack><Empty icon="warning" title="Requests can’t be reached" line="Coast or Seerr did not answer."><Button icon="retry" label="Try again" onclick={read} /></Empty></Stack>
{:else if !about}<Stack><Waiting as="tiles" many={3} /></Stack>
{:else}
  {#if series}<Seasons {about} server={on} {sharp} {own} alone={!!change} bind:picks={() => picks, choose} />
  {:else if group}<Section title={group.title} list="cards">{#each group.items as one (one.id)}{@const title = shownOf(one)}{@const free = set.includes(one.id)}<Card art={title.talls} name={title.name} caption line={one.available ? 'In your library' : one.id === about.item.id && variant?.joins ? joined : title.line} aside={!free} picked={free ? movies.includes(one.id) : undefined} onclick={() => flip(one.id)} />{/each}</Section>
  {:else}{@const title = shownOf(about.item)}<Section title={title.name} list="cards"><Card art={title.talls} name={title.name} caption line={!change && variant?.joins ? joined : title.line} /></Section>{/if}
  <Stack>
    <Where {servers} bind:server bind:sharp fixed={!!change} follows={series && !change ? { mode: follow, put } : undefined} leaves={change ? undefined : { on: leaves, put: (on) => { leaves = on; } }} later={change ? undefined : requests.laterOf(about)} {left} message={short ? 'That is more than you have left.' : undefined} onchange={refresh} />
    <Button tinted wide label={says} disabled={!free || short} {busy} onclick={() => void send()} />
  </Stack>
{/if}
