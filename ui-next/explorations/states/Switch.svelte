<!-- Not part of Coast: which state, which take, and play it again. -->
<script lang="ts">
  import Button from '../../components/Button.svelte'; import SegmentedControl from '../../components/SegmentedControl.svelte'; import { liquidGlass } from '../../components/internal/glass.ts'; import { useCoast } from '../demo/coast.svelte'; import { states, takes, type Demo, type State, type Take } from './states.svelte';
  const d = useCoast() as Demo; const set = (state: State, look: Take) => { d.show(state, look); history.replaceState(null, '', `#${look}-${state}`); };
</script>
<div class="switch"><i use:liquidGlass={{ variant: 'clear' }}></i>
  <div class="states"><SegmentedControl label="State" value={d.state} onchange={v => set(v as State, d.look)} options={states.map(s => ({ value: s.id, label: s.name }))} /></div>
  <div class="takes"><SegmentedControl label="Take" value={d.look} onchange={v => set(d.state, v as Take)} options={takes.map(t => ({ value: t.id, label: t.name }))} />
    {#if d.state === 'loading'}<Button actionSize="small" iconShape="circle" finish="clear" activeMode="action" active={d.held} activeIcon="play" activeLabel="Let it finish" contentSpec={{ icon: 'pause', label: 'Hold it here' }} onclick={() => d.hold()} />{/if}<Button actionSize="small" iconShape="circle" finish="clear" contentSpec={{ icon: 'replay', label: 'Play it again' }} onclick={() => d.show(d.state)} /></div>
</div>
<style>
  .switch { position: fixed; z-index: 90; left: 50%; bottom: 16px; translate: -50% 0; display: flex; align-items: center; gap: 12px; padding: 4px; border-radius: 28px; max-width: calc(100vw - 24px); box-sizing: border-box; } i { position: absolute; inset: 0; border-radius: inherit; background: rgb(12 14 20 / .78); backdrop-filter: blur(12px); } div > div { position: relative; display: flex; align-items: center; gap: 4px; min-width: 0; }
  @media (max-width: 1100px) { .switch { flex-direction: column; gap: 4px; } .states { max-width: 100%; } }
  @media (max-width: 767px) { .switch { width: calc(100vw - 24px); bottom: 12px; } .states { width: 100%; } }
</style>
