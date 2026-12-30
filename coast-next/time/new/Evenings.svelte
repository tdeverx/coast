<!-- 9. The next seven evenings. What was saved for later lies at the foot and is laid on a night, as long as it lasts. -->
<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import { Avatar, Button, Heads, Page, Shade, Text, screen } from '../../../coastal';
  import { resized } from '../../../coastal/materials/resized';
  import { NOW, TODAY, clock, dateOf, faceOf, friends, later, long, onDay, titles, written, type Title } from '../data';
  import { useField, type Spot } from '../field.svelte';
  import { useFoot } from '../foot';
  import Says from './Says.svelte';

  type Plan = { id: string; title: Title; minutes: number; night?: number; hour: number; who: string[]; line?: string };
  const FROM = 18, TO = 25, NIGHTS = 7, field = useField('push'), nights = Array.from({ length: NIGHTS }, (_, i) => TODAY + i);
  const lasts = (title: Title) => Math.round((title.kind === 'movie' ? 95 + title.name.length * 3 : title.kind === 'show' ? 50 : 70) / 5) * 5;
  const begin = (): Plan[] => [...nights.flatMap((day, night) => onDay(day).filter(({ is }) => is === 'plan').map((on) => ({ id: on.title.id, title: on.title, minutes: on.minutes, night, hour: on.hour, who: [...on.with] }))), ...later.map((title) => ({ id: title.id, title, minutes: lasts(title), hour: 21, who: [] }))];
  const comes = nights.map((day) => onDay(day).filter(({ is }) => is === 'out'));
  const free = [[0, 1], [0, 2, 3], [1], [2, 0, 4], [3], [0, 4], [1, 2]].map((own) => own.map((i) => friends[i]!.name));
  let plans = $state(begin()), size = $state.raw({ w: 0, h: 0 }), held = $state<{ id: string; x: number; y: number; dx: number; dy: number; night?: number; hour: number }>(), picked = $state<string>();
  const phone = $derived(screen.phone), left = $derived(phone ? 74 : 64), top = $derived(phone ? 190 : 262), cardW = $derived(phone ? 46 : 74), tray = $derived(size.h - (phone ? 84 : 92) - cardW * 1.5);
  /** A night is a column with the hours running down, on a phone a line with the hours running along. */
  const one = $derived(phone ? (tray - top - 34) / NIGHTS : (size.w - left - 24) / NIGHTS), hour = $derived(phone ? (size.w - left - 16) / (TO - FROM) : (tray - top - 44) / (TO - FROM)), GAP = 8;
  const place = (night: number, at: number, minutes: number): Spot => (phone ? [left + (at - FROM) * hour, top + night * one + GAP / 2, (minutes / 60) * hour, one - GAP, 0, 1] : [left + night * one + GAP / 2, top + (at - FROM) * hour, one - GAP, (minutes / 60) * hour, 0, 1]);
  const waits = $derived(plans.filter(({ night }) => night === undefined));
  const spots = $derived.by(() => {
    const all = new Map<string, Spot>(), step = Math.min(cardW + GAP, (size.w - (phone ? 32 : 48) - cardW) / Math.max(1, waits.length - 1)), start = (size.w - step * (waits.length - 1) - cardW) / 2;
    for (const plan of plans) if (plan.night !== undefined) all.set(plan.id, place(plan.night, plan.hour, plan.minutes));
    waits.forEach(({ id }, i) => { const up = picked === id ? -14 : 0, off = i - (waits.length - 1) / 2; all.set(id, [start + i * step, tray + up + Math.abs(off) * 1.4, cardW, cardW * 1.5, off * 0.9, 1]); });
    if (held) { const plan = plans.find(({ id }) => id === held!.id)!; const [, , w, h] = held.night !== undefined ? place(0, FROM, plan.minutes) : [0, 0, cardW, cardW * 1.5]; all.set(held.id, held.night !== undefined ? place(held.night, held.hour, plan.minutes) : [held.x - w * held.dx, held.y - h * held.dy, w, h, 3, 1]); }
    return all;
  });
  let fresh = true;
  $effect(() => { if (!size.w) return; const all = spots; untrack(() => { field.go(all, () => 0, fresh ? new Map([...all].map(([id, [x, y, w, h, turn]]) => [id, [x, y + 60, w, h, turn, 0] as const])) : undefined); fresh = false; }); });
  onDestroy(() => field.stop());
  /** Which night a point is over, and at what quarter of an hour. */
  const over = (x: number, y: number) => { const along = phone ? x - left : y - top, across = phone ? y - top : x - left, night = Math.floor(across / one), at = FROM + along / hour; return night >= 0 && night < NIGHTS && (phone ? x > left - 20 && y < tray - 10 : y > top - 70 && y < tray - 20) ? { night, at } : undefined; };
  let moved = $state(false);
  let from = { x: 0, y: 0 }, box: HTMLElement | undefined, shift = 0;
  const down = (event: PointerEvent, plan: Plan) => {
    if (event.button) return; event.preventDefault();
    const edge = box!.getBoundingClientRect(), [x, y, w, h] = spots.get(plan.id)!, px = event.clientX - edge.left, py = event.clientY - edge.top;
    from = { x: px, y: py }; moved = false; shift = plan.night === undefined ? -plan.minutes / 120 : -((phone ? px - x : py - y) / hour);
    held = { id: plan.id, x: px, y: py, dx: (px - x) / w, dy: (py - y) / h, night: plan.night, hour: plan.hour };
  };
  const drag = (event: PointerEvent) => {
    if (!held || !box) return; const edge = box.getBoundingClientRect(), x = event.clientX - edge.left, y = event.clientY - edge.top; if (!moved && Math.hypot(x - from.x, y - from.y) < 5) return;
    moved = true; const at = over(x, y), minutes = plans.find(({ id }) => id === held!.id)!.minutes;
    held = { ...held, x, y, night: at?.night, hour: at ? Math.min(TO - minutes / 60, Math.max(at.night === 0 ? Math.ceil(NOW * 4) / 4 : FROM, Math.round((at.at + shift) * 4) / 4)) : 21 };
  };
  const drop = () => { if (!held) return; const plan = plans.find(({ id }) => id === held!.id)!; if (moved) { plan.night = held.night; plan.hour = held.hour; if (held.night === undefined) plan.who = []; picked = undefined; } else picked = picked === plan.id ? undefined : plan.id; held = undefined; };
  /** Without a drag: pick one, then press a night. */
  const lay = (night: number) => { const plan = plans.find(({ id }) => id === picked); if (!plan) return; const last = plans.filter((one) => one.night === night && one !== plan).sort((a, b) => b.hour + b.minutes / 60 - a.hour - a.minutes / 60)[0]; plan.night = night; plan.hour = last ? Math.min(TO - plan.minutes / 60, Math.ceil((last.hour + last.minutes / 60) * 4) / 4) : 20.75; picked = undefined; };
  const invite = (night: number, name: string) => { const own = plans.filter((one) => one.night === night); const on = own.some(({ who }) => who.includes(name)); for (const plan of own) plan.who = on ? plan.who.filter((one) => one !== name) : [...plan.who, name]; };
  const laid = $derived(plans.filter(({ night }) => night !== undefined)), now = $derived(held && plans.find(({ id }) => id === held!.id)), chosen = $derived(plans.find(({ id }) => id === picked));
  const says = $derived(held && now && moved ? held.night !== undefined ? { big: `${written(nights[held.night]!, { weekday: 'long' })} at ${clock(held.hour)}`, line: `${now.title.name}, until ${clock(held.hour + now.minutes / 60)}`, id: `${held.night} ${held.hour}` } : { big: now.title.name, line: `${long(now.minutes)}. Lay it on a night`, id: now.id } : chosen ? { big: chosen.title.name, line: chosen.night === undefined ? `${long(chosen.minutes)}. Now press a night` : `${written(nights[chosen.night]!, { weekday: 'long' })}, ${clock(chosen.hour)} until ${clock(chosen.hour + chosen.minutes / 60)}`, id: chosen.id } : { big: 'This week', line: `${laid.length} planned, ${NIGHTS - new Set(laid.map(({ night }) => night)).size} evenings free`, id: `week ${laid.length}` });
  void titles;
  useFoot(foot);
