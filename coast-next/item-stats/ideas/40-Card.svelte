<!-- 40. The card in the back of a library book: every time someone had it out, for how long, and the stars it came back with. -->
<script lang="ts">
  import { Pic, Stage, Who, book, eased, face, star } from '../lib';
  const all = [{ who: 'Mira', out: '3 Feb', back: '14 Feb', days: 11, stars: 5 }, { who: 'You', out: '2 Jun', back: '9 Jul', days: 37, stars: 3 }, { who: 'Joss', out: '20 Aug', back: '1 Sep', days: 12, stars: 4 }, { who: 'Ana', out: '11 Nov', back: '16 Nov', days: 5, stars: 2 }, { who: 'You', out: '20 Dec', back: 'Still out', days: 0, stars: 0 }];
  const says = (at?: number) => { if (at === undefined) return { big: 'Your second time', line: 'It took you 37 days in summer. Now you are at 42% after 12' }; const one = all[at]!; return { big: one.days ? `${one.days} days` : 'Not back yet', line: `${one.who}, ${one.stars ? `${one.stars} of 5 stars` : 'on page 168'}` }; };
</script>

<Stage no={40} name="The library card" count={all.length} tall {says}>
  {#snippet children({ h, box, phone, at })}
    {@const high = h / all.length}{@const pad = phone ? 16 : 32}
    <Pic art={book.art} x={box.x} y={0} w={box.w} {h} shade={0.7} focus="50% 20%" />
    {#each all as { who, out, back, days, stars }, i (i)}
      {@const y = (i + 0.5) * high}{@const role = phone ? 'title' : 'hero'}
      {#if i}<span class="line comes" style:--n={i / 6} style:left="{box.x + pad}px" style:width="{box.w - 2 * pad}px" style:top="{i * high}px"></span>{/if}
      <span class="hit" data-at={i} style:left="{box.x}px" style:top="{i * high}px" style:width="{box.w}px" style:height="{high}px"></span>
      <Who who={face(who)} x={box.x + pad + (phone ? 20 : 32)} {y} size={phone ? 40 : 64} n={i / 6} aside={at !== undefined && at !== i} />
      <span class="row" class:aside={at !== undefined && at !== i} style:top="{y}px" style:left="{box.x + pad + (phone ? 56 : 120)}px" style:width="{box.w - 2 * pad - (phone ? 56 : 120)}px">
        <span class="when comes" style:--n={i / 6} style:font={`var(--text-${role})`}>{out}</span><span class="when comes" class:off={!days} style:--n={0.1 + i / 6} style:font={`var(--text-${role})`}>{back}</span>
        <svg class="comes" style:--n={0.2 + i / 6} viewBox="0 0 100 20" width={phone ? 74 : 190} aria-hidden="true">{#each [0, 1, 2, 3, 4] as n (n)}<path class={n < stars ? 'ink' : 'ahead'} d={eased(star(10 + n * 20, 10.6, 9), 1.6)} />{/each}</svg>
      </span>
    {/each}
  {/snippet}
</Stage>

<style>
  .line { position: absolute; height: var(--size-line); background: var(--fill-ahead); }
  .hit { position: absolute; z-index: 1; }
  .row { position: absolute; display: grid; grid-template-columns: 1fr 1.25fr auto; align-items: center; transform: translateY(-50%); gap: var(--space-nest); opacity: var(--strong, 1); }
  .when { letter-spacing: var(--tracking-tight); white-space: nowrap; }
  .off { --strong: var(--opacity-rest); }
</style>
