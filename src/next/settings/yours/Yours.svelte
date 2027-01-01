<!-- Everything of your own, by where you are in it. It stands in the sidebar, but it knows nothing of that: it is only lines, one group under the other. -->
<script lang="ts">
  import { page } from '$app/state';
  import { Cell, Segmented, Stack } from 'coastal';
  import type { SessionUser } from '#lib/server/auth/index.js';
  import { kinds, kindsOf, signs, type Kind } from '../../card/badges';
  import { canOf } from '../../card/menu/can';
  import Where from '../../card/Where.svelte';
  import Lines from '../Lines.svelte';
  import type { Setting } from '../kinds';
  import { letGoOfPictures } from '../saved';
  import { group, yours } from '../list';
  import { deeper, deeperOf } from '../yours';
  import type { Yours } from '../yours.svelte';
  import { change } from '#lib/ui/client.js';
  import About from './About.svelte';
  import Apps from './Apps.svelte';
  import Credits from './Credits.svelte';
  import Devices from './Devices.svelte';
  import Passkeys from './Passkeys.svelte';
  import Picture from './Picture.svelte';
  import Profile from './Profile.svelte';
  import { homes } from './homes.svelte';
  import Invitation from './Invitation.svelte';
  import Links from './Links.svelte';
  import Closed from './Closed.svelte';
  import Mails from './Mails.svelte';
  import Quality from './Quality.svelte';
  import Security from './Security.svelte';
  import Services from './Services.svelte';
  import Grid from '../../taste/Grid.svelte';
  import List from '../../taste/List.svelte';
  import Theme from './Theme.svelte';
  import type { Themes } from '../themes.svelte';
  import You from './You.svelte';
  let { path, user, settings, themes, managed, onopen, onmake, onsay }: {
    path: string[];
    /** Whose they are. */
    user: SessionUser;
    settings: Yours; themes: Themes; managed: boolean;
    onopen: (path: string[]) => void;
    /** Shows a kind of card while it is set up. Without it only its options are shown. */
    onmake?: (kind: Kind) => void;
    /** Shows how subtitles look while that is set up. */
    onsay?: () => void;
  } = $props();
  const tab = $derived(yours.find(({ id }) => id === path[0])), in1 = $derived(path[1]), last = $derived(path.at(-1)!);
  /** A managed profile has a taste of its own when its home gives it that, and no settings for it. */
  const suggest = $derived(managed && canOf(page.data).suggest);
  const about = $derived(user.settings.profile ?? {});
  /** Coast takes a picture with the words round it, so those go along as they are. */
  const wear = (avatar: string) => change('profile', { action: 'edit', displayName: about.displayName ?? '', bio: about.bio ?? '', avatar });
  const into = (id: string) => onopen([...path, id]);
  /** What shows through a theme's rounds: the largest picture of the page beside it, so a theme is seen on what someone was looking at. Coast's own mark where there is none. */
  const seen = () => [...document.querySelectorAll<HTMLImageElement>('[data-layer="content"] img')].filter((one) => one.currentSrc && one.naturalWidth >= 300).sort((a, b) => b.naturalWidth - a.naturalWidth)[0]?.currentSrc ?? '/coast-mark.png';
  const one = (id: string) => yours.flatMap(({ groups }) => groups).flatMap(({ settings }) => settings).find((setting) => setting.id === id)!;
  /** One that is not there for this account holds nothing back. */
  const on = (id: string) => !settings.of([one(id)]).length || !!settings.value(one(id));
  const parted = group('parts').settings, differs = $derived(settings.of(parted).filter((setting) => settings.value(setting) !== 'same').length);
</script>

