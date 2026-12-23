<!-- Your habits, as pictures you remember rather than numbers you do not. -->
<script lang="ts">
  import Shell from '../parts/Shell.svelte'; import Me from '../parts/Me.svelte'; import WeekWeave from '../parts/WeekWeave.svelte'; import Group from '../parts/Group.svelte'; import Asks from '../parts/Asks.svelte'; import Plate from '../../shared/Plate.svelte'; import Face from '../../../system/Face.svelte'; import SegmentedControl from '../../../components/SegmentedControl.svelte'; import WithNav from '../parts/WithNav.svelte';
  import { useHub } from '../system/hub.svelte'; import { people, wide } from '../../shared/data'; const hub = useHub();
  const hours = [0, 0, 0, 0, 0, 0, 0, .1, .15, 0, 0, 0, .2, .1, 0, 0, .1, .25, .3, .55, .95, 1, .7, .3];
  const mix = [['Watch', 62, 'saltglass'], ['Play', 21, 'emberline'], ['Listen', 10, 'hollow-tide'], ['Read', 7, 'paper-astronomers']] as const;
  const together = [['mira', 91], ['ana', 88], ['devi', 84]] as const;
</script>
<Shell label="Your week"><WithNav>{#snippet children(nav)}
  <Me />{#if hub.asks.length || hub.answered}<Asks max={1} compact />{/if}
  <Group i={1}><WeekWeave tallness={248} /></Group>
  <Group title="What it was" i={2}><div class="mix">{#each mix as [name, share, art]}<span style:flex={share} style:background-image={`url(${wide(art)})`}><b>{share > 9 ? name : ''}</b></span>{/each}</div></Group>
  <Group title="When you start" i={3}><Plate><div class="day"><div class="hours">{#each hours as h, i}<i class:hot={h > .8} style:height={`${8 + h * 92}%`}></i>{/each}</div><div class="axis nums"><span>Midnight</span><span>Noon</span><b>9 PM</b></div></div></Plate></Group>
  <Group title="Closest taste" i={4}><div class="near">{#each together as [id, pct]}<Plate label={`${people[id].name}, ${pct}%`} onclick={e => nav.go({ kind: 'friend', id }, e)}><div><Face person={people[id]} size={56} dot={false} /><strong class="nums">{pct}%</strong><span>{people[id].name}</span></div></Plate>{/each}</div></Group>
{/snippet}</WithNav></Shell>
<style>
  .mix { display: flex; gap: 3px; height: 72px; } .mix span { position: relative; border-radius: 10px; background-size: cover; background-position: center; box-shadow: var(--art-edge); min-width: 20px; overflow: hidden; } .mix span:first-child { border-radius: 18px 10px 10px 18px; } .mix span:last-child { border-radius: 10px 18px 18px 10px; } .mix b { position: absolute; left: 10px; bottom: 8px; font: 750 12px/16px var(--font-sans); text-shadow: 0 1px 6px rgb(0 0 0 / .8); }
  .day { padding: 14px 16px 10px; } .hours { display: grid; grid-template-columns: repeat(24, 1fr); gap: 4px; align-items: end; height: 56px; } .hours i { border-radius: 3px; background: rgb(255 255 255 / .28); } .hours .hot { background: #fff; } .axis { display: grid; grid-template-columns: 50% 34% 16%; margin-top: 6px; font: var(--detail); color: var(--quiet-ink); } .axis b { color: #fff; font-weight: 750; white-space: nowrap; }
  .near { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; } .near div { display: grid; justify-items: center; padding: 14px 8px 12px; } .near strong { font: 850 16px/20px var(--font-sans); margin-top: 8px; } .near span { font: var(--detail); }
</style>
