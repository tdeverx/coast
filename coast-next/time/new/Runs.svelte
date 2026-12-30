<!-- 6. Weeks under each other, without end. A show watched day after day is one long picture through all of them, and goes on at the start of the next week. The day itself opens in the side. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { Button, Cutout, Edge, Heads, Page, Segmented, Side, Swap, Text, screen } from '../../../coastal';
  import { useLink } from '../../../coastal/materials/linked.svelte';
  import { TODAY, dateOf, faceOf, long, mainOn, onDay, watches, written, type On } from '../data';
  import { useFoot } from '../foot';
  import Day from './Day.svelte';

  type Run = { from: number; to: number; on: On; begins: boolean; ends: boolean };
  const link = useLink(), FROM = 212, TO = 423, shows = [{ value: 'all', label: 'Everything' }, { value: 'over', label: 'Watched' }, { value: 'out', label: 'Coming out' }, { value: 'plan', label: 'Plans' }];
  let what = $state('all'), day = $state(TODAY), open = $state(!screen.phone), near = $state<string>();
  const on = (at: number) => onDay(at).filter(({ is }) => what === 'all' || is === what);
  /** What a day is drawn with: what went on from the day before, or else what it is mostly about. */
  const leads = $derived.by(() => { const all = new Map<number, On>(); let last: On | undefined; for (let at = FROM; at <= TO; at += 1) { const now = on(at), goes = now.find(({ title }) => title === last?.title) ?? (what === 'all' ? mainOn(at) : [...now].sort((a, b) => b.minutes - a.minutes)[0]); if (goes) all.set(at, goes); last = goes; } return all; });
  const months = $derived.by(() => {
    const all: { id: string; name: string; art?: string; line: string; weeks: { days: (number | undefined)[]; runs: Run[] }[] }[] = [];
    for (let first = FROM; first <= TO;) {
      const date = dateOf(first), many = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate(), lead = (date.getDay() + 6) % 7, weeks: (typeof all)[number]['weeks'] = [];
      for (let slot = -lead; slot < many; slot += 7) {
        const days = Array.from({ length: 7 }, (_, i) => (slot + i < 0 || slot + i >= many ? undefined : first + slot + i)), runs: Run[] = [];
        for (const at of days) { const now = at !== undefined && leads.get(at); if (!now) continue; const before = runs.at(-1); if (before && before.to === at - 1 && before.on.title === now.title) before.to = at; else runs.push({ from: at, to: at, on: now, begins: true, ends: true }); }
        for (const run of runs) { run.begins = leads.get(run.from - 1)?.title !== run.on.title; run.ends = leads.get(run.to + 1)?.title !== run.on.title; }
        weeks.push({ days, runs });
      }
      const spent = new Map<string, number>(); let sum = 0; for (const watch of watches) if (watch.day >= first && watch.day < first + many) { spent.set(watch.title.wide, (spent.get(watch.title.wide) ?? 0) + watch.minutes); sum += watch.minutes; }
      const coming = Array.from({ length: many }, (_, i) => first + i).filter((at) => at >= TODAY).flatMap(onDay).length;
      all.push({ id: `${first}`, name: written(first, { month: 'long' }), art: [...spent].sort((a, b) => b[1] - a[1])[0]?.[0] ?? [...Array(many).keys()].map((i) => mainOn(first + i)).find(Boolean)?.title.wide, line: [sum && long(sum), coming && `${coming} to come`].filter(Boolean).join(', '), weeks });
      first += many;
    }
    return all;
  });
  let now = $state<HTMLElement>(), stop = () => {};
  const back = (glides = true) => {
    if (!now) return;
    const page = document.scrollingElement as HTMLElement, to = () => page.scrollTop + now!.getBoundingClientRect().top - innerHeight * 0.5;
    stop(); day = TODAY;
    if (!glides || link.still) return void (page.scrollTop = to());
    stop = link.glide((dt) => { const left = to() - page.scrollTop, before = page.scrollTop; page.scrollTop += left * Math.min(1, dt * 7) + Math.sign(left); link.moved([page]); return Math.abs(left) > 2 && page.scrollTop !== before; });
  };
  onMount(() => { requestAnimationFrame(() => back(false)); return () => stop(); });
  const press = (at: number) => { if (screen.phone) { day = at; open = true; } else if (day === at && open) open = false; else { day = at; open = true; } };
  useFoot(foot, { hub, blur });
