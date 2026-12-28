<!-- Someone's page, in one of the six ways: what stands on top of it, and which rows follow in which order. Nothing is drawn here. -->
<script lang="ts">
  import { Button, Empty, Hero, Page, Section, type Featured } from '../../coastal';
  import * as pool from '../row-styles/pool';
  import { games, kinds, thing, type Kind, type Of, type Person, type Shares, type Thing } from './data';
  import Row, { filled, kindOf, type RowId } from './Row.svelte';
  let { n, who, kind, shares, part, all, aside = false, guest = false, onfriend, onguest, onkind }: {
    n: number; who: Person; kind: Kind; shares: Shares;
    /** What is chosen at the foot, for a way that has something there. */
    part: string;
    all: (of: Of) => string;
    aside?: boolean;
    /** Your own page as your friends see it. */
    guest?: boolean;
    onfriend: () => void; onguest: () => void; onkind: (kind: Kind) => void;
  } = $props();
  const you = $derived(who.id === 'you'), closed = $derived(shares === 'none');

  const orders: Record<number, Record<string, RowId[]>> = {
    1: { '': ['watching', 'ten', 'lately', 'stars', 'kept', 'lists', 'albums', 'nights', 'stats', 'friends'] },
    2: { '': ['again', 'loves', 'stars', 'worlds', 'years', 'actors', 'lists', 'albums', 'stats', 'watching'] },
    3: { '': ['lately', 'watching', 'waits', 'reading', 'playing', 'albums', 'kept', 'nights', 'stats', 'loves'] },
    4: { now: ['watching', 'lately', 'waits', 'albums'], loves: ['ten', 'loves', 'stars', 'worlds', 'actors'], lists: ['lists', 'again', 'years'], together: ['nights', 'kept', 'friends'], stats: ['stats'] },
    5: { all: ['loves', 'watching', 'reading', 'albums', 'playing', 'stats'], screen: ['watching', 'again', 'loves', 'stars', 'years', 'worlds', 'actors'], music: ['albums', 'loves', 'lately'], book: ['reading', 'loves', 'lately', 'lists'], game: ['playing', 'loves', 'lately'] },
    6: { them: ['ten', 'watching', 'lately', 'stars', 'lists', 'kept', 'stats'], both: ['fresh', 'same', 'loved', 'nights', 'apart'], you: ['ten', 'watching', 'lately', 'stars', 'lists', 'kept', 'stats'], friends: ['friends', 'nights', 'kept', 'loved'] },
    7: { page: ['watching', 'lately', 'ten', 'waits', 'reading', 'albums', 'playing', 'kept'], loves: ['again', 'loves', 'stars', 'worlds', 'years', 'actors', 'lists'], together: ['fresh', 'same', 'loved', 'nights', 'apart', 'friends'], friends: ['friends', 'nights', 'loved'], stats: ['stats'] },
  };
  /** At the foot of the fifth, a kind is what is chosen there. */
  const of = $derived(n === 5 ? (part as Kind) : kind);
  const order = $derived(orders[n]![part] ?? Object.values(orders[n]!)[0]!);
  /** A kind that was asked for brings its own row up first. */
  const rows = $derived((n === 7 && of !== 'all' ? order.toSorted((a, b) => Number(kindOf[b] === of) - Number(kindOf[a] === of)) : order).filter((row) => filled(row, who, of, shares)));

  const picture = (id: string, art: { art?: string; wall?: string[]; tint?: string }, more: Partial<Featured> = {}): Featured => ({ id: `${who.id} ${id}`, name: who.name, face: who.face, facts: who.facts, story: who.story, ...art, ...more });
  const from = (title: Person['behind']) => ({ art: title.large ?? pool.wideOf(title), tint: title.tint ?? undefined });
  const wall = (list: Thing[], many = 18) => ({ wall: Array.from({ length: many }, (_, i) => list[i % list.length]!.art) });
  const doing = $derived(who.now), note = $derived(you || shares !== 'all' ? undefined : `Watching ${doing.title.name}`);
  const titles = $derived.by((): Featured[] => {
    if (closed) return [picture('closed', from(who.behind), { facts: ['Friends since 2022'], story: `${who.name} keeps this page private.` })];
    if (n === 2) return [picture('loves', wall(who.loves), { note })];
    if (n === 3 && (you || shares === 'all')) {
      const game = who.playing[0]!;
      return [
        { ...picture('now', from(doing.title)), name: doing.title.name, logo: doing.title.logo ?? undefined, path: `${who.name} is watching`, facts: [doing.line, doing.left], story: undefined },
        ...(games.length ? [{ ...picture('plays', { art: game.wide }), name: game.name, path: `${who.name} is playing`, facts: [`${game.left ?? 6} hr to go`], story: undefined }] : []),
      ];
    }
    if (n === 7) {
      const lots = { screen: who.again.map((title) => thing(title)), music: who.played, book: who.reading, game: who.playing };
      if (part === 'together') return [picture('both', from(pool.one('practical-magic-2', 6)), { name: `You and ${who.name}`, facts: ['88% alike', '14 nights together', 'Friends since 2022'], story: undefined })];
      if (part === 'friends') return [picture('friends', from(pool.one('avengers-endgame', 6)), { facts: ['9 friends', '4 online'], story: undefined })];
      if (part === 'stats') return [picture('stats', from(who.again[2]!))];
      if (of !== 'all') return [picture(of, wall(lots[of]))];
      if (part === 'loves') return [picture('loves', wall(who.loves))];
      const live = shares === 'all' && !guest;
      return [picture('page', from(who.behind), { note: live && !you ? `Watching ${doing.title.name}` : undefined }), ...(live ? [{ ...picture('now', from(doing.title)), name: doing.title.name, logo: doing.title.logo ?? undefined, path: `${who.name} is watching`, facts: [doing.line, doing.left], story: undefined }] : [])];
    }
    if (n === 4) return [part === 'loves' ? picture('loves', wall(who.loves)) : part === 'lists' ? picture('lists', from(who.again[0]!)) : part === 'together' ? picture('together', from(who.again[1]!)) : part === 'stats' ? picture('stats', from(who.again[2]!)) : picture('now', from(who.behind), { note })];
    if (n === 5) return [part === 'music' ? picture('music', wall(who.played)) : part === 'book' ? picture('book', wall(who.reading)) : part === 'game' ? picture('game', wall(who.playing)) : part === 'screen' ? picture('screen', from(who.again[0]!)) : picture('all', wall(who.loves))];
    if (n === 6 && part === 'both') return [picture('both', from(pool.one('practical-magic-2', 6)), { name: `You and ${who.name}`, facts: ['88% alike', '14 nights together', 'Friends since 2022'], story: undefined })];
    if (n === 6 && part === 'friends') return [picture('friends', from(pool.one('avengers-endgame', 6)), { facts: ['9 friends', '4 online'], story: undefined })];
    return [picture('page', from(who.behind), { note })];
  });
