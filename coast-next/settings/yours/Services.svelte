<!-- The accounts you have elsewhere, and what to do when one says something else than Coast. -->
<script lang="ts">
  import { Cell, Cells, Rows, Stack, type NoteContent } from '../../../coastal';
  import type { Settings } from '../list.svelte';
  import Lines from '../Lines.svelte';
  import type { Mine } from '../mine.svelte';
  import { logins } from '../services';
  let { mine, settings, onopen }: { mine: Mine; settings: Settings; onopen: (id: string) => void } = $props();
  const drop = (id: string) => { mine.differs = mine.differs.filter((one) => one.id !== id); };
  const notes = $derived<NoteContent[]>(mine.differs.map(({ id, title, art, here, there, on }) => ({ id, title, art, line: `Coast: ${here}. ${on}: ${there}`, actions: [{ text: `Keep what Coast says`, icon: 'check', main: true, run: () => drop(id) }, { text: on, run: () => drop(id) }] })));
</script>

<Stack>
  <Cells title="Your accounts">{#each logins as one (one.id)}<Cell icon={one.icon} label={one.name} line={one.for} value={mine.logins[one.id] ? 'Connected' : undefined} opens onclick={() => onopen(one.id)} />{/each}</Cells>
  <Lines of="differs" {settings} />
  <Rows label="What they do not agree on" {notes} />
</Stack>
