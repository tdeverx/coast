<!-- What is playing on the whole screen, with what a film can be set to and what comes after it. Goes in the stage layer, while `playback.there`. -->
<script lang="ts">
  import { Button, Card, Cell, Cells, FullPlayer, screen, Section } from '../../coastal';
  import type { Playback } from './playback.svelte';
  let { playback, covered = false, quiet = false, under = 0, volume = $bindable(70), pill = false, controls = $bindable(false), stands = $bindable(0), corners = $bindable(0) }: {
    playback: Playback;
    /** Something else has the screen for a moment, like the hub. */
    covered?: boolean;
    /** Someone is busy with something over it, like writing to friends. */
    quiet?: boolean;
    /** How high what is said over it stands, in px. */
    under?: number;
    volume?: number;
    /** Whether its controls are there, and how high they stand. */
    controls?: boolean; stands?: number; corners?: number;
    /** The controls in one pill of glass, a take next to the bar along the foot. */
    pill?: boolean;
  } = $props();
  const now = $derived(playback.last), song = $derived(now.kind === 'song');
</script>

{#snippet pick(all: string[], now: string, set: (to: string) => void)}{#each all as one (one)}<Cell label={one} pressed={one === now} one onclick={() => set(one)} />{/each}{/snippet}
{#snippet subtitles()}{@render pick(['Off', 'English', 'Norwegian', 'French'], playback.subtitles, (to) => (playback.subtitles = to))}{/snippet}
{#snippet quality()}{@render pick(['Original', '4K', '1080p', '720p'], playback.quality, (to) => (playback.quality = to))}{/snippet}
{#snippet sound()}{@render pick(['English', 'Norwegian', 'Commentary'], playback.sound, (to) => (playback.sound = to))}{/snippet}
{#snippet set()}
  <Cell label="Quality" icon="hd" value={playback.quality} opens menu={quality} />
  <Cell label="Sound" icon="volume" value={playback.sound} opens menu={sound} />
{/snippet}
{#snippet sets()}
  {#if screen.phone}<Cells material="fill"><Cell label="Subtitles" icon="subtitles" value={playback.subtitles} opens menu={subtitles} />{@render set()}</Cells>
  {:else}<Cells title="Subtitles" material="fill">{@render subtitles()}</Cells><Cells title="Sound" material="fill">{@render sound()}</Cells><Cells title="Quality" material="fill">{@render quality()}</Cells>{/if}
{/snippet}
{#snippet tools()}
  <Button bare material="none" icon="subtitles" label="Subtitles" menu={subtitles} />
  <Button bare material="none" icon="settings05" label="Quality and sound" menu={set} />
{/snippet}
{#snippet list()}
  <Section title={playback.among!.title}>{#each playback.among!.list as { id, art, title, line, short } (id)}<Card shape={song ? 'square' : 'wide'} caption {art} name={short?.name ?? title} line={id === now.id ? 'Playing' : short?.line ?? line} onclick={() => playback.pick(id)} />{/each}</Section>
{/snippet}

<FullPlayer playing={now} open={playback.whole} {covered} {quiet} host={playback.host} words={playback.words} {under} bind:volume={() => (screen.phone ? undefined : volume), (to) => (volume = to ?? 0)} bind:muted={playback.muted}
  onclose={playback.leave} ongone={() => (playback.there = false)} onplay={playback.flip} onstop={playback.stop} onseek={playback.seek} onback={playback.back} onskip={playback.skip}
  pages={pill ? [...(song ? [] : [{ id: 'set', icon: 'subtitles' as const, label: 'Subtitles, sound and quality', content: sets }]), ...(playback.among ? [{ id: 'list', icon: 'list' as const, label: song ? 'Up next' : 'Episodes', content: list }] : [])] : undefined}
  tools={song ? undefined : tools} more={playback.among ? { label: song ? 'Up next' : 'Episodes', content: list } : undefined} bind:controls bind:stands bind:corners />
