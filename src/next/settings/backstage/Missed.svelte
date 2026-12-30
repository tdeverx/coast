<!-- What members want to watch, hear or play next that they can't get here, each with whether they asked for it. Only of those who let admins see it. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Cell, Cells, Stack } from 'coastal';
  import type { adminDemand } from '#lib/collection/demand.server.js';
  import { api } from '#lib/ui/client.js';
  import { told } from '../../notes/told';
  import { iconOf, sayOf } from './missed';
  import { Reading } from './reading.svelte';
  import Until from './Until.svelte';
  type Page = Awaited<ReturnType<typeof adminDemand>>;
  type Person = Page['users'][number];
  const first = new Reading<Page>('admin/demand');
  $effect(() => untrack(() => void first.load()));
  /** What was asked for since: more people, and more of one of them. */
  let others = $state.raw<Person[]>([]), further = $state.raw<Record<string, Person['items']>>({}), people = $state(1), busy = $state<string>();
  const pages: Record<string, number> = $state({}), all = $derived([...(first.now?.users ?? []), ...others]);
  const get = async (id: string, path: string, then: (page: Page) => void) => {
    if (busy) return;
    busy = id;
    try { then(await api<Page>(`admin/demand?${path}`, undefined, 'GET')); } catch (cause) { told.failed('The rest', cause); } finally { busy = undefined; }
  };
  const more = () => get('people', `page=${people + 1}`, ({ users }) => { people++; others = [...others, ...users.filter(({ userId }) => !all.some((one) => one.userId === userId))]; });
  const on = ({ userId }: Person) => get(userId, `userId=${userId}&itemsPage=${(pages[userId] ?? 1) + 1}`, ({ users: [one] }) => { pages[userId] = (pages[userId] ?? 1) + 1; further = { ...further, [userId]: [...(further[userId] ?? []), ...(one?.items ?? [])] }; });
</script>

<Until stage={first.stage} what="What members miss" again={() => void first.load()}>
  <Stack>
    {#each all as person (person.userId)}{@const items = [...person.items, ...(further[person.userId] ?? [])]}
      <Cells title={person.username}>
        {#each items as item (item.neededWorkId)}<Cell icon={iconOf(item)} label={item.neededTitle} line={sayOf(item)} href={item.href} />{/each}
        {#if (pages[person.userId] ?? 1) < person.pages}<Cell icon="down" label="Show more" busy={busy === person.userId} onclick={() => void on(person)} />{/if}
      </Cells>
    {:else}<Cells label="What members miss"><Cell icon="moon" label="Nothing" line="Everyone who shares it has what they want" /></Cells>{/each}
    {#if people < (first.now?.pages ?? 1)}<Cells label="More people"><Cell icon="down" label="Show more people" busy={busy === 'people'} onclick={() => void more()} /></Cells>{/if}
  </Stack>
</Until>
