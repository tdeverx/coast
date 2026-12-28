<!-- More emails Coast could send, by number (`#38` goes to one). Each says when it goes out and whether we think it's worth it. `?only=yes`, `?app=dark`, `?width=mac`, `?group=Newsletters`, `?plain`. -->
<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { Dock, Frame, Page, Section, Segmented, Stack, Text, screen } from '../../coastal';
  import Mail from '../emails/Mail.svelte';
  import { emails, groups, make, type Email, type Verdict } from './emails';

  const start = new URLSearchParams(location.search), plain = start.has('plain'), group = start.get('group');
  let only = $state(start.get('only') ?? 'left'), app = $state(start.get('app') ?? 'light'), width = $state(start.get('width') ?? 'phone');
  const asked = $derived({ day: app === 'light', phone: width === 'phone' || screen.phone });
  const says: Record<Verdict, string> = { picked: 'Picked', yes: 'Worth it', maybe: 'Maybe' };
  const shown = $derived(emails.filter(({ verdict }) => only === 'left' ? verdict !== 'picked' : verdict === only));
  const find = async () => { const asks = emails.find(({ number }) => `#${number}` === location.hash); if (asks && !shown.includes(asks)) only = asks.verdict; await tick(); document.getElementById(location.hash.slice(1))?.scrollIntoView(); };
  onMount(() => { if (location.hash) setTimeout(find, 400); });
</script>

<svelte:window onhashchange={find} />

{#snippet one(email: Email)}<div class="one" id={String(email.number)}><Stack>
  <Stack gap="tight"><Text as="h3" role="title">{email.number}. {email.name}</Text><Text role="read">{email.when}</Text><Text role="read"><b>{says[email.verdict]}.</b> {email.why}</Text></Stack>
  <Mail idea={{ make: () => make(email, asked) }} asked={{ ...asked, letter: email }} />
</Stack></div>{/snippet}
{#snippet content()}<Page>
  {#each groups.filter((name) => (!group || name === group) && shown.some((email) => email.group === name)) as name (name)}
    <Section title={name} list="whole"><div class="wall" data-width={asked.phone ? 'phone' : 'mac'}>{#each shown.filter((email) => email.group === name) as email (email.number)}{@render one(email)}{/each}</div></Section>
  {/each}
</Page>{/snippet}
{#snippet toast()}{#if !plain}<Dock at="bottom" wide><Stack gap="nest" center>
  <Segmented label="Show" options={[{ value: 'left', label: 'Remaining' }, { value: 'yes', label: 'Worth it' }, { value: 'maybe', label: 'Maybe' }, { value: 'picked', label: 'Picked' }]} bind:value={() => only, (to) => { only = to; scrollTo(0, 0); }} />
  <Stack across>
    {#if !screen.phone}<Segmented label="Width" options={[{ value: 'phone', label: 'Phone' }, { value: 'mac', label: 'Mac' }]} bind:value={width} />{/if}
    <Segmented label="Mail app" options={[{ value: 'light', label: 'Light mail app' }, { value: 'dark', label: 'Dark mail app' }]} bind:value={app} />
  </Stack>
</Stack></Dock>{/if}{/snippet}

<Frame {content} {toast} />

<style>
  /* by hand: as wide as the emails themselves are */
  .wall { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 390px), 390px)); gap: var(--space-section); align-items: start; padding-bottom: calc(2 * var(--space-section)); }
  .wall[data-width='mac'] { grid-template-columns: repeat(auto-fill, minmax(min(100%, 720px), 720px)); }
  .one { scroll-margin-top: var(--space-section); }
  @media (max-width: 640px) { .wall[data-width] { grid-template-columns: minmax(0, 1fr); } }
</style>