{#if path[0] === 'profile' && in1 === 'picture'}<Picture name={about.displayName || user.username} face={about.avatar ?? undefined} pack={path[2]} linked {wear} onopen={into} />
{:else if path[0] === 'profile' && in1}{#key in1}{#if homes.waiting(in1)}<Invitation id={in1} {user} onback={() => onopen(['profile'])} />{:else}<Profile path={path.slice(1)} {user} onopen={into} onback={() => onopen(['profile'])} />{/if}{/key}
{:else if path[0] === 'profile'}<You {settings} {user} {managed} invites={!managed && page.data.capabilities?.social === true && user.role !== 'admin' && !user.adminLocked} onsees={() => onopen(['privacy'])} onopen={into} />
{:else if !managed && path[0] === 'security' && in1 === 'passkeys'}<Passkeys who={user.id} />
{:else if !managed && path[0] === 'security' && in1 === 'devices'}<Devices who={user.id} />
{:else if !managed && path[0] === 'security' && in1 === 'apps'}<Apps who={user.id} {settings} />
{:else if !managed && path[0] === 'security'}<Security who={user.id} {settings} onopen={into} />
{:else if path[0] === 'about' && in1 === 'credits'}<Credits />
{:else if path[0] === 'about'}<About who={user.id} onopen={into} />
{:else if path[0] === 'services'}<Services {settings} path={path.slice(1)} onopen={into} />
{:else if tab && in1 === 'theme'}<Theme {themes} art={seen()} />
{:else if path[0] === 'library' && in1 === 'taste' && (!managed || suggest)}{#if path[2]}<Grid of={path[2]} />{:else}<List onopen={into} />{/if}
{:else if tab && in1 && deeper[last]}<Stack>{#each tab.groups.filter(({ id }) => deeperOf(id) === last) as { id, name } (id)}<Lines of={id} {settings} alone={name === deeper[last]}>{#if id === 'season'}<Cell icon="sliders" label={deeper.mix} value={on('mix') ? 'On' : 'Off'} opens disabled={!on('weather')} onclick={() => into('mix')} />{/if}</Lines>{/each}</Stack>
{:else if in1 && kinds.some(({ id }) => id === in1)}<Where kind={in1 as Kind} />
{:else if tab}
  <Stack>
    {#each tab.groups.filter(({ id }) => !deeperOf(id)) as { id } (id)}
      {#if id === 'emails'}{#if !managed}<Mails {settings} onconfirm={() => onopen(['security'])} />{/if}{:else if id === 'closed'}<Closed who={user.id} />{:else if id === 'hear'}<Segmented label={one('hear').label} options={(one('hear') as Extract<Setting, { kind: 'choice' }>).options} bind:value={() => settings.value(one('hear')) as string, (to) => settings.set(one('hear'), to)} />{:else}
      <Lines of={id} {settings} always={id === 'cards' || id === 'theme' || id === 'saved' || (id === 'taste' && suggest)}>
        {#if id === 'theme'}<Cell icon="layers" label="Theme" value={themes.now.name} opens onclick={() => into('theme')} />
          {#if settings.of(group('season').settings).length}<Cell icon="snow" label={deeper.season} value={on('weather') ? 'On' : 'Off'} opens onclick={() => into('season')} />{/if}
        {:else if id === 'sees'}{#if settings.of(parted).length}<Cell icon="layers" label={deeper.parts} value={differs ? `${differs} differ${differs === 1 ? 's' : ''}` : 'All the same'} opens onclick={() => into('parts')} />{/if}
        {:else if id === 'titles'}<Cell icon="image" label={deeper.grey} value={!on('missing') ? 'Off' : settings.account.settings.monochromeExcept?.length ? 'In places' : 'On'} opens onclick={() => into('grey')} />
        {:else if id === 'saved'}<Cell icon="trash" label="Clear saved pictures" onclick={letGoOfPictures} />
        {:else if id === 'links'}<Links disabled={!on('sharing')} />
        {:else if id === 'cards'}{#each kindsOf(page.data) as { id: kind, label } (kind)}<Cell icon={signs[kind]} {label} opens disabled={!on('badges')} onclick={() => (onmake ? onmake(kind) : into(kind))} />{/each}
        {:else if id === 'words'}{#if onsay}<Cell icon="uppercase" label="Subtitle look" opens onclick={onsay} />{/if}
        {:else if id === 'taste'}{#if managed ? suggest : on('personal')}<Cell icon="heart" label="What you love and hate" opens onclick={() => into('taste')} />{/if}{/if}
      </Lines>{/if}
    {/each}
    {#if path[0] === 'playback' && !managed}<Quality />{/if}
  </Stack>
{/if}
