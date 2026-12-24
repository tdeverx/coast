<!-- Activity: one evening on one line, opening at now. Up is what you missed, down is what is coming. -->
<script lang="ts">
  import type { Snippet } from 'svelte'; import Plate from '../../shared/Plate.svelte'; import Face from '../../../system/Face.svelte'; import { people } from '../../shared/data'; import { useNav, type Page as Side } from '../../sidebar/system/hub.svelte'; import { useCoast } from '../coast.svelte';
  let { now, friends = false, top = 108, centred = true }: { now?: Snippet; friends?: boolean; top?: number; centred?: boolean } = $props();
  const coast = useCoast(), nav = useNav(); type Item = { at: string; title: string; who?: string; text: string; line: string; go: Side };
  const past: Item[] = [{ at: '5:10', title: 'hollow-tide', text: 'You played Hollow Tide', line: '16 minutes', go: { kind: 'title', id: 'hollow-tide' } }, { at: '6:44', title: 'understory', who: 'theo', text: 'Theo thinks you’d like this', line: 'Understory', go: { kind: 'title', id: 'understory' } }, { at: '8:02', title: 'emberline', who: 'oskar', text: 'Oskar started Emberline', line: 'Still playing', go: { kind: 'friend', id: 'oskar' } }, { at: '8:22', title: 'saltglass', who: 'mira', text: 'Mira loved your rating', line: 'Saltglass, 9 out of 10', go: { kind: 'friend', id: 'mira' } }, { at: '8:40', title: 'winterkeep', text: 'Winterkeep is ready', line: 'You asked for it', go: { kind: 'requests' } }];
  const later: Item[] = [{ at: '9:00', title: 'kestrel-station', text: 'Kestrel Station airs', line: 'S3 E7', go: { kind: 'title', id: 'kestrel-station' } }, { at: 'Fri', title: 'low-sun', who: 'ana', text: 'Low Sun in cinemas', line: 'You’re going with Ana', go: { kind: 'title', id: 'low-sun' } }, { at: '4 Jan', title: 'parallax-motel', text: 'Parallax Motel returns', line: 'Season 2', go: { kind: 'title', id: 'parallax-motel' } }];
  const pick = (l: Item[]) => l.filter(i => !friends || i.who);
  function here(node: HTMLElement) { requestAnimationFrame(() => { const leaf = node.closest('.leaf'); if (centred && leaf && !leaf.scrollTop) leaf.scrollTop = node.getBoundingClientRect().top - leaf.getBoundingClientRect().top - top; }); }
</script>
{#snippet row(it: Item, ahead: boolean)}<li class:ahead><time class="nums">{it.at}</time><i></i><div class="cell"><Plate art={it.title} strength={ahead ? .55 : .85} label={`${it.text}, ${it.line}`} onclick={e => nav.go(it.go, e)}><div class="line">{#if it.who}<Face person={people[it.who]} size={32} dot={false} />{/if}<span class="two"><strong>{it.text}</strong><span>{it.line}</span></span></div></Plate></div></li>{/snippet}
<ol>
  {#each pick(coast.busy ? past : past.slice(0, 1)) as it (it.text)}{@render row(it, false)}{/each}
  <li class="now" use:here><time class="nums">8:46</time><i></i><h2>Now</h2>{#if now}<div class="cell">{@render now()}</div>{/if}</li>
  {#each pick(later) as it (it.text)}{@render row(it, true)}{/each}
</ol>
<style>
  ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; } li { display: grid; grid-template-columns: 38px 9px minmax(0, 1fr); gap: 10px; align-items: center; position: relative; } li::before { content: ''; position: absolute; left: 52px; top: -10px; bottom: 0; width: 1px; background: rgb(255 255 255 / .28); } .ahead::before { background: repeating-linear-gradient(rgb(255 255 255 / .4) 0 2px, transparent 2px 7px); }
  time { font: 650 12px/16px var(--font-sans); text-align: end; color: var(--quiet-ink); white-space: nowrap; } i { position: relative; width: 9px; height: 9px; border-radius: 50%; background: #fff; box-shadow: 0 0 0 4px rgb(0 0 0 / .5); } .ahead i { background: #000; box-shadow: inset 0 0 0 2px rgb(255 255 255 / .7), 0 0 0 4px rgb(0 0 0 / .5); }
  .line { display: flex; align-items: center; gap: 10px; height: 56px; padding-inline: 12px; } .two { flex: 1; text-shadow: 0 1px 6px rgb(0 0 0 / .5); }
  .now .cell { grid-column: 1 / -1; position: relative; } .now::before { bottom: auto; height: 34px; } .now { align-items: start; margin-block: 8px; } .now > time { color: var(--invite-gold); font-weight: 800; line-height: 32px; } .now > i { margin-top: 12px; background: var(--invite-gold); box-shadow: 0 0 0 5px rgb(255 188 41 / .24); } .now .cell { display: grid; gap: var(--hub-gap); min-width: 0; } h2 { font: 850 24px/32px var(--font-sans); letter-spacing: -.03em; }
</style>
