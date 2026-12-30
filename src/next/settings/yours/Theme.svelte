<!-- Light or dark, and the theme: the ready ones and your own as a grid, each three rounds made of it, and one press takes it. What one of your own is made of is one step further in, all three materials laid open. A ready one stays as it is, and New theme makes one of your own from it. -->
<script lang="ts">
  import { Cell, Cells, Field, Picker, Segmented, Slider, Stack, Themes as Grid, type Finish } from 'coastal';
  import { extras, plain } from 'coastal/plain';
  import { colours, said } from '../colours';
  import { slots } from '../slots';
  import { longest, modes, type Mode } from '../themes';
  import type { Themes } from '../themes.svelte';
  let { themes, art, path, onopen }: {
    themes: Themes;
    /** The picture that shows through the rounds. */
    art: string;
    /** Where in it you are: nothing, or `materials`. */
    path: string[]; onopen: (id: string) => void;
  } = $props();
  const all = $derived(colours());
  const muchOf = (finish: Finish) => (finish.kind === 'glass' ? finish.amount : finish.opacity);
  let copied = $state(false), asks = $state(false), wrong = $state(false), line = $state('');
  const copy = async () => { if (themes.now && await themes.copy(themes.now)) { copied = true; setTimeout(() => (copied = false), 1600); } };
  const take = (words: string) => { wrong = !themes.paste(words); if (!wrong) { asks = false; line = ''; } };
  const paste = async () => { try { if (themes.paste(await navigator.clipboard.readText())) return; } catch { /* asked for by hand below */ } asks = !asks; wrong = false; };
</script>

{#if path[0] === 'materials'}
  <Stack>
    {#each slots as slot (slot.id)}
      {@const now = themes.theme[slot.id]}
      <Cells title={slot.label} message={slot.line}>
        <Picker icon="layers" label="Material" options={[{ value: 'glass', label: `${slot.glass} glass` }, { value: 'plain', label: 'Plain' }]} bind:value={() => now.kind as string, (to) => themes.set(slot.id, { kind: to as Finish['kind'] })} />
        <Picker icon="sparkle" label="Colour" options={all} bind:value={() => now.tint as string, (to) => themes.set(slot.id, { tint: to as Finish['tint'] })} />
        <Cell icon="sparkle" label="Tint" value={`${muchOf(now)}%`}><Slider value={muchOf(now)} onchange={(to) => themes.set(slot.id, now.kind === 'glass' ? { amount: Math.round(to) } : { opacity: Math.round(to) })} /></Cell>
        {#if now.kind === 'plain'}<Cell icon="eye" label="Blur" value={`${now.blur}`}><Slider max={plain.blur.most} value={now.blur} onchange={(blur) => themes.set(slot.id, { blur })} /></Cell>{/if}
        {#each ['border', 'gradient', 'shadow'] as const as part (part)}<Cell icon="layers" label={said(part)} value={`${now[part]}%`}><Slider max={extras.most} value={now[part]} onchange={(to) => themes.set(slot.id, { [part]: to })} /></Cell>{/each}
      </Cells>
    {/each}
  </Stack>
{:else}
  <Stack>
    <Segmented label="Light or dark" options={[...modes]} bind:value={() => themes.mode as string, (to) => { themes.mode = to as Mode; }} />
    <Grid label="Themes" themes={themes.all} value={themes.now?.id} {art} onpick={themes.pick} />
    {#if themes.mine}<Cells><Cell icon="layers" label="Materials" opens onclick={() => onopen('materials')} /></Cells>{/if}
    <Cells title="This theme" state={wrong ? 'wrong' : undefined} message={wrong ? 'That is not a theme.' : undefined}>
      {#if themes.mine && themes.now}{#key themes.now.id}<Cell icon="file" label="Name"><Field value={themes.now.name} length={longest} ondone={themes.rename} /></Cell>{/key}{/if}
      <Cell icon="plus" label="New theme" onclick={themes.add} />
      <Cell icon={copied ? 'check' : 'copy'} label={copied ? 'Copied' : 'Copy'} disabled={!themes.now} onclick={copy} />
      <Cell icon="download" label="Paste" onclick={paste} />
      {#if asks}<Cell label="Theme"><Field bind:value={line} placeholder="coast-theme:…" onchange={(words) => { if (words.startsWith('coast-theme:') && words.split(':').length >= 5) take(words); }} ondone={take} /></Cell>{/if}
      {#if themes.mine && themes.now}<Cell icon="trash" label="Remove" danger onclick={() => themes.remove(themes.now!)} />{/if}
    </Cells>
  </Stack>
{/if}
