<!-- 22. The back of the record, with every song as large as you play it. -->
<script lang="ts">
  import { Stage, album, many, most, plays, tracks } from '../lib';
  const says = (at?: number) => (at === undefined ? { big: tracks[14]!.name, line: 'One play in five of the whole record is this song' } : { big: many(plays[at]!, 'play'), line: `Song ${at + 1}` });
</script>

<Stage no={22} name="The songs you really play" count={tracks.length} tall {says}>
  {#snippet children({ h, box, phone, at })}
    <div class="names" style:left="{box.x}px" style:width="{box.w}px" style:height="{h}px" style:--art="url({album.art})">
      {#each tracks as { name }, i (name)}<span class="comes" class:aside={at !== undefined && at !== i} data-at={i} style:--n={i / 16} style:font-size="{(phone ? 11 : 16) + (phone ? 40 : 92) * Math.pow(plays[i]! / most, 0.9)}px">{name}</span>{/each}
    </div>
  {/snippet}
</Stage>

<style>
  .names { position: absolute; display: flex; flex-wrap: wrap; align-items: baseline; align-content: space-between; justify-content: space-between; gap: 0 var(--space-gap); }
  span { font: var(--text-hero); letter-spacing: var(--tracking-tight); color: transparent; background: var(--art) center 30% / cover fixed; background-clip: text; -webkit-background-clip: text; padding-block: 0.04em; }
</style>
