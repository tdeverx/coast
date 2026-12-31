<!-- 69. A thousand people who play it. Those who have the same achievement as you are lit, so the rarest one leaves you nearly alone. -->
<script lang="ts">
  import { Segmented } from '../../../coastal';
  import { Stage, circle, dice, range } from '../lib';
  const all = [{ name: 'Ghost', of: 38, line: 'You did it on 4 October, on your second try' }, { name: 'Tempest', of: 214, line: 'You did it on 2 October' }, { name: 'Kingmaker', of: 640, line: 'You did it on the first evening' }], any = dice(11), order = range(1000).map((i) => ({ i, late: any() })).sort((a, b) => a.late - b.late).map(({ i }) => i);
  let on = $state('0'); const now = $derived(all[Number(on)]!), lit = $derived(new Set(order.slice(0, now.of)));
  const says = () => ({ big: `${Math.max(1, Math.round(now.of / 10))} in 100 have ${now.name}`, line: now.line });
</script>

{#snippet foot()}<Segmented label="Which one" options={all.map(({ name }, i) => ({ value: String(i), label: name }))} bind:value={on} />{/snippet}
<Stage no={69} name="The rarest you have" tall {says} {foot} needs="Steam says how many have each. Coast doesn’t ask for it yet">
  {#snippet svg({ h, box, phone })}
    {@const cols = phone ? 25 : 50}{@const rows = 1000 / cols}{@const sx = box.w / cols}{@const sy = h / rows}{@const r = Math.min(sx, sy) * 0.4}{@const place = (i: number) => circle(box.x + ((i % cols) + 0.5) * sx, (Math.floor(i / cols) + 0.5) * sy, r)}
    <path class="ahead comes" d={order.filter((i) => !lit.has(i)).map(place).join('')} />
    <path class="ink comes" style:--n="0.4" d={[...lit].map(place).join('')} />
  {/snippet}
</Stage>
