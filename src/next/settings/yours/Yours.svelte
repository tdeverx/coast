<!-- Everything of your own, by where you are in it. It stands in the sidebar, but it knows nothing of that: it is only lines, one group under the other. -->
<script lang="ts">
  import { Cell, Stack } from 'coastal';
  import type { SessionUser } from '#lib/server/auth/index.js';
  import { kinds, signs, type Kind } from '../../card/badges';
  import Where from '../../card/Where.svelte';
  import Lines from '../Lines.svelte';
  import { yours } from '../list';
  import type { Yours } from '../yours.svelte';
  import Account from './Account.svelte';
  import Mine from '../../automations/Mine.svelte';
  import Credits from './Credits.svelte';
  import Profile from './Profile.svelte';
  import Links from './Links.svelte';
  import Services from './Services.svelte';
  import Theme from './Theme.svelte';
  import type { Themes } from '../themes.svelte';
  let { path, user, settings, themes, managed, onopen }: {
    path: string[];
    /** Whose they are. */
    user: SessionUser;
    settings: Yours; themes: Themes; managed: boolean;
    onopen: (path: string[]) => void;
  } = $props();
  const tab = $derived(yours.find(({ id }) => id === path[0])), in1 = $derived(path[1]);
  const into = (id: string) => onopen([...path, id]);
  /** What shows through a theme's rounds: the largest picture of the page beside it, so a theme is seen on what someone was looking at. Coast's own mark where there is none. */
  const seen = () => [...document.querySelectorAll<HTMLImageElement>('[data-layer="content"] img')].filter((one) => one.currentSrc && one.naturalWidth >= 300).sort((a, b) => b.naturalWidth - a.naturalWidth)[0]?.currentSrc ?? '/coast-mark.png';
  const one = (id: string) => yours.flatMap(({ groups }) => groups).flatMap(({ settings }) => settings).find((setting) => setting.id === id)!;
  /** One that is not there for this account holds nothing back. */
  const on = (id: string) => !settings.of([one(id)]).length || !!settings.value(one(id));
</script>

{#if path[0] === 'account' && in1 === 'credits'}<Credits />
{:else if path[0] === 'account' && in1}{#key in1}<Profile path={path.slice(1)} {user} onopen={into} onback={() => onopen(['account'])} />{/key}
{:else if path[0] === 'account'}<Account {settings} {user} {managed} onopen={into} />
{:else if path[0] === 'requests'}<Mine />
{:else if path[0] === 'services'}<Services {settings} path={path.slice(1)} onopen={into} />
{:else if tab && in1 === 'theme'}<Theme {themes} art={seen()} path={path.slice(2)} onopen={into} />
{:else if tab && in1 === 'mix'}<Stack>{#each tab.groups.filter(({ id }) => id.startsWith('mix')) as { id } (id)}<Lines of={id} {settings} />{/each}</Stack>
{:else if in1 && kinds.some(({ id }) => id === in1)}<Where kind={in1 as Kind} />
{:else if tab}
  <Stack>
    {#each tab.groups.filter(({ id }) => !id.startsWith('mix')) as { id } (id)}
      <Lines of={id} {settings} always={id === 'cards' || id === 'theme'}>
        {#if id === 'theme'}<Cell icon="layers" label="Theme" value={themes.now?.name ?? 'Your own'} opens onclick={() => into('theme')} />
        {:else if id === 'links'}<Links disabled={!on('sharing')} />
        {:else if id === 'cards'}{#each kinds as { id: kind, label } (kind)}<Cell icon={signs[kind]} {label} opens disabled={!on('badges')} onclick={() => into(kind)} />{/each}
        {:else if id === 'season'}<Cell icon="sliders" label="Your own mix" value={on('mix') ? 'On' : 'Off'} opens disabled={!on('weather')} onclick={() => into('mix')} />{/if}
      </Lines>
    {/each}
  </Stack>
{/if}