</script>

{#snippet foot()}<Button bare={screen.phone} icon="calendar" label="Today" onclick={() => back()} /><Segmented label="What to show" options={shows} bind:value={what} />{/snippet}
{#snippet blur()}<Edge at="right" shade shown={open} />{/snippet}
{#snippet hub()}<Side label="The day" {open} onclose={screen.phone ? () => { open = false; } : undefined} back={screen.phone ? () => { open = false; } : undefined}><Swap by="fade" id={`${day}`} what={day}>{#snippet children(at)}<Day day={at} />{/snippet}</Swap></Side>{/snippet}
<svelte:window onkeydown={({ key }) => { if (key === 'Escape') open = false; }} />
<Page aside={open}>
  <div class="months">
    {#each months as { id, name, art, line, weeks } (id)}<section>
      <div class="name"><Cutout large text={name} {art} /><Text quiet>{line}</Text></div>
      {#each weeks as { days, runs }, w (w)}<div class="week">
        {#each runs as { from, to, on, begins, ends } (`${on.title.id} ${from}`)}<div class="run" class:begins class:ends class:aside={near && near !== on.title.id} data-corner style:grid-column="{days.indexOf(from) + 1} / span {to - from + 1}"><img src={on.title.wide} alt="" loading="lazy" /></div>{/each}
        {#each days as at, i (i)}{#if at !== undefined}{@const main = leads.get(at)}{@const more = on(at).length - 1}
          {#if at === TODAY}<span class="mark" bind:this={now} style:grid-column={i + 1}></span>{/if}
          <button type="button" class="day" class:lit={!!main} class:today={at === TODAY} class:at={open && at === day} style:grid-column={i + 1} aria-label={`${written(at, { day: 'numeric', month: 'long' })}, ${main ? main.title.name : 'nothing'}`} onclick={() => press(at)} onpointerenter={({ pointerType }) => { if (pointerType !== 'touch') near = main?.title.id; }} onpointerleave={() => { near = undefined; }}>
            <span class="number"><Text counts>{dateOf(at).getDate()}</Text></span>
            {#if main && !screen.phone}<span class="says">{#if main.with.length}<Heads small faces={main.with.map(faceOf)} />{/if}{#if leads.get(at - 1)?.title !== main.title || i === 0}<Text role="small" lines={1}>{main.title.name}</Text>{:else if more > 0}<Text role="small">{`+${more}`}</Text>{/if}</span>{/if}
          </button>
        {/if}{/each}
      </div>{/each}
    </section>{/each}
  </div>
</Page>

<style>
  .months { --high: clamp(76px, 15svh, 148px); display: grid; gap: var(--space-section); padding-inline: var(--space-edge); overflow-x: clip; }
  section, .name { display: grid; gap: var(--space-nest); }
  .name { padding-block-end: var(--space-gap); justify-items: start; }
  .week { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: var(--space-nest); }
  .week > * { grid-row: 1; height: var(--high); }
  /* What goes on in the next week runs off the end of this one, and comes in again at the start of that. */
  .run { --corner: var(--radius); --side: var(--high); position: relative; overflow: hidden; transition: opacity var(--motion); }
  .run:not(.ends) { margin-inline-end: calc(-2 * var(--space-edge)); }
  .run:not(.begins) { margin-inline-start: calc(-2 * var(--space-edge)); }
  .run img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .run::after { content: ''; position: absolute; inset: 0; background: linear-gradient(var(--fill-shade), transparent 50%, var(--fill-shade)); }
  .aside { opacity: var(--opacity-off); }
  .mark { pointer-events: none; }
  .day { position: relative; display: flex; flex-direction: column; justify-content: space-between; align-items: start; min-width: 0; padding: var(--space-nest); border: 0; background: none; color: inherit; font: inherit; text-align: start; cursor: pointer; }
  .day:not(.lit) .number { opacity: var(--opacity-off); }
  .number { display: grid; place-items: center; min-width: var(--size-icon-large); height: var(--size-icon-large); border-radius: var(--radius-round); }
  .at .number { background: var(--fill-ahead); }
  .today .number { background: var(--ink); color: var(--canvas); opacity: 1; }
  .says { display: flex; align-items: center; gap: var(--space-tight); max-width: 100%; min-width: 0; }
</style>
