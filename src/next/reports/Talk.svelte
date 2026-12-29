<!-- What was said about a report, and the line to say more. Everyone who has it and whoever looks after it write here. -->
<script lang="ts">
  import { Bubble, Group, Stack, Write, type ChatLine, type Who } from 'coastal';
  import type { ReportLine } from '#lib/reports/model.js';
  let { lines, you, hint, onsend }: { lines: ReportLine[]; /** For the picture beside what you said. */ you?: Who; hint: string; onsend: (text: string) => Promise<boolean> } = $props();
  const all = $derived(lines.map(({ id, text, mine, from }): ChatLine => ({ id, text, from: mine ? undefined : { name: from?.name ?? 'Somebody', art: from?.avatar ?? undefined } })));
</script>

<Stack>
  {#if all.length}<Group down>{#each all as line (line.id)}<Bubble {line} {you} />{/each}</Group>{/if}
  <Write {hint} {onsend} />
</Stack>