</script>

{#snippet hero()}
  <Hero {titles} full={closed}>{#snippet actions(title)}
    {#if closed}<Button material="clear" icon="send" label="Ask to see it" onclick={() => {}} /><Button bare material="none" icon="chat" label="Message" onclick={() => {}} />
    {:else if you && !guest}
      {#if title.path}<Button material="clear" icon="play" label="Continue" onclick={() => {}} />{:else}<Button material="clear" icon="settings" label="Edit" onclick={() => {}} />{/if}
      <Button bare material="none" icon="eye" label="See it as a friend" onclick={onguest} /><Button bare material="none" icon="share" label="Share" onclick={() => {}} />
    {:else if you}<Button material="clear" icon="eyeOff" label="Back to yours" onclick={onguest} />
    {:else}
      {#if title.path?.endsWith('playing')}<Button material="clear" icon="gamepad" label="See the game" onclick={() => {}} />{:else}<Button material="clear" icon="party" label={title.path || (n === 7 && title.note) ? 'Join' : 'Watch together'} onclick={() => {}} />{/if}
      <Button bare material="none" icon="chat" label="Message" onclick={() => {}} /><Button bare material="none" icon="more" label="More" onclick={() => {}} />
    {/if}
  {/snippet}</Hero>
{/snippet}

{#if closed}<Page {hero} {aside} />
{:else}<Page {hero} {aside}>
  {#each rows as row (`${part} ${row}`)}<Row of={row} {who} kind={of} {shares} {all} {onfriend} onkind={n === 7 ? onkind : undefined} />{:else}
    {#snippet nothing()}<Empty caption sky="clear" title={`No ${kinds.find(({ value }) => value === of)!.label.toLowerCase()} here yet`}><Button material="clear" label="Show everything" onclick={() => onkind('all')} /></Empty>{/snippet}
    <Section title="Nothing here" alone instead={nothing}>{#snippet children()}{/snippet}</Section>
  {/each}
</Page>{/if}
