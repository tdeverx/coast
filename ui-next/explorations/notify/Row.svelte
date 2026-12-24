<!-- What a note says and what you can do about it: a picture, two lines, one thing at the end. Every place that shows a note uses this. -->
<script lang="ts">
  import Face from '../../system/Face.svelte'; import Icon from '../../components/internal/Icon.svelte'; import Button from '../../components/Button.svelte'; import Badge from '../charts/kit/Badge.svelte'; import { useMoves } from '../../system/feel'; import { people, tall, wide } from '../shared/data'; import { clock } from '../sidebar/system/hub.svelte'; import type { Note } from './note.svelte'; import { useTalk } from './talk.svelte';
  let { note: n, live = false, time = false, loud = false }: { note: Note; live?: boolean; time?: boolean; loud?: boolean } = $props();
  const talk = useTalk(), moves = useMoves(), size = 40, faces = $derived((n.who ?? []).slice(0, 3)), over = 15;
</script>
<div class="row" class:loud>
  <span class="lead">{#if faces.length}<span class="faces" style:width={`${size + (faces.length - 1) * over}px`}>{#each faces as id, i (id)}<span class="one" style:left={`${i * over}px`} style:z-index={9 - i} in:moves.pop><Face person={people[id]} {size} dot={false} /></span>{/each}</span>
    {:else if n.badge}<Badge art={tall(n.badge.art)} shape={n.badge.shape} size="42px" turn={live} />{:else if n.icon}{#key n.icon}<span class="ic" class:bad={n.bad} in:moves.pop><Icon name={n.icon} /></span>{/key}{:else if n.art}<img src={wide(n.art)} alt="" />{/if}</span>
  {#key n.text}<span class="two" in:moves.arrive={{ y: 6 }}><strong>{n.text}</strong>{#if n.work}<span class="nums">{n.work.done} of {n.work.of}</span>{:else if n.line}<span>{n.line}</span>{/if}</span>{/key}
  <span class="end">
    {#if n.answer}<Button actionSize="small" iconShape="circle" contentSpec={{ icon: 'check', label: `Accept, ${n.text}` }} onclick={() => n.reply(true)} /><Button actionSize="small" iconShape="circle" contentSpec={{ icon: 'close', label: `Decline, ${n.text}` }} onclick={() => n.reply(false)} />
    {:else if n.act}{#if n.seconds}<b class="nums">{clock(n.seconds)}</b>{/if}<Button actionSize="small" contentSpec={{ text: n.act.text }} onclick={() => n.run()} />{#if live && n.holds}<Button actionSize="small" iconShape="circle" contentSpec={{ icon: 'close', label: 'Leave it' }} onclick={() => talk.lower(n)} />{/if}
    {:else if n.undo && (live || talk.up.includes(n))}<Button actionSize="small" contentSpec={{ text: 'Undo' }} onclick={() => n.back()} />
    {:else if n.steps}<span class="steps" role="img" aria-label={`Step ${n.steps} of 3`}>{#each [1, 2, 3] as s}<i class:on={s <= n.steps}></i>{/each}</span>
    {:else if time}<time class="nums">{n.at}</time>{/if}
  </span>
  {#if n.work}<i class="work" style:--v={n.work.done / n.work.of}></i>{/if}
</div>
<style>
  .row { display: flex; align-items: center; gap: 12px; min-height: var(--row); padding: 8px 10px 8px 8px; box-sizing: border-box; } .lead { flex: none; display: grid; place-items: center; min-width: 40px; }
  .faces { position: relative; display: block; height: 40px; transition: width var(--move); } .one { position: absolute; top: 0; border-radius: 50%; } .one + .one { box-shadow: 0 0 0 2px rgb(8 10 15 / .75); } .one:first-child { box-shadow: 0 0 0 2px rgb(8 10 15 / .3); }
  img { width: 40px; height: 40px; border-radius: 10px; object-fit: cover; display: block; box-shadow: var(--art-edge); } .ic { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; background: rgb(255 255 255 / .14); box-shadow: inset 0 .5px 0 rgb(255 255 255 / .35); } .ic :global(svg) { width: 18px; height: 18px; } .bad { background: color-mix(in srgb, var(--alert) 82%, black); }
  .two { flex: 1; text-shadow: 0 1px 6px rgb(0 0 0 / .55); } .two strong { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; text-wrap: pretty; } .two span { color: rgb(255 255 255 / .78); }
  .end { flex: none; display: flex; align-items: center; gap: 4px; } b { font: var(--title); padding-right: 6px; text-shadow: 0 1px 6px rgb(0 0 0 / .7); } time { font: 650 12px/16px var(--font-sans); padding-right: 4px; text-shadow: 0 1px 4px rgb(0 0 0 / .7); }
  .steps { display: flex; gap: 4px; padding-right: 4px; } .steps i { width: 14px; height: 4px; border-radius: 9px; background: rgb(255 255 255 / .35); } .steps .on { background: #fff; }
  .work { position: absolute; inset: auto 0 0; height: 2px; transform: scaleX(var(--v)); transform-origin: 0; background: #fff; transition: transform .12s linear; }
  .loud { gap: 16px; } .loud .two strong { font: 800 20px/28px var(--font-sans); letter-spacing: -.02em; } .loud .two span { font: 650 14px/20px var(--font-sans); } .loud .end { padding-left: 8px; }
</style>
