<!-- 48. What everyone thinks of it, said out loud: the more stars, the larger the balloon, with its tail on the issue it is about. -->
<script lang="ts">
  import { Pic, Stage, Who, face, issues, type Rect } from '../lib';
  const all = [{ who: 'Joss', on: 1, stars: 3, says: 'Slow start' }, { who: 'Mira', on: 3, stars: 5, says: 'This one!' }, { who: 'Ana', on: 5, stars: 4, says: '' }, { who: 'Devi', on: 8, stars: 3.5, says: '' }, { who: 'Mira', on: 11, stars: 5, says: '' }], read = 3;
  const says = (at?: number) => (at === undefined ? { big: 'Five stars from Mira', line: 'For the one you are in. Three more are about issues you still have ahead' } : { big: `${all[at]!.stars} of 5`, line: `${all[at]!.who} on issue ${all[at]!.on + 1}${all[at]!.on > read ? '. The words wait until you get there' : ''}` });
  /** Where a balloon is, how large, and where its tail ends. On a phone each stands beside its issue. */
  const lay = (i: number, h: number, box: Rect, phone: boolean) => {
    const { on, stars } = all[i]!, a = phone ? Math.min(44 + stars * 13, (h / all.length) * 0.18 * stars) : 52 + stars * 22, b = a * 0.6;
    if (phone) { const right = i % 2 === 1, high = h / all.length; return { a, b, x: right ? box.x + box.w - 72 - a : box.x + 72 + a, y: (i + 0.5) * high, tx: right ? box.x + box.w - 58 : box.x + 58, ty: (i + 0.5) * high + 6 }; }
    const step = box.w / 12, top = h - step * 1.5, x = Math.min(box.x + box.w - a, Math.max(box.x + a, box.x + (on + 0.5) * step + [10, 20, 40, -60, 0][i]!));
    return { a, b, x, y: [0.56, 0.3, 0.6, 0.34, 0.4][i]! * top, tx: box.x + (on + 0.5) * step, ty: top - 6 };
  };
  const balloon = ({ a, b, x, y }: ReturnType<typeof lay>) => `M${x - a} ${y}A${a} ${b} 0 1 1 ${x + a} ${y}A${a} ${b} 0 1 1 ${x - a} ${y}Z`;
  const tail = ({ a, b, x, y, tx, ty }: ReturnType<typeof lay>, phone: boolean) => { if (phone) return `M${x} ${y - b * 0.24}L${tx} ${ty}L${x} ${y + b * 0.4}Z`; const m = x + Math.max(-0.4, Math.min(0.4, (tx - x) / a)) * a, w = a * 0.12; return `M${m - w} ${y}L${m - w} ${y + b * 0.8}Q${m - w * 0.4} ${(y + b + ty) / 2} ${tx} ${ty}Q${m + w * 1.4} ${(y + b + ty) / 2} ${m + w} ${y + b * 0.8}V${y}Z`; };
</script>

<Stage no={48} name="Said out loud" count={all.length} tall {says}>
  {#snippet svg({ h, box, phone, at })}{#each all as _, i (i)}{@const own = lay(i, h, box, phone)}<g class="comes" class:aside={at !== undefined && at !== i} data-at={i} style:--n={0.3 + i / 8}><path class="ink" d={balloon(own)} /><path class="ink" d={tail(own, phone)} /></g>{/each}{/snippet}
  {#snippet children({ h, box, phone, at })}
    {@const step = box.w / 12}
    {#if phone}{#each all as { on }, i (i)}<Pic art={issues[on]!.art} x={i % 2 ? box.x + box.w - 56 : box.x} y={(i + 0.5) * (h / 5) - 42} w={56} h={84} corner={12} n={i / 6} at={i} shade={on > read ? 0.6 : 0} />{/each}
    {:else}{#each issues as { art }, i (i)}{@const own = all.findIndex(({ on }) => on === i)}<Pic {art} x={box.x + i * step + 5} y={h - step * 1.5} w={step - 10} h={step * 1.5} corner={12} n={i / 12} at={own < 0 ? undefined : own} shade={i > read ? 0.6 : 0} />{/each}{/if}
    {#each all as { who, says: words }, i (i)}{@const { x, y } = lay(i, h, box, phone)}{@const up = words ? (phone ? 13 : 24) : 0}
      <Who who={face(who)} {x} y={y - up} size={phone ? 30 : 48} at={i} n={0.4 + i / 8} aside={at !== undefined && at !== i} />
      {#if words}<span class="words comes" class:aside={at !== undefined && at !== i} data-at={i} style:--n={0.4 + i / 8} style:left="{x}px" style:top="{y + (phone ? 6 : 8)}px" style:font="var(--text-{phone ? 'body' : 'title'})">{words}</span>{/if}
    {/each}
  {/snippet}
</Stage>

<style>
  .words { position: absolute; transform: translateX(-50%); white-space: nowrap; color: var(--canvas); letter-spacing: var(--tracking-tight); }
</style>
