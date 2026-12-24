<script lang="ts">
  import Thread from '../takes/Thread.svelte'; import Rail from '../takes/Rail.svelte'; import Shelves from '../takes/Shelves.svelte'; import Works from './Works.svelte'; import Strands from '../takes/Strands.svelte'; import Orbit from '../takes/Orbit.svelte'; import Chapters from '../takes/Chapters.svelte'; import Flow from '../takes/Flow.svelte'; import Stacks from '../takes/Stacks.svelte'; import Board from '../takes/Board.svelte'; import { setVerse, useVerse, type Page } from '../verse.svelte';
  let { page, phone }: { page: Extract<Page, { kind: 'universe' }>; phone: boolean } = $props();
  // svelte-ignore state_referenced_locally
  const mine = page, old = !['thread', 'rail', 'shelves'].includes(mine.take), View = { thread: Thread, rail: Rail, shelves: Shelves, strands: Strands, orbit: Orbit, chapters: Chapters, flow: Flow, stacks: Stacks, board: Board }[mine.take]!; setVerse(useVerse().shared.worlds.get(mine.id)!);
</script>
<View {phone} />{#if old && mine.take !== 'board'}<Works />{/if}
