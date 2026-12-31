<!-- 18. The ones you come back to: every time you saw an episode is one more floor. -->
<script lang="ts">
  import { Stage, many, range, show } from '../lib';
  const eps = show.episodes, much = [4, 2, 1, 6, 3, 2, 2, 1, 1, 3, 2, 5];
  const says = (at?: number) => (at === undefined ? { big: 'The Nexus Event', line: 'You saw it 6 times, more than any other. Three you never went back to' } : { big: many(much[at]!, 'time'), line: eps[at]!.name });
</script>

<Stage no={18} name="The ones you come back to" count={12} tall low {says}>
  {#snippet children({ w, h, phone, at })}
    {@const cols = phone ? 3 : 4}{@const lines = 12 / cols}{@const size = phone ? Math.min(72, h / 5) : Math.min(w / 8, h / 3.8)}{@const wide = size * 1.45}
    <div class="floor" style:left="{w / 2}px" style:top="{h * 0.56}px">
      {#each eps as { art }, i (i)}{#each range(much[i]!) as n (n)}
        <img class="comes" class:aside={at !== undefined && at !== i} data-at={i} src={art} alt="" draggable="false" style:width="{wide - 10}px" style:height="{size - 10}px" style:--n={i / 14 + n / 10} style:transform="translate3d({((i % cols) - cols / 2) * wide}px, {(Math.floor(i / cols) - lines / 2) * size}px, {n * (phone ? 14 : 24)}px)" />
      {/each}{/each}
    </div>
  {/snippet}
</Stage>

<style>
  .floor { position: absolute; transform-style: preserve-3d; transform: rotateX(56deg) rotateZ(-38deg); }
  /* A dark rim under every floor, so one can be told from the next. */
  img { position: absolute; object-fit: cover; border-radius: var(--space-nest); box-shadow: 0 0 0 var(--size-line) var(--canvas); translate: none; }
</style>
