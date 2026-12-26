<!-- Everything of your own, by where you are in it. It stands in the sidebar, but it knows nothing of that: it is only lines, one group under the other. -->
<script lang="ts">
  import { Cell, Cells, Stack, Themes as Grid } from '../../../coastal';
  import { kinds, signs, type Kind } from '../../card/badges';
  import Where from '../../card/Where.svelte';
  import { grounds } from '../../materials/grounds';
  import Said from '../../materials/Said.svelte';
  import Sharing from '../../materials/Sharing.svelte';
  import type { Themes } from '../../materials/themes.svelte';
  import Tuning from '../../materials/Tuning.svelte';
  import Jellyfin from '../Jellyfin.svelte';
  import { asker } from '../ask.svelte';
  import { yours, type Settings } from '../list.svelte';
  import Lines from '../Lines.svelte';
  import type { Mine } from '../mine.svelte';
  import type { Running } from '../running.svelte';
  import Service from '../Service.svelte';
  import { logins } from '../services';
  import Account from './Account.svelte';
  import Automatic from './Automatic.svelte';
  import Credits from './Credits.svelte';
  import Profile from './Profile.svelte';
  import Requested from './Requested.svelte';
  import Services from './Services.svelte';
  let { path, me, mine, running, settings, themes, managed, onopen, onback, onmake, ontry, along, onautomation }: {
    path: string[];
    /** Whose they are, by the `id` in the hub. */
    me: string;
    mine: Mine; running: Running; settings: Settings; themes: Themes; managed: boolean;
    onopen: (path: string[]) => void; onback: () => void;
    /** Sets up a kind of card on the page itself. */
    onmake?: (kind: Kind) => void;
    /** Picks what everything is made of on the page itself. */
    ontry?: (what?: 'words') => void;
    /** Which automation is open on the page, and what opens one there. */
    along?: string; onautomation?: (id: string) => void;
  } = $props();
  const tab = $derived(yours.find(({ id }) => id === path[0])!), in1 = $derived(path[1]);
  const into = (id: string) => onopen([...path, id]);
  const who = $derived(path[0] === 'account' ? running.people.one(in1) : undefined), service = $derived(path[0] === 'services' ? logins.find(({ id }) => id === in1) : undefined);
</script>

{#snippet history()}<Cell icon="download" label="Bring everything over again" onclick={() => (asker.now = { title: `Bring everything over again?`, message: 'Coast looks through all of it once more. What is already here stays as it is.', yes: 'Start', run: () => {} })} />{/snippet}

{#if path[2] === 'jellyfin' && who}<Jellyfin values={mine.jellyfin(who.id)} hours={mine.hours(who.id)} instead={mine.homeHours(who, running.people.one(me)) && 'Your own hours count for everyone in your home.'} />
{:else if who}<Profile {who} {mine} {running} {onback} onjellyfin={() => into('jellyfin')} />
{:else if service}<Service {service} on={!!mine.logins[service.id]} {settings} more={service.groups.length ? history : undefined} onchange={(on) => { mine.logins[service.id] = on; }} />
{:else if in1 === 'mix'}<Stack>{#each tab.groups.filter(({ id }) => id.startsWith('mix')) as { id } (id)}<Lines of={id} {settings} {managed} />{/each}</Stack>
{:else if in1 && kinds.some(({ id }) => id === in1)}<Where kind={in1 as Kind} />
{:else if in1 === 'material'}<Stack><Grid label="Themes" themes={themes.all} value={themes.now?.id} art={grounds.find(({ value }) => value === 'warm')!.art} onpick={themes.pick} add="New" onadd={themes.add} /><Tuning {themes} /><Sharing {themes} /></Stack>
{:else if in1 === 'said'}<Said {settings} />
{:else if in1 === 'credits'}<Credits />
{:else if path[0] === 'account'}<Account {me} {mine} {running} {settings} {managed} onopen={(id) => into(id === 'new' ? running.people.born(running.people.one(me)!) : id)} />
{:else if path[0] === 'requests'}<Requested {me} {running} />
{:else if path[0] === 'automations'}<Automatic {me} {running} {along} onopen={onautomation} />
{:else if path[0] === 'services'}<Services {mine} {settings} onopen={into} />
{:else}
  <Stack>
    {#each tab.groups.filter(({ id }) => !id.startsWith('mix')) as { id } (id)}
      {#if id === 'material'}<Cells title="Material"><Cell icon="layers" label="Theme" value={themes.now?.name ?? 'Your own'} opens onclick={() => (ontry ? ontry() : into('material'))} /></Cells>
      {:else if id === 'said'}{#if !managed}<Cells title="Subtitles"><Cell icon="subtitles" label="How they look" value={`${settings.now['said-size']}%`} opens onclick={() => (ontry ? ontry('words') : into('said'))} /></Cells>{/if}
      {:else}<Lines of={id} {settings} {managed}>
        {#if id === 'links'}
          {#each mine.links as one (one.id)}
            {#snippet menu()}<Cell icon="copy" label="Copy the link" /><Cell icon="trash" label="Stop sharing" danger onclick={() => { mine.links = mine.links.filter(({ id }) => id !== one.id); }} />{/snippet}
            <Cell art={one.art} label={one.title} line={one.until} {menu} />
          {/each}
        {:else if id === 'cards'}{#each kinds as { id, label } (id)}<Cell icon={signs[id]} {label} opens disabled={!settings.now.badges} onclick={() => (onmake ? onmake(id) : into(id))} />{/each}
        {:else if id === 'season'}<Cell icon="sliders" label="Your own mix" value={settings.now.mix ? 'On' : 'Off'} opens disabled={!settings.now.weather} onclick={() => into('mix')} />{/if}
      </Lines>{/if}
    {/each}
  </Stack>
{/if}
