<!-- Left: where you go. Today's Browse sidebar, grown up. -->
<script lang="ts">
  import Shell from '../parts/Shell.svelte'; import Group from '../parts/Group.svelte'; import Rows from '../parts/Rows.svelte'; import SegmentedControl from '../../../components/SegmentedControl.svelte'; import Count from '../../../system/Count.svelte'; import Card from '../parts/Card.svelte'; import Strip from '../parts/Strip.svelte'; import Button from '../../../components/Button.svelte';
  import { useHub, useNav, Nav } from '../system/hub.svelte'; import { next, recent } from '../../shared/data';
  const hub = useHub();
  const go = (place: string) => () => { hub.place = place; if (innerWidth < 768) hub.left = false; };
  const media = [{ value: 'watch', label: 'Watch' }, { value: 'listen', label: 'Listen' }, { value: 'read', label: 'Read' }, { value: 'play', label: 'Play' }];
  const kinds = { watch: ['saltglass', 'kestrel-station', 'low-sun', 'night-ferry'], listen: ['hollow-tide', 'low-sun', 'winterkeep'], read: ['paper-astronomers', 'glasshouse-nine', 'understory'], play: ['emberline', 'parallax-motel', 'winterkeep'] } as const;
</script>
{#snippet ready()}<Count value={2} />{/snippet}
<Shell side="left" label="Places">
  <header class="group-head head"><h1>Places</h1><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'close', label: 'Close places' }} onclick={() => hub.left = false} /></header>
  <SegmentedControl label="Medium" options={media} value={hub.medium} onchange={v => hub.medium = v as typeof hub.medium} />
  <Group i={0}><Rows rows={(['For You', 'Library', 'Discover', 'Search'] as const).map(label => ({ label, icon: ({ 'For You': 'sparkle', Library: 'library', Discover: 'discover', Search: 'search' } as const)[label], current: hub.place === label, onclick: go(label) }))} /></Group>
  <Group title="Pick up" i={1}>{#key hub.medium}<Strip>{#each kinds[hub.medium] as id, i}<Card {id} shape={hub.medium === 'listen' ? 'square' : hub.medium === 'read' ? 'poster' : 'wide'} progress={.7 - i * .2} />{/each}</Strip>{/key}</Group>
  <Group title="Yours" i={2}><Rows rows={[{ label: 'Later', icon: 'bookmark', note: '12', current: hub.place === 'Later', onclick: go('Later') }, { label: 'Lists', icon: 'list', note: '5', current: hub.place === 'Lists', onclick: go('Lists') }, { label: 'Recently added', icon: 'history', note: '8 new', current: hub.place === 'Recently added', onclick: go('Recently added') }, { label: 'Requests', icon: 'request', end: ready, current: hub.place === 'Requests', onclick: go('Requests') }, { label: 'Upcoming', icon: 'calendar', note: 'Tonight', current: hub.place === 'Upcoming', onclick: go('Upcoming') }]} /></Group>
</Shell>
<style>h1 { font: var(--page-title); } .head { min-height: 40px; }</style>
