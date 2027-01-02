<!-- A profile to stick things on, sheets of stickers made from a library by rules alone, and a page with all of them. What is stuck stays, also after a reload. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { Avatar, Button, Cell, Cells, Dock, Frame, Page, Section, Segmented, Stack, Surface, Text } from '../../coastal';
  import { people } from '../hub/people';
  import canyon from '../collecting/art/canyon-wide.webp?url';
  import oasis from '../collecting/art/the-well-wide.webp?url';
  import ring from '../collecting/art/ring-road-wide.webp?url';
  import storm from '../collecting/art/black-rock-wide.webp?url';
  import { Stickers } from './scene.js';
  import { artOf, chose, eras, finishFor, kindOf, kinds, moods, setIn, sheetOf, tintOf, type Kind, type Library, type Stuck } from './sheets';
  import { bareId } from './layers.js';
  import Logos from './Logos.svelte';
  import { sound } from './sound.js';
  import { alone, apart, hold, many as lots, pressed, type Held, type Look } from './stress.js';

  const { library }: { library: Library } = $props();
  const me = people[1]!, key = 'coast-library-heroes-1', older = 'coast-library-stickers-1', tries = 'coast-library-stress-1', { titles, count, times, models, said } = library, media = [...new Set(titles.map(({ medium }) => medium))];
  // A few are there already, so the first one of yours has something to land on.
  const places = [[-0.12, 0.29, 0.14], [-0.02, 0.17, -0.2], [-0.16, 0.05, -0.12], [-0.03, -0.09, 0.1], [-0.15, -0.2, 0.2], [-0.01, -0.3, 0.05]] as const, wanted: [Kind, string, string?][] = [['thing', 'plain'], ['echo', 'shiny', 'print.medium.own'], ['popout', 'glow'], ['number', 'plain+own+glitter'], ['popout', 'holo+own'], ['shape', 'gold']];
  const narrow = matchMedia('(max-width: 760px)'), low = [[-0.3, 0.0, 0.14], [0.02, 0.01, -0.2], [0.32, 0.0, -0.12], [0.3, 0.15, 0.1], [-0.12, -0.08, 0.2], [0.2, -0.1, 0.05]] as const;
  const before = (): Stuck[] => wanted.flatMap(([kind, finish, on], i) => { const from = titles.map((title, at) => ({ title, at })).filter(({ title }) => title.kinds.includes(kind)), one = from[(i * 17 + 5) % from.length], spot = (narrow.matches ? low : places)[i]!; return one ? [{ id: `${one.at}/${kind}${on ? `~${on}` : ''}`, finish, x: spot[0], y: spot[1], turn: spot[2] }] : []; });
  /** Some kinds became one, one became a layer, and pixels went. What was stuck before that stays, as what it is now. */
  const now = (one: Stuck): Stuck => { const [at, kind] = String(one?.id).split('/'), has = titles[Number(at)]?.kinds ?? []; if (kind === 'stand') return { ...one, id: `${at}/popout` }; if (kind === 'print' || kind === 'pixel') return { ...one, id: `${at}/${(['cutout', 'art', 'shape'] as Kind[]).find((k) => has.includes(k))}${kind === 'print' ? '~print.medium.own' : ''}` }; return kind?.includes('~pixel') ? { ...one, id: bareId(one.id) } : one; };
  /** Someone has a few heroes and shows one. Each keeps what is stuck on it. What was stuck when there was only one is on the first. */
  const heroes = [{ name: 'Ringed planet', back: ring }, { name: 'Lighthouse', back: storm }, { name: 'Oasis', back: oasis }, { name: 'Canyon', back: canyon }];
  const sound_ = (all: unknown): Stuck[] => (Array.isArray(all) ? all.map(now).filter((one) => typeof one?.id === 'string' && titles[Number(one.id.split('/')[0])]?.kinds.includes(kindOf(one.id)) && [one.x, one.y, one.turn].every(Number.isFinite)) : []);
  const read = (from: string): unknown => { try { return JSON.parse(localStorage.getItem(from) ?? 'null'); } catch { return null; } };
  const kept = (): { at: number; on: Stuck[][] } => { const all = read(key) as { at?: number; on?: unknown[] } | null, one = read(older); return Array.isArray(all?.on) ? { at: heroes[all.at ?? 0] ? all.at ?? 0 : 0, on: heroes.map((_, i) => sound_(all.on![i])) } : { at: 0, on: heroes.map((_, i) => (i ? [] : Array.isArray(one) ? sound_(one) : before())) }; };
  const first = kept(), good = titles.map((_, at) => at).filter((at) => titles[at]!.kinds.includes('art') && titles[at]!.kinds.includes('cutout'));

  let hero = $state(first.at), on = $state.raw(first.on), turning = $state(false), asked = $state.raw<{ one: Stuck; x: number; y: number }>();
  let many = $derived(on[hero]!.length), hand = $state(false), loud = $state(true), dark = $state(false), finish = $state('plain'), foil = $state('own'), glitter = $state(false), view = $state('wall'), front = $state(0);
  // A title at random, never one that was just there.
  let seen: number[] = [];
  const draw = (medium?: string) => { const all = titles.map((_, at) => at).filter((at) => !medium || titles[at]!.medium === medium); let left = all.filter((at) => !seen.includes(at)); if (!left.length) { seen = seen.filter((at) => !all.includes(at)); left = all; } const at = left[Math.floor(Math.random() * left.length)]!; seen.push(at); return sheetOf(library, at); };
  const settled = titles.findIndex(({ family }) => family), start = settled >= 0 ? settled : good.find((at) => titles[at]!.mood === 'vibrant') ?? good[0] ?? 0, next = good.find((at) => at !== start && titles[at]!.medium === 'Shows') ?? good[1] ?? 1; seen.push(start, next);
  const stickers = new Stickers({ first: [sheetOf(library, start), sheetOf(library, next)], more: () => draw(), art: artOf(library), tint: tintOf(library), stuck: first.on[first.at]!, told: (now) => { hand = now.hand; front = now.front ?? front; if (turning || view === 'stress') return; on = on.with(hero, now.stuck); save(); } });
  const save = () => { try { localStorage.setItem(key, JSON.stringify({ at: hero, on })); } catch { /* not kept, then */ } };
  const go = async (to: number) => { asked = undefined; if (turning || hand || to === hero) return; turning = true; hero = to; await stickers.show(on[to]!); turning = false; save(); };
  /** It only leaves a hero for another one, and only once it is stuck there. */
  const same = (a: Stuck, b: Stuck) => a.id === b.id && a.x === b.x && a.y === b.y && a.turn === b.turn;
  const move = async (to: number) => {
    const { one } = asked!, was = hero; if (hand || turning) return; await go(to);
    await stickers.lift(one, (stuck) => { if (!stuck) { setTimeout(() => void go(was)); return; } const i = on[was]!.findIndex((other) => same(other, one)); on = on.with(was, on[was]!.filter((_, at) => at !== i)); });
  };
  stickers.picked = (one, at) => { asked = one && at && view === 'wall' && !hand ? { one, ...at } : undefined; };
  /** What it is printed on, whether it glitters, and in whose colours it shines: three choices that go together. */
  const print = () => stickers.print((own) => { const [base, ...more] = own.split('+'), on = finish === 'mixed' ? base! : finish, shines = glitter || (finish === 'mixed' && more.includes('glitter')); return [on, ...(foil === 'own' ? ['own'] : []), ...(shines ? ['glitter'] : [])].join('+'); });
  print();
  // What it is printed as, on top of what it is and under what it is printed on.
  let printing = $state(false), detail = $state('year'), inks = $state('own');
  const details: [string, string][] = [['year', 'Dots by its year'], ['fine', 'Small dots'], ['medium', 'Medium dots'], ['coarse', 'Big dots']], colourings: [string, string][] = [['own', 'The title’s four'], ['one', 'One colour'], ['grey', 'Grey']];
  const named = (list: [string, string][], value: string) => list.find(([one]) => one === value)?.[1] ?? list[0]![1];
  const relayer = () => { const on = printing ? `~print.${detail}.${inks}` : ''; void stickers.layer((id) => bareId(id) + on); };
  const drawn = artOf(library), show = (id: string) => (canvas: HTMLCanvasElement) => { void drawn(id).then((from) => { canvas.width = canvas.height = from.width; canvas.getContext('2d')!.drawImage(from, 0, 0); }); };
  const foiled = $derived(glitter || finish === 'holo' || finish === 'mixed');
  const hush = () => { loud = !loud; sound.on = loud; };
  const lights = () => { dark = !dark; stickers.dark(dark); };
  const open = (at: number, said?: string) => { look('wall'); const [on, as] = said?.split('~') ?? []; if (on) { printing = !!as; relayer(); } if (on) { finish = on; if (dark !== (on === 'glow')) lights(); print(); } seen.push(at); void stickers.bring(sheetOf(library, at)); };
  let small = $state(narrow.matches), told = $state(!narrow.matches);
  onMount(() => { const hear = () => (small = narrow.matches); narrow.addEventListener('change', hear); return () => narrow.removeEventListener('change', hear); });

  /* How many it can hold */
  type Row = Held & { apart?: Look };
  const counts = [50, 100, 250, 500, 1000, 2500, 5000], most = narrow.matches ? 250 : 500, told_ = (n: number) => n.toLocaleString('en');
  const last = read(tries) as { rows?: Row[]; doing?: string; wide?: number } | null;
  let rows = $state.raw<Row[]>(last?.rows ?? []), filled = $state('100'), doing = $state(''), broke = $state(last?.doing ?? '');
  const note = (now: string) => { doing = now; try { localStorage.setItem(tries, JSON.stringify({ rows, doing: now })); } catch { /* not kept, then */ } };
  let running: Promise<void> | undefined; const gone = () => view !== 'stress', run = (what: Promise<void>) => { running = what; };
  const fill = async (n: number) => { if (doing) return; doing = `Sticking ${told_(n)}`; hold(stickers, true); await pressed(stickers, lots(n, titles, finishFor), 200); hold(stickers, false); doing = ''; };
  /** All of them one after the other. Each by itself stops as soon as it stutters badly, since more would only freeze the page. */
  const test = async () => {
    if (doing) return; rows = []; broke = ''; let fine = true; hold(stickers, true);
    for (const n of [0, ...counts]) { filled = String(n || 50); note(`Pressing ${told_(n)} into one picture`); const ones = lots(n, titles, finishFor), row: Row = await pressed(stickers, ones); if (gone()) break; rows = [...rows, row];
      if (n && n <= most && fine) { note(`Drawing ${told_(n)} by themselves`); row.apart = await apart(stickers, ones); rows = [...rows.slice(0, -1), { ...row }]; fine = row.apart.fps > rows[1]!.fps / 4; } }
    hold(stickers, false); note('');
  };
  /** A hero with a few on it is what the others are held against. */
  const tested = $derived(rows.filter(({ n }) => n)), base = $derived(tested[0]), smooth = (look?: Look) => !!look && !!base && look.fps > base.fps * 0.85 && look.late < base.late * 1.5 + 4;
  const verdict = $derived.by(() => { if (tested.length < 2 || doing) return ''; const most = tested.findLast(smooth)!.n, own = tested.findLast((row) => smooth(row.apart))?.n, slow = tested.find((row) => row.apart && !smooth(row.apart));
    return `Pressed into one picture, ${told_(most)} move as smoothly as ${base!.n}. ${slow ? (own ? `Drawn by themselves they get slower after ${told_(own)}.` : `Drawn by themselves even ${slow.n} are slower.`) : `Drawn by themselves ${told_(own ?? 0)} are still fine, and I stopped there.`}`; });
  /** Stress fills a hero of its own. What is stuck on yours comes back afterwards. */
  const look = (to: string) => { const from = view; view = to; asked = undefined; if (to === from || (to !== 'stress' && from !== 'stress')) return; if (to === 'stress') run(fill(Number(filled))); else { turning = true; void (running ?? Promise.resolve()).then(async () => { if (view !== 'stress') { await stickers.show(on[hero]!); alone(stickers, false); } turning = false; }); } };

  const views = [{ value: 'wall', label: 'Stick' }, { value: 'logos', label: 'Logo' }, { value: 'family', label: 'Interview' }, { value: 'rules', label: 'Rules' }, { value: 'packs', label: 'Packs' }, { value: 'examples', label: 'Examples' }, { value: 'colours', label: 'Colours' }, { value: 'all', label: 'See all' }, { value: 'stress', label: 'Stress test' }];
  const foils = [{ value: 'own', label: 'Artwork’s' }, { value: 'rainbow', label: 'Rainbow' }], roles = ['Ground', 'Front', 'Third', 'Light', 'Dark'], sources = { cover: 'Cover', wide: 'Wide', logo: 'Logo', cutout: 'Cutout' };
  const felt = moods.map(([mood, name, says]) => ({ mood, name, says, of: titles.flatMap((title, at) => (title.mood === mood && !title.family ? [at] : [])) })).filter(({ of }) => of.length), feels = (at: number) => moods.find(([mood]) => mood === titles[at]!.mood)!;
  const shows = (at: number) => (['logo', 'name', 'popout', 'echo', 'thing', 'number', 'colours'] as Kind[]).filter((kind) => titles[at]!.kinds.includes(kind)).slice(0, 5);
  /** Every title by how many stickers its pack has, the fullest first. */
  const sizes = [...new Set(titles.filter(({ family }) => !family).map(({ pack }) => pack.length))].toSorted((a, b) => b - a).map((n) => ({ n, of: titles.flatMap(({ pack, family }, at) => (pack.length === n && !family ? [at] : [])) })), called = (kind: Kind) => kinds.find(([k]) => k === kind)![1];
  const finishes = [['plain', 'Plain'], ['shiny', 'Shiny'], ['holo', 'Holo'], ['gold', 'Gold'], ['glow', 'Glow'], ['mixed', 'Mixed']].map(([value, label]) => ({ value: value!, label: label! }));
  const versionOf = (value: string) => { const [on, as] = value.split('~'), label = finishes.find((one) => one.value === on)!.label; return as ? (on === 'plain' ? 'Screen print' : `Screen print, ${label.toLowerCase()}`) : label; };
  const shown = kinds.map(([kind, name, says]) => ({ kind, name, says, of: titles.flatMap((title, at) => (title.kinds.includes(kind) ? [{ title, at, i: title.kinds.indexOf(kind) }] : [])) }));
  const { examples } = library, order = kinds.map(([kind]) => kind), made = examples.kinds.toSorted((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind)), printedOn: Record<string, [string, string]> = { plain: ['Plain', 'Matt paper'], shiny: ['Shiny', 'Gloss over all of it'], 'holo+own': ['Holo, artwork’s', 'Shines in the title’s own colours'], holo: ['Holo, rainbow', 'Shines in every colour'], gold: ['Gold', 'Metal where it is light'], glow: ['Glow', 'Gives light in the dark'], 'plain+own+glitter': ['Glitter, artwork’s', 'Goes on any of the others too'], 'plain+glitter': ['Glitter, rainbow', 'Goes on any of the others too'] };
  /** A movie or a show with none of these genres falls back on what its medium has. */
  const lead = titles.findIndex(({ name }) => name === examples.kinds[0]!.of), layered: [string, string][] = [['popout~print.medium.own', 'The title’s four'], ['popout~print.fine.own', 'Small dots'], ['popout~print.coarse.own', 'Big dots'], ['popout~print.medium.one', 'One colour'], ['popout~print.medium.grey', 'Grey'], ['logo~print.medium.own', 'Logo'], ['art~print.medium.own', 'Ready-made cutout'], ['shape~print.medium.own', 'Shape'], ['thing~print.medium.own', 'Tape'], ['number~print.medium.own', 'Number']].map(([id, says]) => [`${lead}/${id}`, says!]);
  const picked = (picks: string[]) => picks.map((one) => one.startsWith('era:') ? `set in ${eras[one.slice(4)]}` : one.startsWith('theme:') ? examples.themes.find(({ name, key }) => key === one.slice(6))!.name.toLowerCase() : ({ Movies: 'any other movie', Shows: 'any other show', Music: 'Music', Books: 'Books' })[one] ?? one).join(', '), lent = 'Shown on a title that wouldn’t get it';
  const poor = titles.map((title, at) => ({ title, at })).filter(({ title }) => title.poor), done = count.cover + count.wide, seconds = (ms: number) => (ms < 1000 ? `${Math.max(1, Math.round(ms))} ms` : `${(ms / 1000).toFixed(1)} s`);
