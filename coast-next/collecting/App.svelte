<!-- A few pretend evenings of collecting: watch, earn, open, turn over, make better ones, trade, stick, keep a streak. -->
<script lang="ts">
  import { tick } from 'svelte';
  import { Button, Caption, Card, Cell, Cells, Dock, Edge, Frame, Hero, Page, Section, Segmented, Stack, Stage, Text, lasts, type CardBadge, type Corners, type NoteContent } from '../../coastal';
  import { people } from '../hub/people';
  import mira from '../notes/faces/mira.svg?url';
  import { Game } from './game.svelte';
  import type { Moment } from './moment';
  import { agrees, everything, fusable, full, spare, type Drawn } from './rules';
  import Says from './Says.svelte';
  import { art } from './art';
  import { cardOf, mixed, rarities, showOf, shows, stickerOf, tiers, type CardId, type StickerId } from './shows';
  import { Table, type Pack, type Printed } from './table/table';
  import Wall from './Wall.svelte';

  const game = new Game(), table = new Table(), me = people[1]!;
  type Place = 'tonight' | 'packs' | 'decks' | 'trade' | 'profile';
  const places = [{ value: 'tonight', label: 'Tonight', icon: 'home' }, { value: 'packs', label: 'Packs', icon: 'sparkle' }, { value: 'decks', label: 'Decks', icon: 'layers' }, { value: 'trade', label: 'Trade', icon: 'friends' }, { value: 'profile', label: 'Profile', icon: 'user' }] as const;
  let place = $state<Place>('tonight'), moment = $state.raw<Moment>(), up = $state(false), rests = $state(0);
  let notes = $state.raw<NoteContent[]>([]), said = $state<NoteContent>(), stands = $state(0);
  const say = (note: NoteContent) => { notes = [note, ...notes.filter(({ id }) => id !== note.id)]; };

  const coins = (many: number) => `${many} ${many === 1 ? 'coin' : 'coins'}`;
  const nights = (many: number) => `${many} ${many === 1 ? 'night' : 'nights'}`;
  const printed = (id: CardId, tier: number, hidden = game.hidden(id)): Printed => { const card = cardOf(id); return { card, show: showOf(card.show), finish: tiers[tier]!.finish, rarity: card.rarity, hidden }; };

  /* What has the whole screen */
  async function to(next?: Moment) {
    if (!next) { if (place === 'packs') return shelf(); return leave(); }
    const before = moment; moment = next; await tick(); up = true; table.canvas.style.opacity = '1';
    if (!before) await tick();
  }
  /** What is drawn fades with the dark behind it, and is gone after that. */
  function leave() { up = false; table.canvas.style.opacity = '0'; setTimeout(() => { if (!up && moment?.kind !== 'watch') moment = undefined; }, 300); }
  const go = (where: Place) => { place = where; held = undefined; scrollTo(0, 0); if (where === 'packs') void shelf(); else if (up) void leave(); };
  $effect(() => { if (!up) return; const keys = (event: KeyboardEvent) => { if (event.key === 'Escape' && moment?.kind !== 'shelf' && !busy) void to(); }; addEventListener('keydown', keys); return () => removeEventListener('keydown', keys); });

  const draws = (host: HTMLElement) => table.on(host);

  /* Watching */
  let ends = $state(false), clock: ReturnType<typeof setTimeout>;
  function watch(show: string) { game.watch(show); ends = false; void to({ kind: 'watch' }); clearTimeout(clock); clock = setTimeout(() => (ends = true), 2600); }
  const after = $derived(game.after && { ...game.after, on: cardOf(game.after.card), of: showOf(game.after.show) });

  /* Packs */
  let slots = $state<Record<string, HTMLElement | undefined>>({});
  const packOf = (id: string, show: string, whole = false): Pack => show === everything
    ? { id, art: art('ring-road'), wide: art('ring-road-wide'), tint: mixed, title: 'A bit of\neverything', says: '3 cards', slot: () => slots[id] }
    : { id, art: showOf(show).cards[whole ? showOf(show).cards.length - 1 : 0]!.tall, wide: showOf(show).cards[0]!.wide, logo: showOf(show).logo, tint: showOf(show).tint, says: whole ? '5 cards' : '3 cards', seal: whole ? ['Season', 'finished'] : undefined, slot: () => slots[id] };
  const shelved = $derived([
    ...game.owned.slice(0, 2).map((pack) => ({ id: pack.id, show: pack.show, name: pack.season ? `${showOf(pack.show).short}, season 1` : game.name(pack.show), why: pack.season ? 'For finishing it' : 'Yours, still closed', pack, coins: 0 })),
    ...[...game.tonight.map(({ id }) => id), everything].map((show) => { const { coins, why } = game.cost(show); return { id: show, show, name: game.name(show), why, coins, pack: undefined }; }),
  ]);
  async function shelf() {
    await to({ kind: 'shelf' }); await tick();
    void table.behind(art('low-water-wide'), 0.12);
    await table.shelf(shelved.map(({ id, show, pack }) => packOf(id, show, pack?.season)), take);
  }
  function take(id: string) {
    const one = shelved.find((one) => one.id === id); if (!one || moment?.kind !== 'shelf') return;
    if (one.pack) return void open(one.pack, id);
    if (game.coins < one.coins) return say({ id: 'poor', title: `That’s ${coins(one.coins - game.coins)} more than you have`, line: 'An episode gives you 2', icon: 'play', stays: lasts.read });
    const pack = game.buy(one.show); if (pack) void open(pack, id);
  }
  function buy(show: string) { const pack = game.buy(show); if (pack) void open(pack); }

  let step = $state<'tear' | 'out' | 'turn' | 'all'>('tear'), at = $state(0), busy = $state(false), news = $state.raw<boolean[]>([]);
  async function open(pack: Game['owned'][number], id = pack.id) {
    step = 'tear'; at = 0; busy = false; const { show, season, inside } = pack, prints = inside.cards.map(({ card, tier }) => printed(card, tier));
    await to({ kind: 'open', pack });
    if (!(await table.open(id, packOf(id, show, season), prints))) return;
    busy = true; step = 'out'; const got = game.open(pack); news = got.news; filled = got.full;
    await table.out(prints); await on();
    table.down = () => void on();
  }
  let filled = $state.raw<typeof shows>([]);
  /** The next card, and after the last one all of them. */
  async function on() {
    if (moment?.kind !== 'open' || step === 'all') return; const { cards } = moment.pack.inside;
    if (step === 'turn' && busy) return;
    busy = true; step = 'turn'; const many = at; if (many >= cards.length) step = 'all'; else at = many + 1;
    await table.next(); busy = false; rests += 1;
    if (many >= cards.length) for (const one of filled) say({ id: `full-${one.id}`, title: `${one.name} is complete`, line: 'Its name is yours as a sticker', art: stickerOf(one.id).art, stays: lasts.read });
  }
  const turned = $derived(moment?.kind === 'open' && at ? { ...moment.pack.inside.cards[at - 1]!, fresh: news[at - 1] } : undefined);
  const how = ({ card, tier }: Drawn) => `${tiers[tier]!.name}, ${rarities[cardOf(card).rarity].name.toLowerCase()}`;

  /* One card */
  async function show(id: CardId, turns = false) { const tier = game.best(id); await to({ kind: 'card', card: id, tier, turns }); busy = turns; await table.show(printed(id, tier, turns || game.hidden(id))); if (turns) { await table.reveal(); busy = false; } }
  async function better(id: CardId) { const before = fusable(game.have, id), next = game.fuse(id); if (next === undefined) return; await to({ kind: 'fuse', card: id, to: next }); busy = true; await table.fuse(printed(id, before), tiers[next]!.finish); busy = false; }
  const counts = (id: CardId) => (game.have[id] ?? []).map((n, i) => n && `${n} ${tiers[i]!.name}`).filter(Boolean).join(', ');
  const fuses = (id: CardId) => { const tier = fusable(game.have, id); return tier < 0 || game.hidden(id) ? undefined : `Turn two ${tiers[tier]!.name} into one ${tiers[tier + 1]!.name}`; };

  const where: Corners = { 'top-left': ['better'], 'top-right': ['many'], 'bottom-left': ['tier'] };
  const badges = (id: CardId): CardBadge[] => {
    const many = game.many(id), best = game.best(id); if (!many) return [];
    return [...(many > 1 ? [{ id: 'many', label: `×${many}` }] : []), ...(fuses(id) ? [{ id: 'better', label: 'Two make a better one', icon: 'sparkle', bare: true } as CardBadge] : []), ...(best > 0 ? [{ id: 'tier', label: tiers[best]!.name }] : [])];
  };

  /* Trading */
  let theirs = $state<CardId>(), mine = $state<CardId>();
  const hers = $derived(spare(game.mira)), yours = $derived(spare(game.have));
  const pair = $derived.by(() => { const a = yours.find(({ card }) => card === mine), b = hers.find(({ card }) => card === theirs); return a && b ? { a, b, yes: agrees(a, b, game.mira) } : undefined; });
  async function trade() {
    if (!pair?.yes) return; const { a, b } = pair, before = printed(a.card, a.tier), gets = printed(b.card, b.tier);
    const all = game.trade(a, b); await to({ kind: 'trade', mine: a, theirs: b }); busy = true; mine = theirs = undefined; await table.trade(before, gets); busy = false;
    for (const one of all) say({ id: `full-${one.id}`, title: `${one.name} is complete`, line: 'Its name is yours as a sticker', art: stickerOf(one.id).art, stays: lasts.read });
  }

  /* Stickers and days */
  let held = $state<StickerId>();
  const piles = $derived([...new Set(game.stickers)].map((id) => ({ ...stickerOf(id), many: game.stickers.filter((one) => one === id).length })));
  const send = (id: StickerId) => { game.send(id); say({ id: `sent-${Date.now()}`, title: `${stickerOf(id).name} is on its way to Mira`, line: 'It left your pile, and it says it came from you', art: stickerOf(id).art, stays: lasts.read }); };
  function sleep(skip = false) {
    game.sleep(skip); scrollTo({ top: 0, behavior: 'smooth' });
    if (game.gift) say({ id: 'gift', title: 'Mira sent you a sticker', line: '“This is so you.”', faces: [{ name: 'Mira', art: mira }], actions: [{ text: 'Stick it on', tone: 'success', run: () => { notes = notes.filter(({ id }) => id !== 'gift'); go('profile'); void tick().then(() => (held = 'onemore')); } }], stays: lasts.read });
  }

  const week = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const today = $derived(week[game.day % 7]!);
  const todo = $derived([
    { id: 'watch', label: 'Watch an episode', line: 'It pays 2 coins', run: () => watch(game.tonight[0]!.id) },
    { id: 'pack', label: 'Open a pack', line: 'Cheapest right after an episode', run: () => go('packs') },
    { id: 'fuse', label: 'Make one good card out of two', line: 'Dark Side is there twice', run: () => { go('decks'); void show('dark-side'); } },
    { id: 'trade', label: 'Trade with Mira', line: 'Mira has doubles too', run: () => go('trade') },
    { id: 'stick', label: 'Stick a sticker on your profile', line: 'It never comes off', run: () => go('profile') },
    { id: 'streak', label: 'Miss a night, then buy it back', line: 'The longer you wait, the dearer', run: () => sleep(true) },
  ]);
  const head = $derived(game.tonight[0]!), ahead = $derived(game.next(head.id));
