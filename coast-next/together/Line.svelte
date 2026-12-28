<!-- One comment away from the others it was said among, like on the page of who said it: what it is about and where in it, and under that the message it is everywhere. A press opens it in the sidebar. -->
<script lang="ts">
  import { Bubble, Group, Stack, Text } from '../../coastal';
  import { YOU, faceOf, nameOf, type Said } from './data';
  import { useCompany } from './state.svelte';
  let { one }: { one: Said } = $props();
  const company = useCompany();
</script>

<Stack gap="nest"><Text quiet>{nameOf(one)}, {one.where.toLowerCase()}</Text><Group down gap="gap"><Bubble line={company.line(one)} you={faceOf(YOU)} onclick={() => company.answerTo(one)} /></Group></Stack>