</script>

{#snippet still(from: string, name: string, i: number, across: number, all: number)}{@const rows = Math.ceil(all / across)}<div class="one still" role="img" aria-label={name} title={name} style:background-image={`url(${from})`} style:background-size={`${across * 100}% ${rows * 100}%`} style:background-position={`${((i % across) * 100) / (across - 1)}% ${rows > 1 ? (Math.floor(i / across) * 100) / (rows - 1) : 0}%`}></div>{/snippet}
{#snippet piece(at: number, kind: Kind)}{@const all = titles[at]!.kinds}{@const i = all.indexOf(kind)}<button class="one" style:background-image={`url(${at}.webp)`} style:background-size={`400% ${Math.ceil(all.length / 4) * 100}%`} style:background-position={`${(i % 4) * 100 / 3}% ${all.length > 4 ? Math.floor(i / 4) * 100 / (Math.ceil(all.length / 4) - 1) : 0}%`} aria-label={`${titles[at]!.name}, open its sheet`} title={titles[at]!.name} onclick={() => open(at)}></button>{/snippet}
{#snippet origin(at: number)}{@const title = titles[at]!}
  <Stack gap="nest">
    {#if title.from_.length}<div class="from">{#each title.from_ as from, i (from)}<figure><div class="source" role="img" aria-label={sources[from]} style:background-image="url(from.webp)" style:background-position={`${i * 100 / 3}% ${at * 100 / (titles.length - 1)}%`} style:background-size={`400% ${titles.length * 100}%`}></div><figcaption><Text role="small" quiet>{sources[from]}</Text></figcaption></figure>{/each}</div>{/if}
    <Text role="small" quiet>{title.when ? `Set in ${title.when}` : 'Nobody says when it’s set'}.{title.about.length ? ` About ${title.about.join(', ').toLowerCase()}.` : ''} Lettering by {chose[title.by].replace(/^W|^I/, (c) => c.toLowerCase())}.</Text>
    {#if title.pulled.length}<div class="pulled" role="img" aria-label={`${title.pulled.length} colours found`}>{#each title.pulled as [colour, share] (colour)}<span style:background={colour} style:flex-grow={share} title={`${colour}, ${share / 10}%`}></span>{/each}</div>{/if}
    <div class="picked">{#each title.picked as colour, i (i)}<figure><div class="swatch" style:background={colour} title={colour}></div><figcaption><Text role="small" quiet>{roles[i]}</Text></figcaption></figure>{/each}<figure><div class="swatch" style:background={`linear-gradient(90deg, ${title.foil.join(', ')})`} title={title.foil.join(', ')}></div><figcaption><Text role="small" quiet>Foil</Text></figcaption></figure></div>
  </Stack>
{/snippet}
{#snippet photographed(at: number, on: string[], n: number)}<div class="versions">{#each on as value, i (value)}<div class="told"><button class="version" style:background-image="url(versions.webp)" style:background-size={`${on.length * 100}% ${library.versions.length * 100}%`} style:background-position={`${i * 100 / (on.length - 1)}% ${n * 100 / (library.versions.length - 1)}%`} aria-label={`${titles[at]!.name}, ${versionOf(value)}, open its sheet`} onclick={() => open(at, value)}></button><Text role="small" quiet>{versionOf(value)}</Text></div>{/each}</div>{/snippet}
{#snippet row(at: number)}<div class="row"><div class="facts"><Stack gap="nest"><Text as="h3" lines={1}>{titles[at]!.name}</Text>{@render origin(at)}</Stack></div><div class="pieces">{#each shows(at) as kind (kind)}{@render piece(at, kind)}{/each}</div></div>{/snippet}
{#snippet content()}
  <div class="wall" class:dark class:away={view !== 'wall' && view !== 'stress'} class:busy={view === 'stress'}>
    <div class="moves">
      {#each heroes as { name, back }, i (name)}<img src={back} alt="" class:shown={i === hero} />{/each}
      <div class="hands" role="application" aria-label={`${heroes[hero]!.name}, a hero with ${many} stickers on it. Pull one off the sheet and drop it here. Press one that is stuck to move it to another hero`} {@attach (host: HTMLElement) => stickers.on(host)}></div>
    </div>
    {#if view !== 'stress'}<div class="who" class:hand class:low={foiled}><Stack gap="nest"><div class="face"><Avatar name={me.name} art={me.face} size="fill" /></div><Text as="h1" role="hero">{me.name}</Text><Text quiet>{many === 1 ? '1 sticker, there for good' : many ? `${many} stickers, there for good` : 'Nothing stuck here yet'}</Text></Stack></div>{/if}
  </div>
  {#if asked && view === 'wall'}<div class="ask" style:left={`min(${asked.x}px, 100vw - var(--size-panel) * 0.7 - var(--space-edge))`} style:top={`min(${asked.y}px, 100svh - var(--size-control) * 8)`}><Cells label="Move it to another hero"><Cell heading label="Move it to" />{#each heroes as { name, back }, i (name)}{#if i !== hero}<Cell label={name} art={back} value={String(on[i]!.length)} onclick={() => void move(i)} />{/if}{/each}</Cells></div>{/if}
  {#if view === 'stress'}<div class="made stress"><Surface material="glass" size="panel"><div class="inner"><Stack gap="nest">
    <Stack gap="tight"><Text as="h2">{doing || (rows.length ? 'This device' : 'How many can one hero hold?')}</Text>
      <Text role="small" quiet>{doing ? 'Leave the page open and in front.' : broke ? `The page closed last time during: ${broke.toLowerCase()}.` : verdict || 'Press a number to see it, or run the whole test. It takes a minute or two.'}</Text></Stack>
    {#if rows.length}<div class="table" role="table" aria-label="What was measured">
      <div role="row">{#each ['Stickers', 'Opens in', 'One picture', 'By itself', 'Can be seen'] as head (head)}<span role="columnheader"><Text role="small" quiet>{head}</Text></span>{/each}</div>
      {#each rows as row (row.n)}<div role="row">{#each [told_(row.n), seconds(row.opens), `${Math.round(row.fps)} fps`, row.apart ? `${Math.round(row.apart.fps)} fps` : '–', row.n ? told_(row.seen) : '–'] as cell, i (i)}<span role="cell"><Text role="small" counts quiet={cell === '–'}>{cell}</Text></span>{/each}</div>{/each}
    </div>{/if}
  </Stack></div></Surface></div>{/if}
  {#if view === 'wall' && told}<div class="made" class:hand class:low={foiled}><Surface material="glass" size="panel"><div class="inner"><Stack gap="nest"><Stack gap="tight"><Text as="h2" lines={1}>{titles[front]!.name}</Text><Text role="small" quiet>{feels(front)[1]}, {titles[front]!.pulled.length} colours found</Text></Stack>{@render origin(front)}</Stack></div></Surface></div>{/if}
  {#if view === 'colours'}
    <Page>
      <Section title="How it picks" list="whole">
        <Text as="p" role="read" long>Every picture a title has is sampled: its cover, its wide picture, its logo and its cutout. That gives up to 24 colours, close ones count as one, and a small bright spot isn’t lost in a big grey one. How much of it is vibrant, muted, dark or pale decides the mood, and the mood decides which go together. Then the ground and the front are kept far enough apart, and the light and dark ones readable.</Text>
      </Section>
      <Section title="On the sheet now" list="whole">{#snippet end()}<Text quiet>{feels(front)[1]}. {feels(front)[2]}</Text>{/snippet}{@render row(front)}</Section>
      {#each felt as { mood, name, says, of } (mood)}
        <Section title={`${name} (${of.length})`} list="whole">
          {#snippet end()}<Text quiet>{says}</Text>{/snippet}
          <Stack gap="section">{#each of as at (at)}{@render row(at)}{/each}</Stack>
        </Section>
      {/each}
    </Page>
  {/if}
  {#if view === 'logos' && library.logos}<Logos logos={library.logos} />{/if}
  {#if view === 'family' && titles[settled]}{@const pack = titles[settled]!}{@const n = library.versions.findIndex(({ at }) => at === settled)}
    <Page>
      <Section title={pack.name} mark={String(pack.pack.length)} list="whole">
        {#snippet end()}<Text quiet>One set, the same for everyone, every time. Press one to open its sheet.</Text>{/snippet}
        <div class="set">{#each pack.family! as says, i (says)}<div class="pair"><button class="one" style:background-image="url(family.webp)" style:background-size={`400% ${Math.ceil(pack.pack.length / 4) * 100}%`} style:background-position={`${(i % 4) * 100 / 3}% ${Math.floor(i / 4) * 100 / (Math.ceil(pack.pack.length / 4) - 1)}%`} aria-label={`${says}, open its sheet`} onclick={() => open(settled)}></button><Text role="small" quiet>{says}</Text></div>{/each}</div>
      </Section>
      <Section title="In every finish" list="whole">
        {#snippet end()}<Text quiet>The same {pack.pack.length} each time. Press one to try it.</Text>{/snippet}
        {@render photographed(settled, library.versions[n]!.on, n)}
      </Section>
      <Section title="What makes it one family" list="whole">
        <div class="row">
          <div class="facts">{@render origin(settled)}</div>
          <Cells label="What makes it one family">
            <Cell label="Five colours" line="Blood red, its darker twin, the gold of the logo, cream and near black. Nothing is drawn in any other." long />
            <Cell label="One lettering" line="New Rocker, close to the show’s own logo. It is free to use (Open Font License)." long />
            <Cell label="One shape" line="Everyone from the show stands in a coffin, with their name on a band." long />
            <Cell label="One sky" line="The same full moon and bats are behind everyone, and in the seal." long />
            <Cell label="One edge" line="Ink, a thin gold line, ink, then the white cut." long />
          </Cells>
        </div>
      </Section>
      <Section title="The same places for any show" list="whole">
        <Stack gap="gap">
          <Cells label="The same places for any show">
            <Cell label="Logo" line="Its own, on a plate in the darkest colour." long />
            <Cell label="Three from the cast" line="From their own covers. Without those, from episode stills." long />
            <Cell label="One figure alone" line="The strongest cutout there is, without a shape." long />
            <Cell label="Its words" line="The tagline. Without one, the title of an episode." long />
            <Cell label="One thing" line="What the show hangs on. Here it’s a tape, because its tags say interview, with an episode title on the label." long />
            <Cell label="One place" line="A wide picture as a seal, in the pack’s own colours." long />
          </Cells>
          <Text as="p" role="read" long>Everything is drawn by rules. For this one I picked the pictures and said who is who by hand, and mixed the five colours by eye. The artwork, the tagline and the episode title come from TMDB, where Coast gets them too.</Text>
        </Stack>
      </Section>
    </Page>
  {/if}
  {#if view === 'rules'}
    <Page>
      <Section title="What decides what" list="whole">
        <Stack gap="gap">
          <Cells label="What decides what">
            <Cell label="Its genre" line="The shape. And the lettering, if nothing below has a say." long />
            <Cell label="Its themes" line="The small drawings and what is behind the figure. A few, like vampires or space, have lettering of their own." long />
            <Cell label="When it’s set" line="The lettering. If a theme or the genre wants another, this wins." long />
            <Cell label="The year it came out" line="Only how it’s printed: the older, the more faded the ink and the bigger the dots. From 2000 on it’s a clean print." long />
          </Cells>
          <Text as="p" role="read" long>Of all {library.all} titles, {said.set} say when they are set and {said.many} are set in several times. The other {library.all - said.set - said.many} don’t say, so era is skipped and never guessed from the year. {said.about} have a theme that has drawings here. For this demo I looked it up on Wikipedia. Coast already keeps tags from TMDB that could do the same job, and I haven’t tried how many say when something is set.</Text>
        </Stack>
      </Section>
      <Section title="Where they pull apart" mark={String(library.rules.length)} list="whole">
        <Stack gap="section">{#each library.rules as { at, says }, n (at)}{@const title = titles[at]!}
          <div class="row"><div class="facts"><Stack gap="nest"><Text as="h3" lines={2}>{title.name}</Text><Text quiet>{says}</Text><Cells label={title.name}><Cell label="Came out" value={String(title.year)} /><Cell label="Set in" value={setIn(title)} /><Cell label="Themes" value={title.about.join(', ') || 'None'} /><Cell label="Genre" value={title.genre ?? 'None'} /><Cell label="Lettering by" value={chose[title.by]} /></Cells></Stack></div>
            <div class="pieces four">{#each [0, 1, 2, 3] as i (i)}{@render still('rules.webp', title.name, n * 4 + i, 4, library.rules.length * 4)}{/each}</div></div>{/each}</Stack>
      </Section>
    </Page>
  {/if}
  {#if view === 'packs'}
    <Page>
      <Section title="One pack for every title" list="whole">
        <Stack gap="nest">
          <Text as="p" role="read" long>A rule picks up to eight of the stickers a title can have, once, and that is its pack. It is the same for everyone and stays the same, also when the cover changes later. The same figure is in it three times at most, each time made another way. Ready-made cutouts and pop outs go first. The plain cutout, the facts and the colours are in no pack, but they are still under See all. Screen print is a layer: it goes on any sticker, together with any finish.</Text>
          <Text as="p" role="read" long>Of the {library.shows.all} shows I have the artwork of, {library.shows.full} fill a pack with seven or eight. The other {library.shows.all - library.shows.full} get five, because nothing on their cover can be cut out. Every show here has a cover and a logo, so none gets fewer. A title without any artwork gets two or three.</Text>
        </Stack>
      </Section>
      {#each library.versions as { at, on }, n (at)}{#if at !== settled}
        <Section title={titles[at]!.name} mark={String(titles[at]!.pack.length)} list="whole">
          {#snippet end()}<Text quiet>The same {titles[at]!.pack.length} stickers in every finish, and as a screen print. Which one you get could depend on how you earned it.</Text>{/snippet}
          {@render photographed(at, on, n)}
        </Section>{/if}
      {/each}
      {#each sizes as { n, of } (n)}
        <Section title={`Packs of ${n} (${of.length})`} list="whole">
          <Stack gap="section">{#each of as at (at)}{@const left = titles[at]!.kinds.filter((kind) => !titles[at]!.pack.includes(kind))}
            <Stack gap="nest"><Text as="h3" lines={1}>{titles[at]!.name}</Text><div class="pieces eight">{#each titles[at]!.pack as kind (kind)}{@render piece(at, kind)}{/each}</div>{#if left.length}<Text role="small" quiet>Also possible: {left.map((kind) => called(kind).toLowerCase()).join(', ')}</Text>{/if}</Stack>{/each}</Stack>
        </Section>
      {/each}
    </Page>
  {/if}
  {#if view === 'examples'}
    <Page>
      <Section title="Fonts" mark={String(examples.fonts.length)} list="whole">
        {#snippet end()}<Text quiet>When it’s set picks one, else its themes, else its genre. It is used for a made logo and for the number. A title that has a logo of its own keeps that, so these made logos are only here to show the font.</Text>{/snippet}
        <div class="pairs flat">{#each examples.fonts as { name, picks, borrowed, of, at } (name)}<div class="pair"><div class="two">{#each at as i (i)}{@render still('examples.webp', `${name}, ${of[0]}`, i, 10, examples.all)}{/each}</div><Text as="h3">{name}</Text><Text role="small" quiet>{picked(picks)}</Text>{#if borrowed}<Text role="small" quiet>{lent}</Text>{/if}</div>{/each}</div>
      </Section>
      <Section title="Shapes" mark={String(examples.shapes.length)} list="whole">
        {#snippet end()}<Text quiet>The genre picks this too. On the left the cover cut into it, on the right the pop out, by turns with dots and with rays. Those are for titles without a theme.</Text>{/snippet}
        <div class="pairs">{#each examples.shapes as { name, picks, borrowed, of, at } (name)}<div class="pair"><div class="two">{#each at as i, n (i)}{@render still('examples.webp', `${name}, ${of[n]}`, i, 10, examples.all)}{/each}</div><Text as="h3">{name}</Text><Text role="small" quiet>{picked(picks)}</Text>{#if borrowed.some(Boolean)}<Text role="small" quiet>{borrowed.every(Boolean) ? lent.replace('a title', 'titles') : `${lent}: ${of[borrowed.indexOf(true)]}`}</Text>{/if}</div>{/each}</div>
      </Section>
      <Section title="Themes" mark={String(examples.themes.length)} list="whole">
        {#snippet end()}<Text quiet>What a title is about fills the ground behind the figure, and gives two small drawings that sit on its lettering. All on {examples.kinds[0]!.of}, in its own colours.</Text>{/snippet}
        <div class="pairs">{#each examples.themes as { name, at } (name)}<div class="pair"><div class="two">{#each at as i (i)}{@render still('examples.webp', name, i, 10, examples.all)}{/each}</div><Text as="h3">{name}</Text></div>{/each}</div>
      </Section>
      <Section title="Types" mark={String(kinds.length)} list="whole">
        {#snippet end()}<Text quiet>All from {examples.kinds[0]!.of}, so only the way it is made differs. The pop out has four looks, the thing itself six forms and the colours two.</Text>{/snippet}
        <div class="each">{#each made as { kind, name, of, at } (at)}<div class="pair">{@render still('examples.webp', `${called(kind)}, ${of}`, at, 10, examples.all)}<Text as="h3">{name ? `${called(kind)}: ${(name === 'TV' ? name : name.toLowerCase())}` : called(kind)}</Text><Text role="small" quiet>{kinds.find(([k]) => k === kind)![2]}</Text></div>{/each}</div>
      </Section>
      <Section title="Screen print" list="whole">
        {#snippet end()}<Text quiet>Goes on any sticker and with any finish. The older the title, the bigger the dots, unless you set a size under Stick. So are the colours.</Text>{/snippet}
        <div class="each">{#each layered as [id, says] (id)}<div class="pair"><canvas class="one still" aria-label={says} {@attach show(id)}></canvas><Text as="h3">{says}</Text></div>{/each}</div>
      </Section>
      <Section title="Finishes" mark={String(examples.finishes.length)} list="whole">
        {#snippet end()}<Text quiet>The same sticker each time. They move with the light on the wall, these are photographs.</Text>{/snippet}
        <div class="each">{#each examples.finishes as on, i (on)}<div class="pair"><div class:night={on === 'glow'}>{@render still('finishes.webp', printedOn[on]![0], i, examples.finishes.length, examples.finishes.length)}</div><Text as="h3">{printedOn[on]![0]}</Text><Text role="small" quiet>{printedOn[on]![1]}</Text></div>{/each}</div>
      </Section>
    </Page>
  {/if}
  {#if view === 'all'}
    <Page>
      {#each shown as { kind, name, says, of }, n (kind)}
        <Section title={name} mark={String(n + 1)} steps>
          {#snippet end()}<Text quiet>{says} {seconds(times[kind])} each.</Text>{/snippet}
          {#each of as { title, at, i } (at)}<button class="one" style:background-image={`url(${at}.webp)`} style:background-size={`400% ${Math.ceil(title.kinds.length / 4) * 100}%`} style:background-position={`${(i % 4) * 100 / 3}% ${title.kinds.length > 4 ? Math.floor(i / 4) * 100 / (Math.ceil(title.kinds.length / 4) - 1) : 0}%`} aria-label={`${title.name}, open its sheet`} title={title.name} onclick={() => open(at)}></button>{/each}
        </Section>
      {/each}
      <Section title="Ready-made cutouts" mark={String(library.ready.length)} steps high={2}>
        {#snippet end()}<Text quiet>Your Jellyfin has one for 989 of 1,814 movies and 18 of 964 shows. These are {library.ready.length} of them, three of which come straight from Fanart.</Text>{/snippet}
        {#each library.ready as name, i (i)}{@render still('ready.webp', name, i, 8, library.ready.length)}{/each}
      </Section>
      <Section title="The same, without the name" mark={String(library.who.length)} steps>
        {#snippet end()}<Text quiet>Where the name stands apart from who is on it, it comes off by itself.</Text>{/snippet}
        {#each library.who as name, i (i)}{@render still('who.webp', name, i, 10, library.who.length)}{/each}
      </Section>
      <Section title={`Our own, for the rest: ${done} of ${count.covers}`} steps high={2}>
        {#snippet end()}<Text quiet>{count.cover} from the cover, {count.wide} more from the wide picture behind the title.</Text>{/snippet}
        {#each library.clean as name, i (i)}{@render still('clean.webp', name, i, 10, library.clean.length)}{/each}
      </Section>
      <Section title="Not clean enough, so no cutout" steps>
        {#snippet end()}<Text quiet>{count.why.map(([why, n]) => `${why} ${n}`).join(', ')}.</Text>{/snippet}
        {#each library.failed as [name, why], i (i)}<div class="told"><div class="one still" role="img" aria-label={name} title={name} style:background-image="url(failed.webp)" style:background-size="1000% 200%" style:background-position={`${(i % 10) * 100 / 9}% ${Math.floor(i / 10) * 100}%`}></div><Text role="small" quiet>{why}</Text></div>{/each}
      </Section>
      {#each poor as { title, at } (at)}
        <Section title={title.name} steps>
          {#snippet end()}<Text quiet>{title.medium}, no artwork at all</Text>{/snippet}
          {#each title.kinds as kind, i (kind)}<button class="one" style:background-image={`url(${at}.webp)`} style:background-size={`400% ${Math.ceil(title.kinds.length / 4) * 100}%`} style:background-position={`${(i % 4) * 100 / 3}% ${title.kinds.length > 4 ? Math.floor(i / 4) * 100 / (Math.ceil(title.kinds.length / 4) - 1) : 0}%`} aria-label={`${kinds.find(([k]) => k === kind)![1]}, open its sheet`} onclick={() => open(at)}></button>{/each}
        </Section>
      {/each}
      <Section title="What it would take on your server" list="whole">
        <Stack gap="nest">
          <Text as="p" role="read" long>Ready-made cutouts cost nothing to find: they are already on your server, from Jellyfin’s Fanart plugin as far as I can tell. The rest is plain drawing: {seconds(Object.values(times).reduce((a, b) => a + b, 0))} for all {kinds.length} kinds of one title, done once and kept. This page’s were drawn in a browser. The app could do the same, or the server with @napi-rs/canvas (MIT). It also needs 29 free typefaces (Open Font License or Apache).</Text>
          <Text as="p" role="read" long>Only titles without a ready-made one need cutting: two small models and a program to run them. BiRefNet Lite (MIT, 192 MB) took {models[0].toFixed(1)} s a picture and IS-Net (Apache 2.0, 88 MB) {models[1].toFixed(1)} s, on four cores of the cloud computer I work on. I didn’t try it on your Mac mini. ONNX Runtime runs them (MIT). A third, PaddleOCR (Apache 2.0, 5 MB), finds lettering in a fifth of a second.</Text>
          <Text as="p" role="read" long>A cutout only counts when both models see the same figure, its edge is sharp, no lettering runs across it, and the cover doesn’t cut it off. A few of the {done} that passed still look wrong to me, such as a heart with a piece of lettering on it. They are left in, so you see what the rule really does.</Text>
        </Stack>
      </Section>
    </Page>
  {/if}
{/snippet}
{#snippet from()}<Button icon="image" bare label={told ? 'Hide what it’s made from' : 'What it’s made from'} pressed={told} onclick={() => (told = !told)} />{/snippet}
{#snippet rest()}<Button icon="moon" bare label={dark ? 'Lights on' : 'Lights off'} pressed={dark} onclick={lights} /><Button icon={loud ? 'volume' : 'muted'} bare label={loud ? 'Sound off' : 'Sound on'} onclick={hush} /><Button icon="refresh" bare label="Empty the wall" onclick={() => stickers.clear()} />{/snippet}
{#snippet choices(list: [string, string][], now: string, set: (value: string) => void)}{#each list as [value, label] (value)}<Cell {label} pressed={value === now} onclick={() => { set(value); relayer(); }} />{/each}{/snippet}
{#snippet howBig()}{@render choices(details, detail, (value) => (detail = value))}{/snippet}
{#snippet inWhat()}{@render choices(colourings, inks, (value) => (inks = value))}{/snippet}
{#snippet titles_()}<Button icon="user" label={heroes[hero]!.name} menu={which} /><Button icon="shuffle" bare={small} label="Another title" menu={pick} />{/snippet}
{#snippet printed()}
  <div class="foot">{#if small}{@render titles_()}{/if}<Button label="Screen print" pressed={printing} onclick={() => { printing = !printing; relayer(); }} />{#if printing}<Button label={small ? named(details, detail).split(' ')[0]! : named(details, detail)} menu={howBig} /><Button label={small ? 'Colours' : named(colourings, inks)} menu={inWhat} />{/if}</div>
  <Segmented label="What they are printed on" options={finishes} bind:value={finish} onchange={print} />
  <Button bare={small} icon="sparkle" label="Glitter" pressed={glitter} onclick={() => { glitter = !glitter; print(); }} />
  {#if small}{@render from()}{@render rest()}{/if}
  {#if foiled}<Segmented label="The colours holo and glitter shine in" options={foils} bind:value={foil} onchange={print} />{/if}
{/snippet}
{#snippet which()}{#each heroes as { name, back }, i (name)}<Cell label={name} art={back} value={String(on[i]!.length)} pressed={i === hero} onclick={() => void go(i)} />{/each}{/snippet}
{#snippet fills()}<Segmented label="How many are stuck on it" options={counts.map((n) => ({ value: String(n), label: told_(n), disabled: !!doing }))} bind:value={filled} onchange={() => run(fill(Number(filled)))} /><Button label="Run the whole test" busy={!!doing} onclick={() => run(test())} />{/snippet}
{#snippet pick()}{#each media as medium (medium)}<Cell label={medium} onclick={() => { void stickers.bring(draw(medium)); }} />{/each}{/snippet}
{#snippet bar()}
  <Dock at="top">
    {#snippet start()}<div class="foot"><Segmented label="What to look at" options={views} bind:value={() => view, look} /></div>{/snippet}
    {#snippet end()}{#if view === 'wall'}<Stack across gap="nest">{#if !small}{@render titles_()}{/if}{#if !small}{@render from()}{/if}{#if !small}{@render rest()}{/if}</Stack>{/if}{/snippet}
    {#snippet beside()}{/snippet}
    {#snippet under()}{#if view === 'wall' && small}<div class="foot">{@render printed()}</div>{:else if view === 'stress' && small}<div class="foot">{@render fills()}</div>{/if}{/snippet}
  </Dock>
  {#if view === 'wall' && !small}<Dock at="bottom" wide><div class="foot">{@render printed()}</div></Dock>{:else if view === 'stress' && !small}<Dock at="bottom" wide><div class="foot">{@render fills()}</div></Dock>{/if}
{/snippet}

<Frame {content} {bar} />

<style>
  .wall { position: relative; height: 100svh; overflow: hidden; isolation: isolate; user-select: none; -webkit-user-select: none; }
  .wall.away { position: fixed; inset: 0; visibility: hidden; }
  .moves, .hands { position: absolute; inset: 0; }
  .hands { touch-action: none; pointer-events: auto; }
  .away .hands { pointer-events: none; }
  img { position: absolute; inset: calc(-1 * var(--space-nest)); width: calc(100% + 2 * var(--space-nest)); height: calc(100% + 2 * var(--space-nest)); object-fit: cover; pointer-events: none; opacity: 0; transition: opacity var(--motion); }
  img.shown { opacity: 1; }
  .dark img.shown { opacity: var(--opacity-hover); }
  .busy .hands { pointer-events: none; }
  .ask { position: absolute; z-index: 1; width: calc(var(--size-panel) * 0.7); }
  .stress { width: var(--size-panel); }
  .table { display: grid; gap: var(--space-tight) var(--space-nest); grid-template-columns: repeat(5, auto); }
  .table > div { display: contents; }
  .table span { text-align: end; }
  .table span:first-child { text-align: start; }
  .who { position: absolute; left: var(--space-edge); bottom: calc(var(--space-section) + var(--size-control)); pointer-events: none; transition: opacity var(--motion); }
  /* A name has to be read on a wall full of stickers, so there is shade under it. */
  .who::before { content: ''; position: absolute; z-index: -1; inset: calc(-1 * var(--space-section)); inset-inline-end: calc(-2 * var(--space-section)); background: radial-gradient(closest-side at 40% 50%, var(--fill-shade) 60%, transparent); }
  .who.hand, .dark .who { opacity: var(--opacity-off); }
  .face { width: var(--size-dial); height: var(--size-dial); }
  .foot { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--space-nest); pointer-events: none; }
  .made { position: absolute; top: calc(var(--space-edge) + var(--size-control) + var(--space-gap)); left: var(--space-edge); width: calc(var(--size-panel) * 0.9); transition: opacity var(--motion); }
  .made.hand { opacity: var(--opacity-off); pointer-events: none; }
  .inner { padding: var(--space-gap); }
  figure { margin: 0; min-width: 0; flex: 1; text-align: center; }
  .from, .picked { display: flex; gap: var(--space-nest); }
  .from figure { flex: 0 1 25%; }
  .source { width: 100%; aspect-ratio: 180 / 120; background: var(--fill-quiet) no-repeat; border-radius: var(--space-nest); }
  .pulled { display: flex; height: var(--size-icon); border-radius: var(--radius-round); overflow: hidden; }
  .pulled span { flex-basis: 0; min-width: 2px; }
  .picked { gap: var(--space-tight); }
  .swatch { height: var(--size-control-small); border-radius: var(--space-nest); }
  .row { display: grid; grid-template-columns: var(--size-panel) minmax(0, 1fr); gap: var(--space-section); align-items: center; }
  .facts { min-width: 0; }
  .pieces { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: var(--space-gap); }
  .pieces.four { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .pieces.eight { grid-template-columns: repeat(8, minmax(0, 1fr)); gap: var(--space-nest); }
  .versions { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: var(--space-gap); }
  .pairs, .each { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-section) var(--space-gap); }
  .set { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--space-section) var(--space-gap); }
  .each { grid-template-columns: repeat(5, minmax(0, 1fr)); }
  .pair { min-width: 0; text-align: center; }
  .two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-nest); }
  .pair .one { width: 100%; height: auto; aspect-ratio: 1; }
  .flat .one { margin-block: -5%; }
  .night { border-radius: var(--radius); background: var(--fill-shade); }
  .version { display: block; width: 100%; aspect-ratio: 340 / 640; padding: 0; border: 0; border-radius: var(--radius); background: no-repeat; cursor: pointer; }
  .version:focus-visible { outline: var(--size-line) solid var(--ink); }
  .pieces .one { width: 100%; max-width: var(--size-card); height: auto; aspect-ratio: 1; }
  .foot > :global(*) { pointer-events: auto; }
  .one { flex: none; width: var(--size-card); height: var(--size-card); padding: 0; border: 0; border-radius: var(--radius); background: no-repeat; cursor: pointer; }
  .one.still { cursor: default; }
  .one:focus-visible { outline: var(--size-line) solid var(--ink); }
  .told { flex: none; text-align: center; }
  @media (max-width: 760px) { .set { grid-template-columns: repeat(2, minmax(0, 1fr)); } .pairs { grid-template-columns: minmax(0, 1fr); } .each { grid-template-columns: repeat(2, minmax(0, 1fr)); } .versions { grid-template-columns: repeat(8, 45%); overflow-x: auto; scrollbar-width: none; } .pieces.eight { grid-template-columns: repeat(4, minmax(0, 1fr)); } .pieces.four { grid-template-columns: repeat(2, minmax(0, 1fr)); } .foot { max-width: calc(100vw - 2 * var(--space-edge)); } .row { grid-template-columns: minmax(0, 1fr); gap: var(--space-gap); } .made { top: calc(3 * var(--space-section) + 4 * var(--size-control)); right: var(--space-edge); width: auto; } .who { top: calc(2 * var(--space-section) + 4 * var(--size-control)); bottom: auto; } .who.low, .made.low { translate: 0 calc(var(--size-control) + var(--space-nest)); } }
</style>
