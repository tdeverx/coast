<!-- Running the server, as a page: a tab for each area the owner opens to an admin, and the page of one person, group, automation or service. -->
<script lang="ts">
  import { Cell, Cells, Page, Section, Segmented, Stack, Swap } from '../../../coastal';
  import AutomationTab from '../../automations/Overview.svelte';
  import One from '../../automations/One.svelte';
  import Standing from '../../automations/Standing.svelte';
  import { levelOf } from '../../people/access';
  import As from '../../people/As.svelte';
  import Everyone from '../../people/Everyone.svelte';
  import Group from '../../people/Group.svelte';
  import PeopleTab from '../../people/Overview.svelte';
  import Person from '../../people/Person.svelte';
  import type { Hub } from '../../hub/sidebar.svelte';
  import Jellyfin from '../Jellyfin.svelte';
  import Service from '../Service.svelte';
  import { connected } from '../services';
  import { tabsOf } from './tabs';
  import Joining from './Joining.svelte';
  import Machine from './Machine.svelte';
  import Overview from './Overview.svelte';
  import Requests from './Requests.svelte';
  import Services from './Services.svelte';
  let { hub, path, onpath }: { hub: Hub; /** The tab, and what is open in it. */ path: string[]; onpath: (path: string[]) => void } = $props();
  const { running, settings, mine } = $derived(hub), { people, automations, queue } = $derived(running);
  const tabs = $derived(tabsOf(people.me)), tab = $derived(tabs.some(({ value }) => value === path[0]) ? path[0] : 'overview');
  const may = (area: string) => levelOf(people.me, area) === 'change', sees = (area: string) => tabs.some(({ value }) => value === area);
  const back = () => onpath(path.slice(0, -1)), into = (id: string) => onpath([tab, id]);
  const deep = $derived(path.length > 1 && tab === path[0]);
  const at = $derived({ who: tab === 'people' ? people.one(path[1]) : undefined, group: tab === 'people' ? people.group(path[1]) : undefined, one: tab === 'automations' ? automations.one(path[1]) : undefined, service: tab === 'services' ? connected.find(({ id }) => id === path[1]) : undefined, further: path[2] });
</script>

{#snippet end()}<Segmented label="Backstage" options={tabs} bind:value={() => tab, (to) => onpath([to])} />{/snippet}

{#snippet found()}
  {#if running.lost.some(({ on }) => on === at.service?.id)}
    <Cells title="Found, but not placed">{#each running.lost.filter(({ on }) => on === at.service?.id) as one (one.id)}
      {#snippet menu()}<Cell icon="search" label="Look for it" /><Cell icon="eyeOff" label="Leave it out" onclick={() => { running.lost = running.lost.filter(({ id }) => id !== one.id); }} />{/snippet}
      <Cell icon="film" label={one.name} disabled={!may('services')} {menu} />{/each}</Cells>
  {/if}
  {#if at.service?.id === 'jellyfin' && running.subtitles.length}
    <Cells title="Subtitles people brought in">{#each running.subtitles as one (one.id)}
      {#snippet menu()}<Cell icon="check" label="Keep for everyone" onclick={() => { running.subtitles = []; }} /><Cell icon="trash" label="Delete" danger onclick={() => { running.subtitles = []; }} />{/snippet}
      <Cell art={one.title.wide} label={one.title.name} line={`${one.language}, by ${one.who}`} disabled={!may('services')} {menu} />{/each}</Cells>
  {/if}
{/snippet}
{#snippet last()}<Stack>{@render found()}</Stack>{/snippet}
{#snippet often()}{#if sees('automations')}<Cell icon="clock" label="How often" opens onclick={() => onpath(['automations'])} />{/if}{/snippet}

<Swap by="push" id={deep ? path.join('/') : 'tabs'} what={{ deep, ...at }}>{#snippet children({ deep, who, group, one, service, further })}
  {#if deep && further === 'jellyfin' && (who || group)}<Page><Section title={`${(who ?? group)!.name} in Jellyfin`} list><Jellyfin values={mine.jellyfin((who ?? group)!.id)} disabled={!may('people')} /></Section></Page>
  {:else if deep && who && further === 'as'}<As {who} {people} />
  {:else if deep && who}<Person {who} {people} onback={back} onas={() => onpath([...path, 'as'])} ongroup={into} onjellyfin={() => onpath([...path, 'jellyfin'])} />
  {:else if deep && group}<Group {group} {people} onback={back} onopen={into} onjellyfin={() => onpath([...path, 'jellyfin'])} />
  {:else if deep && one}<One {hub} {one} {automations} onback={back} onopen={into} />
  {:else if deep && service}<Page><Section title={service.name} list><Service {service} on={!!running.services[service.id]} {settings} disabled={!may('services')} more={often} {last} onchange={(on) => { running.services[service.id] = on; }} /></Section></Page>
  {:else}
    <Page>
      <Section title="Backstage" list alone {end} shown={tab}>{#snippet children(tab)}
        {#if tab === 'people'}<PeopleTab {people} onopen={into} />
        {:else if tab === 'requests'}<Requests {running} {sees} disabled={!may('requests')} onopen={onpath} />
        {:else if tab === 'automations'}<AutomationTab {automations} onopen={into} />
        {:else if tab === 'services'}<Services {running} {settings} disabled={!may('services')} onopen={onpath} />
        {:else if tab === 'server'}<Machine {running} {settings} {sees} disabled={!may('server')} onopen={onpath} />
        {:else}<Overview {running} {sees} {may} onopen={onpath} />{/if}
      {/snippet}</Section>
      <!-- What a tab has under its first lines. -->
      <Swap what={tab === 'people' || tab === 'automations' ? tab : undefined}>{#snippet children(tab)}<Stack gap="section">
        {#if tab === 'people'}<Everyone {people} onopen={into} /><Joining {running} {settings} disabled={!may('people')} />{:else}<Standing {automations} {queue} />{/if}
      </Stack>{/snippet}</Swap>
    </Page>
  {/if}
{/snippet}</Swap>
