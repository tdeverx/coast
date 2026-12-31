<!-- Light or dark, and the theme: the two there are beside each other, each three rounds made of it, and one press takes it. Below, what the one in use does, kept for each of the two by itself. -->
<script lang="ts">
  import { Cell, Cells, scheme, Segmented, Stack, Switch, Themes as Grid } from 'coastal';
  import { effects, modes, type Mode } from '../themes';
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
  <Cells title={`In ${themes.now.name}`}>
    {#each effects as { what, icon, label, line } (what)}{@const off = what === 'words' && scheme.now === 'light'}
      <Cell {icon} {label} line={off ? 'Only while Coast is dark' : line} long disabled={off}><Switch {label} bind:on={() => themes.does[what], (on) => themes.turn(what, on)} /></Cell>
    {/each}
  </Cells>
</Stack>