</script>

<svelte:window onpointermove={drag} onpointerup={drop} onpointercancel={drop} onkeydown={({ key }) => { if (key === 'Escape') { held = undefined; picked = undefined; } if ((key === 'Delete' || key === 'Backspace') && chosen) { chosen.night = undefined; chosen.who = []; picked = undefined; } }} />
{#snippet foot()}{#if chosen?.night !== undefined}<Button icon="close" label="Take it off" onclick={() => { chosen!.night = undefined; chosen!.who = []; picked = undefined; }} />{:else}<Button icon="share" label="Ask friends" onclick={() => {}} disabled={!laid.length} /><Button label="Start over" onclick={() => { plans = begin(); picked = undefined; }} />{/if}{/snippet}
{#snippet all()}<div class="week" class:phone {@attach (node) => { box = node; return resized(() => { size = { w: node.clientWidth, h: node.clientHeight }; }, node); }}>
  <Says {...says} />
  {#each { length: TO - FROM + 1 } as _, i (i)}{#if !phone || i % 2 === 0}<span class="hour" style:left="{phone ? left + i * hour : 24}px" style:top="{phone ? top - 18 : top + i * hour}px"><Text role="small" quiet>{clock(FROM + i)}</Text></span>{/if}{/each}
  {#if size.w}{#each nights as day, night (day)}{@const [x, y, w, h] = place(night, FROM, (TO - FROM) * 60)}
    <button type="button" class="night" class:over={held?.night === night && moved} class:asks={chosen && chosen.night === undefined} data-corner aria-label={`${written(day, { weekday: 'long' })}${chosen ? `, lay ${chosen.title.name} here` : ''}`} tabindex={chosen ? 0 : -1} style:left="{x}px" style:top="{y}px" style:width="{w}px" style:height="{h}px" onclick={() => lay(night)}></button>
    <div class="named" style:left="{phone ? 16 : x + 8}px" style:top="{phone ? y : top - 62}px" style:width="{phone ? left - 20 : w - 16}px" style:height={phone ? `${h}px` : undefined}><span class="date"><Text>{night === 0 ? 'Today' : written(day, { weekday: 'short' })}</Text>{#if !phone}<Text quiet>{dateOf(day).getDate()}</Text>{/if}</span>
      {#if !phone}<span class="faces">{#each free[night]! as name (name)}{@const with_ = laid.some((one) => one.night === night && one.who.includes(name))}<span class="face" class:with={with_}><Avatar {name} art={faceOf(name).art} size="fill" label={with_ ? `${name} is coming` : `Ask ${name}, free that evening`} onclick={() => invite(night, name)} /></span>{/each}</span>{/if}</div>
    {#each comes[night]! as on, o (on.title.id)}{@const same = comes[night]!.slice(0, o).filter(({ hour }) => phone || hour === on.hour).length}{@const [cx, cy, cw, ch] = place(night, Math.max(FROM, on.hour), 30)}{#if !laid.some((one) => one.night === night && one.hour < on.hour + (phone ? 2 : 0.6) && one.hour + one.minutes / 60 > on.hour) && !(held?.night === night)}<div class="out" style:left="{cx + 8}px" style:top="{cy + same * (phone ? 20 : 34)}px" style:width="{phone ? 90 : cw - 16}px" style:height="{ch}px"><Text role="small" lines={1}>{on.title.name}</Text>{#if !phone}<Text role="small" quiet lines={1}>{`${on.line} comes out`}</Text>{/if}</div>{/if}{/each}
  {/each}{/if}
  {#if size.w}{@const [nx, ny, nw, nh] = place(0, NOW, 60)}<span class="now" style:left="{nx}px" style:top="{ny}px" style:width={phone ? undefined : `${nw}px`} style:height={phone ? `${nh}px` : undefined}></span>{/if}
  {#each plans as plan (plan.id)}{@const is = held?.id === plan.id ? held.night : plan.night}
    <button type="button" class="plan" class:held={held?.id === plan.id} class:aside={chosen && chosen !== plan && is === undefined} aria-label={`${plan.title.name}, ${long(plan.minutes)}`} aria-pressed={picked === plan.id} {@attach field.keep(plan.id)} onpointerdown={(event) => down(event, plan)} onkeydown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); picked = picked === plan.id ? undefined : plan.id; } }}>
      <span class="box" class:small={is === undefined} data-corner><img src={is === undefined ? plan.title.tall : plan.title.wide} alt="" draggable="false" />{#if is !== undefined}<Shade edge="bottom" words /><span class="says"><Text lines={1} role={phone ? 'small' : 'body'}>{plan.title.name}</Text>{#if !phone}<Text role="small" lines={1}>{`${clock(held?.id === plan.id ? held.hour : plan.hour)}, ${long(plan.minutes)}`}</Text>{/if}</span>{#if plan.who.length && (!phone || plan.minutes > 80)}<span class="who"><Heads small={phone} faces={plan.who.map(faceOf)} /></span>{/if}{/if}</span>
    </button>{/each}
</div>{/snippet}
<Page hero={all} />

<style>
  .week { position: relative; height: 100svh; overflow: hidden; user-select: none; }
  .hour, .named, .night, .out, .now { position: absolute; }
  .hour { translate: 0 -50%; }
  .phone .hour { translate: -50% 0; }
  button { padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: start; }
  .night { --corner: var(--radius); --side: calc(3 * var(--size-control)); background: linear-gradient(var(--fill-quiet), transparent); transition: background-color var(--motion); }
  .phone .night { background: linear-gradient(to right, var(--fill-quiet), transparent); }
  .over, .asks:hover { background-color: var(--fill-quiet); }
  .asks { cursor: pointer; }
  .named { display: flex; align-items: center; justify-content: space-between; gap: var(--space-nest); height: var(--size-control); }
  .date { display: flex; gap: var(--space-tight); }
  .faces { display: flex; gap: var(--space-tight); }
  .face { width: var(--size-control-small); height: var(--size-control-small); opacity: var(--opacity-off); transition: opacity var(--motion); }
  .with, .face:hover { opacity: 1; }
  .out { display: grid; align-content: start; padding-block-start: var(--space-tight); pointer-events: none; }
  .now { background: var(--danger); height: var(--size-line); pointer-events: none; }
  .phone .now { width: var(--size-line); }
  .plan { position: absolute; top: 0; left: 0; opacity: 0; cursor: grab; touch-action: none; }
  .held { z-index: 5; cursor: grabbing; }
  .box { --corner: var(--space-gap); --side: calc(2 * var(--size-control)); position: absolute; inset: 0; overflow: hidden; transition: opacity var(--motion); }
  .small { --corner: var(--space-nest); }
  .aside .box { opacity: var(--opacity-off); }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .says { position: absolute; inset: auto var(--space-gap) var(--space-nest); display: grid; justify-items: start; }
  .who { position: absolute; top: var(--space-nest); right: var(--space-nest); }
  .phone .says { inset: auto var(--space-nest) var(--space-tight); }
</style>
