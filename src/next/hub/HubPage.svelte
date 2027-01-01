<!-- What a page of the hub has in it, wherever it stands. Activity is drawn by who scrolls it. -->
<script lang="ts">
  import { Stack } from 'coastal';
  import Deep from '../settings/backstage/Deep.svelte';
  import Quick from '../settings/backstage/Quick.svelte';
  import Mini from '../settings/Mini.svelte';
  import Yours from '../settings/yours/Yours.svelte';
  import Club from '../clubs/Side.svelte';
  import MixAdd from '../mix/Add.svelte';
  import Mix from '../mix/Side.svelte';
  import Planning from '../planning/Page.svelte';
  import Top from '../profile/Top.svelte';
  import Talk from '../together/Talk.svelte';
  import Outside from '../together/Outside.svelte';
  import { talkId } from '../together/model';
  import Reports from '../reports/Page.svelte';
  import Requests from '../requests/Page.svelte';
  import Everyone from './Everyone.svelte';
  import type { Hub } from './hub.svelte';
  import PersonSide from '../makers/PersonSide.svelte';
  import Beside from '../lists/Beside.svelte';
  import Less from '../taste/Less.svelte';
  import { taste } from '../taste/taste.svelte';
  import Why from '../taste/Why.svelte';
  import One from './One.svelte';
  import Party from './Party.svelte';
  let { hub, id, whole, strip = false }: {
    hub: Hub;
    /** Of `pageOf`. One that leaves goes on showing what it was, so it goes by its own. */
    id: string;
    /** Where the whole of it is. */
    whole?: string;
    /** Beside the strip, not in the hub itself. */
    strip?: boolean;
  } = $props();
  const path = $derived(id.split('/')), friend = $derived(path[0] === 'friends' && path[1] ? hub.friends.of(path[1]) : undefined), party = $derived(path[0] === 'party' ? hub.going.page(path[1]!) : undefined);
</script>

{#snippet settings()}<Yours path={path.slice(1)} user={hub.user()!} settings={hub.settings} themes={hub.themes} managed={hub.settings.account.managed} onopen={(at) => (hub.at = at)} onmake={hub.makes} onsay={hub.says} />{/snippet}

{#if id === 'settings'}<Mini settings={hub.settings} themes={hub.themes} who={hub.user()?.id ?? ''} onopen={(tab) => (hub.at = [tab])} />
{:else if path[0] === 'settings' && hub.user()}<!-- Pictures stand in sections, which know their own margins. -->{#if path.includes('picture') || (path[2] === 'taste' && path[3])}{@render settings()}{:else}<Stack>{@render settings()}</Stack>{/if}
{:else if path[0] === 'requests'}<Requests {hub} at={path[1]!} />
{:else if path[0] === 'reports'}<Reports {hub} at={path[1]!} />
{:else if id === 'backstage'}<Quick {hub} />
{:else if path[0] === 'backstage' && hub.may().admin}<Deep {hub} at={path.slice(1).join('/')} />
{:else if path[0] === 'planning'}<Planning {hub} at={path[1]!} />
{:else if path[0] === 'club' && hub.may().social}{#key id}<Club {hub} at={path[1]!} />{/key}
{:else if id === 'top' && hub.editing && hub.user()?.id === hub.editing.owner.id}
  <Top editing={hub.editing} friends={hub.may().social || hub.friends.all.length > 0} />
{:else if path[0] === 'talk' && hub.topic?.view === 'outside' && talkId(hub.topic) === id}<Outside topic={hub.topic} />
{:else if path[0] === 'talk' && hub.topic?.view !== 'outside' && hub.may().social && hub.topic && talkId(hub.topic) === id}
  {#key id}<Talk topic={hub.topic} />{/key}
{:else if path[0] === 'taste' && taste.about}{#if path[1]!.startsWith('less:')}<Less about={taste.about} />{:else}<Why about={taste.about} onless={() => (hub.at = [...hub.at, `less:${taste.about!.id}`])} />{/if}
{:else if id === 'mix'}<Mix {hub} />
{:else if id === 'mix/add'}<MixAdd />
{:else if id === 'list'}<Beside />
{:else if party}<Party {hub} {party} {strip} />
{:else if path[0] === 'person'}<PersonSide id={Number(path[1])} someone={hub.someone} {whole} />
{:else if id === 'friends'}<Everyone friends={hub.friends} named={hub.may().social} />
{:else if friend}<One {friend} {whole} friends={hub.friends} going={hub.may().parties && !friend.home ? hub.going : undefined} onplan={hub.planning.can && !friend.home ? () => hub.planning.begin({ friends: [friend.id] }) : undefined} ongone={hub.out} />{/if}
