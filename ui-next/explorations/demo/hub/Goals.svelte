<!-- What you are close to, alone and together, as ordinary rows. -->
<script lang="ts">
  import Plate from '../../shared/Plate.svelte'; import Badge from '../../charts/kit/Badge.svelte'; import Faces from '../../../system/Faces.svelte'; import Icon from '../../../components/internal/Icon.svelte'; import Group from '../../sidebar/parts/Group.svelte'; import { people, tall } from '../../shared/data'; import { race, solo, trophies } from '../../shared/trophies';
  let { only }: { only?: 'near' } = $props();
  const near = trophies.filter(t => t.at && t.at < t.of).sort((a, b) => b.at / b.of - a.at / a.of), left = (a: number, b: number) => b - a === 1 ? 'One to go' : `${b - a} to go`;
</script>
{#snippet row(t: { name: string; art: string; shape: (typeof solo)[number]['shape'] | (typeof trophies)[number]['shape']; at: number; of: number })}<Plate art={t.art} strength={.7}><div class="row"><Badge art={tall(t.art)} shape={t.shape} progress={t.at / t.of} size="44px" /><span class="two"><strong>{t.name}</strong><span>{left(t.at, t.of)}</span></span><b class="nums">{t.at}<small>/{t.of}</small></b></div></Plate>{/snippet}
{#if only}{@render row(near[0])}{:else}
<Group title="Nearly yours"><div class="stack">{#each near as t (t.id)}{@render row(t)}{/each}</div></Group>
<Group title="Together" i={1}><Plate art={race.art} strength={.8}><div class="row"><i class="cup"><Icon name="trophy" /></i><span class="two"><strong>{race.name}</strong><span>{race.left} left, you’re second</span></span><Faces list={race.people.filter(p => p[0] !== 'morgan').map(p => people[p[0]])} size={28} /></div></Plate></Group>
<Group title="In progress" i={2}><div class="stack">{#each solo as s (s.name)}{@render row(s)}{/each}</div></Group>{/if}
<style>.stack { display: grid; gap: var(--hub-gap); } .row { display: flex; align-items: center; gap: 12px; height: 64px; padding-inline: 10px 16px; } .two { flex: 1; text-shadow: 0 1px 6px rgb(0 0 0 / .5); } b { font: 850 18px/22px var(--font-sans); letter-spacing: -.02em; text-shadow: 0 1px 6px rgb(0 0 0 / .6); } small { font-size: 12px; opacity: .75; } .cup { display: grid; place-items: center; width: 44px; flex: none; } .cup :global(svg) { width: 24px; height: 24px; }</style>
