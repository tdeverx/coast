<!-- The settings page in the sidebar: a row for everything there is to set, with what belongs together on one piece of glass. A row says at its end what is set there, where one thing says it. -->
<script module lang="ts">
  /** How many accounts elsewhere were connected the last time, and whose, so that the row says it at once on the way back. */
  let last = $state.raw<{ who: string; on: number }>();
</script>
<script lang="ts">
  import { onMount } from 'svelte';
  import { Cell, Cells, Stack } from 'coastal';
  import { all, parts, yours } from './list';
  import { told } from '../notes/told';
  import { says } from './says';
  import type { Themes } from './themes.svelte';
  import type { Yours } from './yours.svelte';
  import { Accounts } from './yours/accounts.svelte';
  import { safe } from './yours/safety.svelte';
  import { isOn } from './yours/service';
  import { built } from './yours/tabs';
  let { settings, themes, who, onopen }: { settings: Yours; themes: Themes; /** Whose they are. */ who: string; onopen: (tab: string) => void } = $props();
  const accounts = new Accounts();
  onMount(() => {
    // A row whose answer does not come just says nothing: its page says what is wrong.
    if (built('security', settings.account.managed)) void safe.read(who);
    if (built('services', settings.account.managed)) void accounts.read().then(() => { if (accounts.ready) last = { who, on: accounts.all.filter(({ login }) => isOn(login)).length }; });
    return accounts.stop;
  });
  const said = $derived(says({ now: (id) => settings.of(all.filter((one) => one.id === id)).length ? settings.now(id) : undefined, theme: themes.now?.name, twice: safe.view?.twice, connected: last?.who === who ? last.on : undefined }));
  /** Only those with something in them for whoever is in use. */
  const there = (id: string) => { const tab = yours.find((one) => one.id === id)!; return built(id, settings.account.managed) ?? tab.groups.some((group) => settings.of(group.settings).length) ? [tab] : []; };
  const shown = $derived(parts.map(({ name, tabs }) => ({ name, tabs: tabs.flatMap(there) })).filter(({ tabs }) => tabs.length));
  // The server answers this address, not the app, so the browser has to ask for it.
  const classic = () => location.assign('/classic');
  // The browser keeps posters and backdrops so that a page comes back fast. Only the server can tell it to let go of them.
  const forget = async () => {
    const done = await fetch('/api/v1/settings/pictures', { method: 'DELETE' }).then(({ ok }) => ok, () => false);
    if (done) told.say({ icon: 'check', title: 'Saved pictures cleared', line: 'They load afresh from here on' }); else told.failed('Couldn’t clear the saved pictures');
  };
</script>

<Stack>
  {#each shown as { name, tabs } (name)}
    <Cells label={name}>
      {#each tabs as { id, label, icon } (id)}<Cell {icon} {label} value={said[id]} opens onclick={() => onopen(id)} />{/each}
      {#if name === 'More'}<Cell icon="trash" label="Clear saved pictures" onclick={forget} /><Cell icon="left" label="Classic Coast" onclick={classic} />{/if}
    </Cells>
  {/each}
</Stack>
