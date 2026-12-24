<!-- The page changes Taylor liked, each with the feel it had where it was liked. Same sidebar, so only the motion differs. -->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import Shell from '../parts/Shell.svelte'; import Me from '../parts/Me.svelte'; import Group from '../parts/Group.svelte'; import PersonRow from '../parts/PersonRow.svelte'; import NextUp from '../parts/NextUp.svelte'; import Mini from '../parts/MiniWeek.svelte'; import Rows from '../parts/Rows.svelte'; import WithNav from '../parts/WithNav.svelte'; import Plate from '../../shared/Plate.svelte'; import Button from '../../../components/Button.svelte';
  import { useHub } from '../system/hub.svelte'; import { makeMoves, setMoves, type Feel, type Moves } from '../../../system/feel';
  const hub = useHub();
  const all: { id: string; name: string; from: string; feel: Feel }[] = [
    { id: 'carry', name: 'Carry the art', from: 'Drift', feel: { response: .5, bounce: .22, travel: 18, step: 30, page: 'zoom' } },
    { id: 'push', name: 'Push', from: 'Week', feel: { response: .52, bounce: .12, travel: 16, step: 44, page: 'push' } },
    { id: 'quick', name: 'Refocus, quick', from: 'Search', feel: { response: .34, bounce: .08, travel: 10, step: 20, page: 'focus' } },
    { id: 'medium', name: 'Refocus, medium', from: 'Page changes', feel: { response: .48, bounce: .14, travel: 16, step: 30, page: 'focus' } },
    { id: 'slow', name: 'Refocus, slow', from: 'Quiet', feel: { response: .6, bounce: 0, travel: 12, step: 90, page: 'focus' } }
  ];
  const made = Object.fromEntries(all.map(a => [a.id, makeMoves(a.feel)])) as Record<string, Moves>;
  let now = $state('carry'), out = $state<string[]>([]);
  const left = $derived(all.filter(a => !out.includes(a.id)));
  // Everything inside asks for its motion when it moves, so switching takes effect at once.
  const live = new Proxy({} as Moves, { get: (_, k) => made[now][k as keyof Moves] });
  setMoves(() => live);
  let timer: ReturnType<typeof setTimeout>; const stop = () => clearTimeout(timer); onDestroy(stop);
  const nav = () => hub.nav.right!;
  const enter = () => { const host = document.querySelector('.shell[data-side=right] [data-art-host]'); nav().go({ kind: 'title', id: 'saltglass' }, host ? { currentTarget: host } as unknown as Event : undefined); };
  const step = () => nav().page ? nav().home() : enter();
  function play(id: string) { stop(); now = id; if (!hub.right) hub.right = true; step(); timer = setTimeout(step, made[id].duration + 700); }
  function drop(id: string) { out = [...out, id]; if (now === id) now = left[0].id; }
</script>
<svelte:window onpointerdown={e => { if (!(e.target as HTMLElement).closest('.choices')) stop(); }} />
<div class="feel" style={made[now].css}>
  <Shell label="Page changes"><WithNav>{#snippet children(nav)}
    <Me />
    <Group i={1}><NextUp /></Group>
    <Group title="Friends" i={2}>{#each hub.friends.slice(0, 4) as person (person.id)}<PersonRow {person} />{/each}</Group>
    <Group title="Your week" i={3}><Mini /></Group>
    <Group i={4}><Rows rows={[{ label: 'Coming up', icon: 'calendar', note: 'Kestrel Station, 9 PM', onclick: e => nav.go({ kind: 'soon' }, e) }, { label: 'Requests', icon: 'request', note: '1 ready', onclick: e => nav.go({ kind: 'requests' }, e) }]} /></Group>
  {/snippet}</WithNav></Shell>
  <div class="choices" role="group" aria-label="Page changes">
    {#each left as a (a.id)}<div class="pick" class:on={now === a.id}><Plate label={`Play ${a.name}`} onclick={() => play(a.id)}><div class="line"><span class="two"><strong>{a.name}</strong><span>{left.length === 1 ? 'Your pick' : `From ${a.from}`}</span></span>{#if left.length > 1}<Button actionSize="small" iconShape="circle" contentSpec={{ icon: 'close', label: `Cross out ${a.name}` }} onclick={() => drop(a.id)} />{/if}</div></Plate></div>{/each}
    {#if out.length}<div class="again"><Button actionSize="small" contentSpec={{ text: 'Bring them back', icon: 'refresh' }} onclick={() => out = []} /></div>{/if}
  </div>
</div>
<style>
  .feel { display: contents; }
  .choices { position: fixed; z-index: 21; right: calc(var(--hub-width) + 24px); bottom: calc(24px + var(--review, 0px)); width: 264px; display: grid; gap: 8px; color: #fff; }
  .line { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 56px; padding: 8px 12px 8px 16px; box-sizing: border-box; }
  .pick { border-radius: 20px; background: rgb(4 6 12 / .55); backdrop-filter: blur(18px) saturate(1.3); box-shadow: 0 0 0 0 #fff; transition: box-shadow var(--move); } .on { box-shadow: 0 0 0 2px #fff; }
  .again { justify-self: end; }
  @media (max-width: 767px) { .choices { right: 0; left: 0; width: auto; display: flex; align-items: center; overflow-x: auto; scrollbar-width: none; padding: 16px; bottom: var(--review, 0px); background: linear-gradient(transparent, rgb(0 0 0 / .8) 40%); } .pick { flex: none; width: 204px; } .again { flex: none; } }
</style>
