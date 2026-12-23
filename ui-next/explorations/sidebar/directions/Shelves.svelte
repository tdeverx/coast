<!-- Coast's rows, folded small. Each row keeps its own segments and its own kind of card. -->
<script lang="ts">
  import Shell from '../parts/Shell.svelte'; import Me from '../parts/Me.svelte'; import Asks from '../parts/Asks.svelte'; import Group from '../parts/Group.svelte'; import Strip from '../parts/Strip.svelte'; import Card from '../parts/Card.svelte'; import SegmentedControl from '../../../components/SegmentedControl.svelte'; import WithNav from '../parts/WithNav.svelte'; import Face from '../../../system/Face.svelte'; import Plate from '../../shared/Plate.svelte'; import Button from '../../../components/Button.svelte';
  import { useHub } from '../system/hub.svelte'; import { useMoves } from '../../../system/feel'; import { next, recent, soon, requested, titles, people, wide, week } from '../../shared/data';
  const hub = useHub(), moves = useMoves(); let mine = $state('continue'), out = $state('new'), dir = $state(1);
  const segs = { mine: [{ value: 'continue', label: 'Continue' }, { value: 'later', label: 'Later' }, { value: 'asked', label: 'Requests' }], out: [{ value: 'new', label: 'New' }, { value: 'soon', label: 'Soon' }, { value: 'friends', label: 'From friends' }] };
</script>
<Shell label="You"><WithNav>{#snippet children(nav)}
  <Me />
  {#if hub.asks.length || hub.answered}<Asks max={1} />{/if}
  <Group title="Friends" count={hub.online.length} i={1}><Strip gap={14}>{#each hub.friends as p (p.id)}<button class="friend" data-art-host type="button" onclick={e => nav.go({ kind: 'friend', id: p.id }, e)} aria-label={p.name}><span class="disc">{#if p.title}<img data-art src={wide(p.title)} alt="" />{/if}<Face person={p} size={52} ring dim={p.status === 'offline'} /></span><b>{p.name}</b></button>{/each}</Strip></Group>
  <Group i={2}><SegmentedControl label="Yours" options={segs.mine} value={mine} onchange={(v, d) => { mine = v; dir = d; }} />
    {#key mine}<div in:moves.arrive={{ x: 40 * dir, y: 0 }}><Strip>{#if mine === 'continue'}{#each next as n}<Card id={n.title} shape="wide" progress={n.progress} line={n.left} />{/each}{:else if mine === 'later'}{#each ['amber-route', 'glasshouse-nine', 'low-sun', 'understory'] as id}<Card {id} />{/each}{:else}{#each requested as r}<Card id={r.title} badge={r.state} icon={r.step === 3 ? 'checkCircle' : r.step === 2 ? 'download' : 'clock'} />{/each}{/if}</Strip></div>{/key}</Group>
  <Group i={3}><SegmentedControl label="Out there" options={segs.out} value={out} onchange={(v, d) => { out = v; dir = d; }} />
    {#key out}<div in:moves.arrive={{ x: 40 * dir, y: 0 }}><Strip>{#if out === 'new'}{#each recent as id}<Card {id} />{/each}{:else if out === 'soon'}{#each soon as s}<Card id={s.title} shape="wide" badge={s.time} line={s.line} />{/each}{:else}{#each [['understory', 'theo'], ['night-ferry', 'joss'], ['paper-astronomers', 'ana']] as [id, w]}<Card {id} badge={people[w].name} icon="star" />{/each}{/if}</Strip></div>{/key}</Group>
  <Group title="On repeat" i={4}><Strip><Card id="hollow-tide" shape="square" line="Ines Vale" /><Card id="low-sun" shape="square" line="Soundtrack" /><Card id="winterkeep" shape="square" line="Aske Lund" /></Strip></Group>
  <Group title="Your week" i={5}><Strip gap={8}>{#each week as d}<button class="day" type="button" onclick={e => nav.go({ kind: 'week' }, e)} aria-label={d.name}><img src={wide(d.items[0][0])} alt="" /><b>{d.date}</b></button>{/each}</Strip></Group>
{/snippet}</WithNav></Shell>
<style>
  .friend { flex: none; display: grid; justify-items: center; gap: 6px; width: 60px; padding: 0; border: 0; background: none; cursor: pointer; font: var(--detail); scroll-snap-align: start; } .friend b { font: var(--detail); } .disc { position: relative; border-radius: 50%; } .disc > img { display: none; } .friend:hover .disc { scale: 1.06; } .disc { transition: scale var(--move); }
  .day { position: relative; flex: none; width: 60px; height: 60px; border: 0; padding: 0; border-radius: 14px; overflow: hidden; cursor: pointer; background: none; } .day img { width: 100%; height: 100%; object-fit: cover; } .day b { position: absolute; left: 8px; bottom: 6px; font: 850 14px/1 var(--font-sans); text-shadow: 0 1px 6px #000; } .day::after { content: ''; position: absolute; inset: 0; border-radius: inherit; box-shadow: var(--art-edge); }
</style>