</script>

{#snippet tonight()}
  <Hero titles={[{ id: `${head.id}-${ahead.id}`, name: head.name, logo: head.title, art: ahead.wide, tint: head.tint, facts: [head.year, head.genre, `Episode ${ahead.episode! + 1} of ${head.episodes}`], story: game.over(head.id) ? 'You’ve seen all of it. Watching it again is fun, but it pays nothing.' : `Tonight: ${ahead.name}.`, note: game.over(head.id) ? undefined : '2 coins when it ends' }]}>
    {#snippet actions()}<Button material="clear" icon="play" label="Watch it" onclick={() => watch(head.id)} />{/snippet}
  </Hero>
{/snippet}
{#snippet wall()}<Wall {game} {table} art={art('ring-road-wide')} name={me.name} face={me.face!} line={`${nights(game.streak)} in a row, ${nights(game.longest)} at best`} bind:held />{/snippet}

{#snippet lost()}
  <Cells title="Your streak broke" message="Only the count is gone. Everything you earned stays, and so does your longest.">
    <Cell icon="fire" label={`Get your ${nights(game.lost!.nights)} back`} line={game.lost!.days < game.prices.length ? `${coins(game.toll)} today, ${game.prices[game.lost!.days]} tomorrow, gone after ${game.prices.length} days` : `${coins(game.toll)}, and today is the last day`}><Button size="small" tinted label={`Pay ${coins(game.toll)}`} disabled={game.coins < game.toll} onclick={game.save} /></Cell>
  </Cells>
{/snippet}

{#snippet content()}
  {#if place === 'tonight'}
    <Page hero={tonight}>
      {#if game.lost}<Section title="Streak" list alone>{@render lost()}</Section>{/if}
      <Section title="Try all of it" list>
        <Cells label="What there is to try">{#each todo.slice(0, 3) as { id, label, line, run } (id)}<Cell {label} {line} pressed={!!game.done[id]} onclick={run} />{/each}</Cells>
        <Cells label="And more">{#each todo.slice(3) as { id, label, line, run } (id)}<Cell {label} {line} pressed={!!game.done[id]} onclick={run} />{/each}</Cells>
        <Cells label={`${today} night`}>
          <Cell icon="moon" label="Go to bed" line={`It’s ${today}. Tomorrow makes ${nights(game.streak + 1)} in a row`} onclick={() => sleep()} />
          <Cell icon="eyeOff" label="Skip a night" line="You never open Coast that day" onclick={() => sleep(true)} />
          <Cell icon="fire" label={`${nights(game.streak)} in a row`} line={`Your longest is ${game.longest}. Every seventh gives a sticker`} />
        </Cells>
      </Section>
      <Section title="Also on tonight">
        {#each game.tonight.slice(1) as one (one.id)}{@const next = game.next(one.id)}<Card shape="wide" caption name={one.name} line={game.over(one.id) ? 'Seen all of it' : `Episode ${next.episode! + 1}, ${next.name}`} art={next.wide} onclick={() => watch(one.id)} />{/each}
      </Section>
    </Page>
  {:else if place === 'decks'}
    <Page>
      {#each shows as one (one.id)}
        {@const have = one.cards.filter(({ id }) => game.many(id)).length}
        <Section title={full(game.have, one.id) ? `${one.name}, complete` : `${one.name}, ${have} of ${one.cards.length}`}>
          {#each one.cards as { id, tall, line } (id)}
            {@const has = game.many(id) > 0}{@const hidden = has && game.hidden(id)}
            <Card caption name={game.says(id)} line={hidden ? 'Turns over once you’ve seen it' : has ? line : 'Not yet'} icon="layers" art={hidden ? one.back : has ? tall : undefined} badges={badges(id)} corners={where} onclick={has ? () => show(id) : undefined} />
          {/each}
        </Section>
      {/each}
    </Page>
  {:else if place === 'trade'}
    <Page>
      <Section title="Mira has these twice" list="cards">
        {#each hers as { card, tier } (card)}{@const one = cardOf(card)}<Card caption name={game.says(card)} line={game.many(card) ? 'You have it' : `${showOf(one.show).short}, you’re missing it`} art={game.hidden(card) ? showOf(one.show).back : one.tall} badges={tier ? [{ id: 'tier', label: tiers[tier]!.name }] : []} corners={where} picked={theirs === card} onclick={() => (theirs = theirs === card ? undefined : card)} />{/each}
      </Section>
      <Section title="You have these twice" list="cards">
        {#each yours as { card, tier } (card)}{@const one = cardOf(card)}<Card caption name={game.says(card)} line={game.many(card) && !(game.mira[card] ?? []).some(Boolean) ? 'Mira is missing it' : showOf(one.show).short} art={game.hidden(card) ? showOf(one.show).back : one.tall} badges={tier ? [{ id: 'tier', label: tiers[tier]!.name }] : []} corners={where} picked={mine === card} onclick={() => (mine = mine === card ? undefined : card)} />{:else}<Text role="read" quiet>Nothing twice right now. The next pack may change that.</Text>{/each}
      </Section>
    </Page>
  {:else if place === 'profile'}
    <Page hero={wall}>
      <Section title={piles.length ? 'Your stickers' : 'No stickers left, every pack has one'}>
        {#each piles as { id, name, art, many } (id)}<Card shape="square" caption {name} line={many > 1 ? `${many} of them` : 'Stick it on, or give it away'} {art} onclick={() => (held = id)}>{#snippet menu()}<Cell icon="user" label="Stick it on" line="For good" onclick={() => (held = id)} /><Cell icon="send" label="Give it to Mira" onclick={() => send(id)} />{/snippet}</Card>{/each}
      </Section>
      {#if game.lost}<Section title="Streak" list alone>{@render lost()}</Section>{/if}
    </Page>
  {/if}
{/snippet}

{#snippet stage()}
  {#if moment?.kind === 'watch' && after}
    <Stage art={after.on.wide} open={up} ongone={() => { if (!up) moment = undefined; }}><div class="foot"></div>
      {#if !ends}<Says title={after.on.name} line={`${after.of.name}, ${after.on.line.toLowerCase()}`} />
      {:else}
        {@const cost = game.cost(after.show)}
        <Says title={after.finished ? `You finished ${after.of.name}` : after.turns ? '2 coins, and a card you can turn over now' : game.after && !game.over(after.show) ? '2 coins for watching' : 'The end'} line={after.finished ? 'That gives 2 coins and a better pack: five cards, only from this season' : after.turns ? `You had the card of ${after.on.name} before you saw it` : `You have ${coins(game.coins)}. A ${after.of.short} pack is ${cost.coins} until midnight`}>
          {#if after.finished}<Button tinted icon="sparkle" label="Open it" onclick={() => open(game.owned[0]!)} />
          {:else if after.turns}<Button tinted icon="layers" label="Turn it over" onclick={() => show(after.card, true)} />
          {:else}<Button tinted icon="sparkle" label={`Open a pack for ${cost.coins}`} disabled={game.coins < cost.coins} onclick={() => buy(after.show)} />{/if}
          <Button label="Not now" onclick={() => to()} />
        </Says>
      {/if}
    </Stage>
  {:else if moment}
    <Stage open={up} label="Your cards" {rests} draw={draws}><div class="scene" class:up>
      {#if moment.kind === 'shelf'}
        <div class="shelf" style:--many={shelved.length}>
          {#each shelved as { id, name, why, coins: cost, pack } (id)}
            <div class="one"><div class="slot" bind:this={slots[id]}></div>
              <Stack center gap="tight"><Text role="title">{name}</Text><Text role="small" quiet>{why}</Text></Stack>
              <div class="does"><Button label={pack ? 'Open it' : coins(cost)} tinted={!!pack || game.coins >= cost} disabled={!pack && game.coins < cost} onclick={() => take(id)} /></div>
            </div>
          {/each}
        </div>
      {:else if moment.kind === 'open'}
        {#if step === 'tear'}<Says title="Pull along the top" line="From left to right"><Button label="Tear it for me" onclick={() => table.pullAll?.()} /></Says>
        {:else if step === 'turn' && turned}
          {@const hidden = game.hidden(turned.card)}
          <Says title={busy ? undefined : game.says(turned.card)} line={busy ? undefined : hidden ? 'You haven’t seen this one, so it stays face down until you have' : `${how(turned)}${turned.fresh ? ', new' : `, you have ${game.many(turned.card)} now`}`}>
            <Button tinted label={at < moment.pack.inside.cards.length ? 'Next card' : 'See them all'} disabled={busy} onclick={on} />
          </Says>
        {:else if step === 'all'}
          {@const { sticker, cards } = moment.pack.inside}{@const twice = cards.find(({ card }) => fuses(card))}
          <Says title={sticker ? `And a sticker: ${stickerOf(sticker).name}` : 'All yours'} line="They’re in your decks now" art={sticker && stickerOf(sticker).art}>
            {#if twice}<Button tinted icon="sparkle" label={fuses(twice.card)!} onclick={() => better(twice.card)} />{/if}
            <Button label="Put them away" tinted={!twice} onclick={() => to()} />
          </Says>
        {/if}
      {:else if moment.kind === 'card'}
        {@const { card, turns } = moment}{@const more = fuses(card)}
        <Says title={turns && busy ? cardOf(card).name : game.says(card)} line={game.hidden(card) ? 'It turns over by itself once you’ve seen it' : `${rarities[cardOf(card).rarity].name}. You have ${counts(card)}`}>
          {#if more}<Button tinted icon="sparkle" label={more} disabled={busy} onclick={() => better(card)} />{/if}
          <Button label="Put it away" disabled={busy} onclick={() => to()} />
        </Says>
      {:else if moment.kind === 'fuse'}
        {@const { card, to: tier } = moment}{@const more = fuses(card)}
        <Says title={busy ? cardOf(card).name : `${cardOf(card).name}, ${tiers[tier]!.name}`} line={busy ? 'Two become one' : `You have ${counts(card)}`}>
          {#if more}<Button tinted icon="sparkle" label={more} disabled={busy} onclick={() => better(card)} />{/if}
          <Button label="Put it away" disabled={busy} onclick={() => to()} />
        </Says>
      {:else if moment.kind === 'trade'}
        {@const { theirs, mine } = moment}
        <Says title={busy ? 'Mira said yes' : game.says(theirs.card)} line={busy ? `${game.says(mine.card)} for ${game.says(theirs.card)}` : game.hidden(theirs.card) ? 'It’s yours, and it turns over once you’ve seen it' : `${how(theirs)}, from Mira`}>
          <Button label="Put it away" disabled={busy} onclick={() => to()} />
        </Says>
      {/if}
    </div></Stage>
  {/if}
{/snippet}

{#snippet bar()}
  <Dock at="top" shown={!up || moment?.kind === 'shelf'}>
    {#snippet start()}<Segmented label="Get round" options={[...places]} bind:value={() => place, (to) => go(to as Place)} />{/snippet}
    {#snippet end()}<Stack across><Button icon="fire" label={`${game.streak}`} changes hint={`${nights(game.streak)} in a row`} /><Button label={coins(game.coins)} changes hint="An episode gives you 2" /></Stack>{/snippet}
  </Dock>
{/snippet}
{#snippet player()}
  <Dock at="bottom" shown={place === 'trade' && !up && !!(mine || theirs)}>
    <Stack center><Button wide tinted={!!pair?.yes} icon="friends" disabled={!pair?.yes} label={!pair ? (theirs ? 'Now pick one of yours' : 'Now pick one of Mira’s') : pair.yes ? `Trade ${game.says(pair.a.card)} for ${game.says(pair.b.card)}` : 'Mira wants something better for that one'} onclick={trade} /></Stack>
  </Dock>
{/snippet}
{#snippet blur()}<Edge at="bottom" by="focus" shade shown={!!said} {stands} />{/snippet}
{#snippet toast()}<Caption {notes} bind:saying={said} bind:stands onleave={(note) => (notes = notes.filter((one) => one.id !== note.id))} />{/snippet}

<Frame {content} stage={moment ? stage : undefined} {bar} {blur} {player} {toast} />

<style>
  .scene { opacity: 0; transition: opacity var(--motion); }
  .up { opacity: 1; }
  .foot { position: absolute; inset: 50% 0 0; background: linear-gradient(transparent, var(--canvas)); }
  .shelf { position: absolute; inset: var(--reach-blur) var(--space-edge) var(--space-edge); display: grid; grid-template-columns: repeat(var(--many), minmax(0, var(--size-panel))); justify-content: center; gap: var(--space-edge); align-items: center; pointer-events: none; }
  .one { display: grid; gap: var(--space-gap); justify-items: center; text-align: center; }
  .slot { width: 100%; height: 46svh; }
  .does { pointer-events: auto; }
</style>
