<!-- The short version of someone, for the sidebar: what you can already see of them, and the way to all of it. -->
<script lang="ts">
  import { Cell, Cells, Profile, Stack, Switch } from '../../coastal';
  import { person } from './data';
  import type { Does } from './ideas';
  let { name, art, line, does }: { name: string; art?: string; line?: string; does: Does } = $props();
  let follows = $state(false);
  const lead = $derived(name === person.name), its = $derived(lead ? person.roles.map(({ title, as }) => ({ title, line: as })) : (person.with.find((one) => one.name === name)?.titles ?? [person.lead]).map((title) => ({ title, line: String(title.year ?? '') })));
  const here = $derived(its.filter(({ title }) => title.here).slice(0, 6)), away = $derived(its.filter(({ title }) => !title.here).slice(0, 4));
</script>

<Stack>
  <Profile {name} {art} {line} href="#1" />
  {#if here.length}<Cells title="In your library">{#each here as { title, line } (title.id)}<Cell art={title.wide ?? title.tall ?? undefined} label={title.name} {line} onclick={() => does.open(title.id)} />{/each}</Cells>{/if}
  {#if away.length}<Cells title="Not yet">{#each away as { title, line } (title.id)}<Cell art={title.tall ?? undefined} label={title.name} {line} onclick={() => does.open(title.id)} />{/each}</Cells>{/if}
  <Cells label="More"><Cell icon="bell" label="Tell me about new ones"><Switch bind:on={follows} /></Cell><Cell icon="friends" label="Everything they made" opens onclick={() => does.go(1)} /></Cells>
</Stack>
