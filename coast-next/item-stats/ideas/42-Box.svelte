<!-- 42. The long box they stand in: one behind the other, and the one you point at comes up. -->
<script lang="ts">
  import { Stage, Lift, issues } from '../lib';
  const on = 3, says = (at?: number) => (at === undefined ? { big: '3 of 12 read', line: 'You are on page 9 of issue 4, with 8 more behind it' } : { big: `Issue ${at + 1}`, line: `${issues[at]!.arc}, ${issues[at]!.name.toLowerCase()}. ${at < on ? 'Read' : at === on ? 'Page 9 of 22' : 'Still ahead of you'}` });
</script>

<Stage no={42} name="The long box" count={12} tall {says}>
  {#snippet children({ h, box, phone, at })}
    {@const ch = h * (phone ? 0.5 : 0.62)}{@const cw = ch / 1.52}{@const step = (box.w - cw * (phone ? 0.9 : 0.76)) / 11}
    <div class="box" style:perspective="{h * 3}px" style:perspective-origin="50% 20%">
      {#each issues as { art }, i (i)}<Lift up={i === (at ?? on)}>{#snippet children(up)}
        <span class="comes" data-at={i} style:--n={i / 12} style:left="{box.x + i * step}px" style:top="{h - ch - (h - ch) * 0.86 * up - (phone ? 6 : 16)}px" style:width="{cw}px" style:height="{ch}px" style:transform="rotateY({(1 - up) * (phone ? 32 : 40)}deg)" style:z-index={i}><img src={art} alt="" draggable="false" />{#if i > on}<i style:opacity={0.68 * (1 - up)}></i>{/if}</span>
      {/snippet}</Lift>{/each}
    </div>
  {/snippet}
</Stage>

<style>
  .box { position: absolute; inset: 0; }
  img { display: block; width: 100%; height: 100%; object-fit: cover; }
  i { position: absolute; inset: 0; background: var(--canvas); }
  span { position: absolute; overflow: hidden; border-radius: var(--space-nest); transform-origin: 0 50%; box-shadow: 0 0 0 var(--size-line) var(--canvas); }
</style>
