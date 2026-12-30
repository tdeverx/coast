<!-- Light or dark, and the theme: the two there are beside each other, each three rounds made of it, and one press takes it. -->
<script lang="ts">
  import { Segmented, Stack, Themes as Grid } from 'coastal';
  import { modes, type Mode } from '../themes';
  import type { Themes } from '../themes.svelte';
  let { themes, art }: {
    themes: Themes;
    /** The picture that shows through the rounds. */
    art: string;
  } = $props();
</script>

<Stack>
  <Segmented label="Light or dark" options={[...modes]} bind:value={() => themes.mode as string, (to) => { themes.mode = to as Mode; }} />
  <Grid label="Themes" themes={themes.shown} value={themes.now.id} {art} onpick={themes.pick} />
</Stack>
