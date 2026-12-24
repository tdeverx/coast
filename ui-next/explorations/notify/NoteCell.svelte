<!-- A note on its artwork. The hub, the timeline, the deck and the pill all use this one cell. -->
<script lang="ts">
  import Plate from '../shared/Plate.svelte'; import Swipe from './Swipe.svelte'; import Row from './Row.svelte'; import type { Note } from './note.svelte'; import { useTalk } from './talk.svelte'; import { useNav } from '../sidebar/system/hub.svelte';
  let { note, live = false, time = false }: { note: Note; live?: boolean; time?: boolean } = $props(); const talk = useTalk(), nav = useNav();
  const say = $derived([note.text, note.line].filter(Boolean).join(', '));
  function press(e: MouseEvent) { if (live) { talk.press(note, e); return; } if (!note.open) note.seen = true; if (note.go && note.go.kind !== 'activity') (nav as unknown as { go: (p: unknown, e: Event) => void }).go(note.go, e); }
  const gone = (right: boolean) => { if (note.answer) note.reply(right); else if (live) talk.lower(note); else talk.drop(note); };
</script>
<Swipe asks={!!note.answer} ongo={gone}><div class="cell" class:live><Plate art={note.art} strength={live || !note.seen || note.open ? .95 : .7} label={say} onclick={live || note.go && note.go.kind !== 'activity' ? press : undefined}><Row {note} {live} {time} /></Plate></div></Swipe>
<style>.cell { position: relative; border-radius: var(--glass-surface-radius); } .live::before { content: ''; position: absolute; inset: 0; border-radius: inherit; background: rgb(8 10 15 / .58); backdrop-filter: blur(24px) saturate(1.4); } .live { box-shadow: 0 14px 34px rgb(0 0 0 / .34); } .cell :global(.plate) { overflow: clip; } /* One layer of glass is enough: a second one inside it turns black. */ .live :global(.plate > .glass) { display: none; }</style>
