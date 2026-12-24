<!-- The jobs nobody else will do. Press one and it does it. -->
<script lang="ts">
  import Plate from '../../shared/Plate.svelte'; import Icon, { type IconName } from '../../../components/internal/Icon.svelte'; import { useStage } from '../stage.svelte'; let { wide = false }: { wide?: boolean } = $props(); const stage = useStage(); let copied = $state(false);
  const tiles = $derived<{ name: string; line: string; icon: IconName; bad?: boolean; busy?: boolean; run?: () => void }[]>([
    { name: 'Backup', line: stage.backup === 'running' ? 'Backing up' : stage.backup === 'failed' ? 'Didn’t finish' : 'Last night, 2.1 GB', icon: 'save', bad: stage.backup === 'failed', busy: stage.backup === 'running', run: () => stage.fix('backup') },
    { name: 'Jobs', line: stage.job === 'running' ? 'Trying again' : stage.job === 'failed' ? '1 failed' : 'All done', icon: 'checklist', bad: stage.job === 'failed', busy: stage.job === 'running', run: () => stage.fix('job') },
    { name: 'Invite', line: copied ? 'Copied' : '1 unused', icon: copied ? 'check' : 'ticket', run: () => { copied = true; setTimeout(() => copied = false, 2000); } },
    { name: 'Shared links', line: '2 open, 5 viewers', icon: 'link' }]);
</script>
<div class="tiles" class:wide>{#each tiles as t (t.name)}<Plate label={t.run ? `${t.name}, ${t.line}` : undefined} onclick={t.run}><div class="tile" class:bad={t.bad}><span class="ic" class:busy={t.busy}><Icon name={t.busy ? 'refresh' : t.icon} /></span><strong>{t.name}</strong><span>{t.line}</span></div></Plate>{/each}</div>
<style>.tiles { display: grid; grid-template-columns: 1fr 1fr; gap: var(--hub-gap); } .wide { grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); } .tile { display: grid; padding: 14px; font: var(--detail); } strong { font: var(--title); margin-top: 14px; } .tile > span:last-child { color: var(--quiet-ink); } .bad > span:last-child { color: var(--rating) !important; } .ic { width: 20px; height: 20px; } .ic :global(svg) { width: 20px; height: 20px; } .busy { animation: turn 1.1s linear infinite; } @keyframes turn { to { rotate: 360deg; } } @media (prefers-reduced-motion: reduce) { .busy { animation: none; } }</style>
