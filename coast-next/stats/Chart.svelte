<!-- Every widget there is, on the wall, on a page or alone in the sidebar. It hands over a chart and a sentence, how the two sit together is the business of `Widget`. -->
<script lang="ts">
  import { Around, Bars, Both, Clock, Coming, Fits, Said, Then, Coin, Heaps, Meet, Month, Near, Nights, Parts, Pick, Record, Reveal, Rings, Sheet, Widget, Year, type Bar } from '../../coastal/charts';
  import { people } from '../hub/people';
  import { statuses } from '../settings/list.svelte';
  import coinBack from './art/coin-back.webp';
  import front from './art/coin-front.webp';
  import { album, and, around, asked, average, back, carry, company, shared, times, watched, between, called, dayMonth, episodes, first, game, hourName, hours, hourTitle, monthOf, months, mostly, NEXT, nice, onDay, past, picks, plays, split, rated, say, seasons, stars, taste, titleOf, TODAY, total, values, weeks, dateOf } from './days';
  import type { Id, Stats } from './stats.svelte';
  let { stats, id, large = false, live = false, small = false, at = $bindable() }: { stats: Stats; id: Id; /** Half as wide as the sidebar: something with a shape of its own then stands alone, without its sentence. */ small?: boolean; /** On a page about them. */ large?: boolean; /** Alone in the sidebar. */ live?: boolean; /** What is pointed at, when that is not a day. */ at?: number } = $props();
  const me = $derived(people.find((person) => person.id === stats.hub.me)!), look = $derived(stats.look), day = $derived(look === undefined ? undefined : stats.days[look]);
  const turn = (to?: number) => { stats.look = to; };
  const mark = (to?: number) => { if (to !== undefined || !live) at = to; };
  const open = () => { stats.beside = { kind: 'widget', id }; };
  /** On a chart of days a press is on the day it hit. */
  const press = (to?: number) => { if (to === undefined) open(); else stats.press(to); };
  const shell = $derived({ large, live });
  /** The sentence of something that has no glass. */
  const own = (says: string, note: string) => (small ? {} : { says, note });

  // Your time: seven days, thirty or the months of the year.
  const bars = $derived.by((): Bar[] => {
    if (stats.span === 'year') return months.map((days, at) => ({ at, value: total(days), parts: mostly(days).map(({ art, minutes }) => ({ art, value: minutes })), label: say(new Date(2026, at, 1), { month: 'narrow' }) }));
    const many = stats.span === 'week' ? 7 : 30;
    return past.slice(-many).map(({ at, date, minutes, things }) => ({ at, value: minutes, parts: things.filter(({ minutes }) => minutes).map(({ art, minutes }) => ({ art, value: minutes })), label: many === 7 ? say(date, { weekday: 'narrow' }) : undefined }));
  });
  const yearly = $derived(stats.span === 'year'), bar = $derived(bars.find((one) => one.at === (yearly ? at : look)));
  const week = $derived({
    says: nice(bar ? bar.value : bars.reduce((sum, { value }) => sum + value, 0)),
    note: bar ? (yearly ? `in ${say(new Date(2026, bar.at, 1), { month: 'long' })}` : onDay(bar.at)) : { week: 'this week', month: 'in 30 days', year: 'this year' }[stats.span],
  });
  // When you watch: a day turns it to days like that one.
  const kind = $derived(day ? ([0, 6].includes(day.date.getDay()) ? 'end' : 'week') : stats.kind), clock = $derived(hours[kind]), hour = $derived(at ?? clock.indexOf(Math.max(...clock)));
  const ring = $derived(at ?? (look === undefined || live ? undefined : Math.min(50, Math.floor(look / 7))));
  const shown = $derived(monthOf(look ?? TODAY)), month = $derived(stats.days.filter((one) => monthOf(one.at) === shown));
  const nights = $derived(stats.days.slice(TODAY, TODAY + 7)), planned = $derived(nights.filter(({ things }) => things.some(({ wait }) => wait)).length), night = $derived(nights.find((one) => one.at === look));
  const done = $derived([...game.past.map((value, at): Bar => ({ at, value })), ...Array.from({ length: stats.finish }, (_, i): Bar => ({ at: 28 + i, value: game.left / stats.finish, ahead: true }))]);
  const ends = $derived(TODAY + stats.finish), played = $derived(at !== undefined && at < 28 ? game.past[at] : undefined);
  const episode = $derived(at === undefined ? undefined : episodes[at]);
  const lot = $derived(split.reduce((sum, { value }) => sum + value, 0)), most = $derived(split.reduce((best, one) => (one.value > best.value ? one : best))), part = $derived(at === undefined ? undefined : split[at]);
  const pick = $derived(picks[stats.picked]);
  // Around: joining is the hub's own party, so its row and the pill say it too.
  const going = $derived(stats.hub.going), into = $derived(around.find(({ id }) => id === going.inside?.film)), seen = $derived(into ?? around[stats.around]);
  const you = $derived({ name: me.name, art: me.face, status: statuses.find(({ value }) => value === stats.hub.status) });
  const leave = (id: string) => going.about(around.find((one) => one.id === id)!.faces[0].name)?.actions?.find(({ text }) => text === 'Leave')?.run();
  const span = $derived(times.find(({ value }) => value === stats.time)!), fitting = $derived(carry.filter(({ minutes }) => minutes <= span.minutes));
  const both = $derived(shared(stats.later, stats.along));
  const many = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`;
</script>

{#if id === 'around'}<Widget bare name="Around" says={seen.name} note={into ? `You’re in, with ${and(into.faces.map(({ name }) => name))}` : `${and(seen.faces.map(({ name }) => name))}, ${seen.line.toLowerCase()}`}><Around things={around} {you} bind:at={stats.around} inside={into?.id} label="What is on right now" onjoin={(id) => going.accept(id, around.find((one) => one.id === id)!.faces.map(({ name }) => name))} onleave={leave} /></Widget>
{:else if id === 'said'}<Widget over name="Afterwards" says={titleOf(watched.title).name} note={`${watched.when}, with ${and(watched.with)}`}><Said art={titleOf(watched.title).wide} lines={watched.lines} you={{ name: me.name, art: me.face }} bind:value={stats.stars} says={(stars) => `${stars * 2} out of 10`} label={`Your rating of ${titleOf(watched.title).name}`} /></Widget>
{:else if id === 'fits'}<Widget bare name="Time for" says={span.long} note={fitting.length ? `${and(fitting.map(({ name }) => name))} ${fitting.length === 1 ? 'fits' : 'fit'}` : 'Nothing that short'}><Fits things={carry} spans={times} bind:value={stats.time} says={nice} label="How long you have" onpress={open} /></Widget>
{:else if id === 'coming'}<Widget bare name="On its way" says={asked[stats.asked].name} note={asked[stats.asked].line}><Coming things={asked} on={stats.asked} onpress={(to) => { if (to === stats.asked) open(); else stats.asked = to; }} /></Widget>
{:else if id === 'both'}<Widget bare name="Both" says={both?.name ?? (stats.along.length ? 'Nothing yet' : 'Who’s in?')} note={!stats.along.length ? 'Pick who watches along' : both ? `${and(['You', ...stats.along])} saved it` : `${and(['You', ...stats.along])} share none`}><Both {you} people={company} bind:picked={stats.along} thing={both && { name: both.name, art: both.tall }} onpress={() => { for (const name of stats.along) going.invite(both!.id, name); }} /></Widget>
{:else if id === 'then'}<Widget bare name="Looking back" says={back[stats.back].when} note={`${back[stats.back].name}, ${back[stats.back].line}`}><Then things={back} bind:at={stats.back} onpress={open} /></Widget>
{:else if id === 'week'}<Widget {...shell} name="Your time" {...week} at={yearly ? at : look} from={bars[0].at} to={bars.at(-1)!.at} onat={yearly ? mark : turn} onpress={yearly ? (live ? undefined : open) : press}><Bars {bars} on={bar?.at} /></Widget>
{:else if id === 'clock'}<Widget {...shell} round name="When you watch" says={hourName(hour)} note={at !== undefined ? `about ${Math.round(clock[at])} minutes` : { all: 'busiest hour', week: 'on weekdays', end: 'at weekends' }[kind]} {at} to={23} onat={mark} onpress={live ? undefined : open}><Clock hours={clock} on={hour} art={hourTitle(hour).tall} marks={live || large} /></Widget>
{:else if id === 'sheet'}<Widget {...shell} bare name="Page a day" onpress={() => stats.press(look ?? TODAY)}><Sheet days={stats.days} at={look ?? TODAY} label="Page a day" /></Widget>
{:else if id === 'split'}<Widget {...shell} name="What it was" says={part ? part.name : `Mostly ${most.doing}`} note={part ? `${nice(part.value)}${part.most[0] ? `, mostly ${part.most[0].name}` : ''}` : `${nice(most.value)} of ${nice(lot)} this week`} {at} to={split.length - 1} onat={mark} onpress={live ? undefined : open}><Parts parts={split} on={at} /></Widget>
{:else if id === 'pick'}<Widget {...shell} over name="Pick for me" says={pick.name} note={pick.line} onpress={live ? undefined : open}><Pick things={picks} bind:at={stats.picked} label="Pick for me" turns={live} /></Widget>
{:else if id === 'rates'}<Widget {...shell} name="How you rate" says={at === undefined ? `${average} stars` : many(rated.filter(({ pile }) => pile === at).length, 'title')} note={at === undefined ? 'on average' : `got ${many(Number(stars[at]), 'star')}`} {at} to={9} onat={mark} onpress={live ? undefined : open}><Heaps things={rated} piles={10} on={at} names={live || large ? stars : undefined} /></Widget>
{:else if id === 'record'}<Widget {...shell} round bare name="Hollow Tide" {...own(`${at === undefined ? plays : album[at].value} plays`, at === undefined ? 'of Hollow Tide' : `${album[at].name}${(album[at].skips ?? 0) > 0.25 ? ', often skipped' : ''}`)} {at} to={album.length - 1} onat={mark} onpress={live ? undefined : open}><Record tracks={album} art={titleOf('hollow-tide').tall} on={at} /></Widget>
{:else if id === 'month'}<Widget {...shell} name="Your month" says={day ? called(day.at) : say(dateOf(TODAY), { month: 'long' })} note={day ? day.things[0]?.name ?? 'nothing on' : `${month.filter(({ minutes }) => minutes).length} days with something on`} at={look} from={month[0].at} to={month.at(-1)!.at} onat={turn} onpress={press}><Month days={month} on={look} over={stats.over} /></Widget>
{:else if id === 'year'}<Widget {...shell} name="Your year" says={nice(day && day.at <= TODAY ? day.minutes : total(past))} note={day && day.at <= TODAY ? `${onDay(day.at)}${day.minutes ? `, mostly ${day.things[0].name}` : ''}` : 'this year'} at={look} to={TODAY} onat={turn} onpress={press}><Year {values} {first} today={TODAY} on={look} months={live || large} /></Widget>
{:else if id === 'rings'}<Widget {...shell} round bare name="Your rings" {...own(ring === undefined ? '51 rings' : weeks[ring] ? nice(weeks[ring]) : 'A rest', ring === undefined ? 'one a week' : `from ${say(dateOf(ring * 7), { day: 'numeric', month: 'short' })}`)} {at} to={50} onat={mark} onpress={live ? undefined : open}><Rings values={weeks} on={ring} /></Widget>
{:else if id === 'run'}<Widget {...shell} name="Kestrel Station" says={episode ? episode.code : `${NEXT} of ${episodes.length}`} note={episode ? `${episode.name}${at === NEXT ? ', up next' : ''}` : 'Kestrel Station'} {at} to={episodes.length - 1} onat={mark} onpress={live ? undefined : open}><Reveal groups={seasons} art={titleOf('kestrel-station').wide} done={NEXT} on={at} /></Widget>
{:else if id === 'plan'}<Widget {...shell} name="Plan the week" says={stats.held ? 'Which night?' : night ? called(night.at) : `${planned} of 7 nights`} note={stats.held ? stats.held.name : night ? night.things.find(({ wait }) => wait)?.name ?? 'nothing planned' : 'have a plan'} at={look} from={TODAY} to={TODAY + 6} onat={turn} onpress={(to) => (to === undefined || (!live && !stats.hand && !stats.days[to].things.some(({ wait }) => wait)) ? open() : stats.press(to))}><Nights days={nights} on={look} over={stats.over} ready={!!stats.hand} /></Widget>
{:else if id === 'finish'}<Widget {...shell} name="Finish Emberline" says={played === undefined ? dayMonth(ends) : played ? nice(played) : 'A day off'} note={played === undefined ? `Emberline done, ${nice(game.left / stats.finish)} a day` : onDay(TODAY - 27 + at!)} at={played === undefined ? undefined : at} to={27} onat={mark} onpress={live ? undefined : open}><Bars bars={done} most={Math.max(160, game.left / stats.finish)} on={played === undefined ? undefined : at} /></Widget>
{:else if id === 'taste'}
  {#if live}{@const friend = taste.find((one) => one.id === stats.friend)!}<Widget {...shell} name={`You and ${friend.name}`} says={`${friend.match}%`} note={`you and ${friend.name}`} {at} to={6} onat={(to) => { at = to; }}><Meet shares={between(friend.id)} a={{ name: me.name, art: me.face }} b={friend} on={at} /></Widget>
  {:else}{@const one = taste[at ?? 0]}<Widget {...shell} round name="Closest taste" says={`${one.match}%`} note={at === undefined ? `${one.name} is closest` : one.name} {at} onat={mark} onpress={(to) => { if (to !== undefined) stats.friend = taste[to].id; open(); }}><Near me={{ name: me.name, art: me.face }} people={taste} on={at} /></Widget>{/if}
{:else}<Widget {...shell} bare name="Opening Night, an award" onpress={live ? undefined : open}><Coin {front} back={coinBack} name="Opening Night" turns={live} /></Widget>{/if}
