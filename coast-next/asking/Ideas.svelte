<!-- What the page of each idea has in it, in the sidebar. Pieces of the kit, and those in `new/` that would still have to become one. -->
<script lang="ts">
  import { Button, Card, Cell, Cells, Crowd, Empty, Field, Heads, Rank, Rows, Section, Stack, Swap, Switch, Text, type NoteContent } from '../../coastal';
  import { clearOf, face, film, shortOf, seasons, show, steps, type Asked, type Asks, type Season, type Wanting } from './asks.svelte';
  import Clearing from './new/Clearing.svelte';
  import Ticket from './new/Ticket.svelte';
  import Toss from './new/Toss.svelte';
  import Way from './new/Way.svelte';
  let { n, asks, onsent, onchange, onback, onpick, onopen, wanted }: {
    n: number | 'sent' | 'change'; asks: Asks;
    /** It was sent, so your list comes, with it on top. */
    onsent: () => void; onchange: () => void; onback: () => void;
    /** Only in 17, where one idea leads to the next: to the seasons, and to one request. */
    onpick?: () => void; onopen?: (id: string) => void;
    /** The one an admin answers, in 17. */
    wanted?: Wanting;
  } = $props();
  const send = (what?: string) => { asks.send(what); onsent(); };
  const badge = (one: Season) => (one.why === 'here' ? [{ id: 'why', label: 'In your library', icon: 'check' as const, bare: true }] : one.who ? [{ id: 'why', label: 'June asked for it', faces: [one.who] }] : []);
  const many = (count: number, of: string) => `${count} ${of}${count === 1 ? '' : 's'}`;

  // Your list.
  const row = (one: Asked, big = false): NoteContent => ({
    id: one.id, title: one.name, line: one.fresh ? `${one.what}. Asked just now` : one.no ? one.no : big ? one.what : one.step === 2 && one.done ? `${one.what}, ${Math.round(one.done * 100)}%` : one.what, art: one.wide, big, done: one.step === 2 ? one.done : undefined,
    open: onopen && !one.no ? () => onopen(one.id) : one.fresh ? onchange : undefined, ends: one.ends,
    actions: one.fresh ? [{ text: 'Change', run: onchange }, one.ends ? { text: 'Undo', icon: 'undo', runs: true, run: () => asks.drop(one.id) } : { text: 'Cancel', icon: 'close', tone: 'danger', run: () => asks.drop(one.id) }]
      : one.no ? [{ text: 'Ask again', run: () => asks.again(one.id) }] : one.step === 3 ? [{ text: 'Play', tone: 'success', run: () => {} }]
      : one.step === 0 ? [{ text: `Cancel ${one.name}`, icon: 'close', tone: 'danger', run: () => asks.drop(one.id) }] : undefined,
  });
  const groups = $derived([
    { name: '', all: asks.mine.filter((one) => one.step === 3 || one.fresh), big: true }, { name: 'On its way', all: asks.mine.filter((one) => !one.fresh && !one.no && (one.step === 1 || one.step === 2)) },
    { name: 'Waiting for a yes', all: asks.mine.filter((one) => !one.fresh && !one.no && one.step === 0) }, { name: 'Not this time', all: asks.mine.filter((one) => one.no) },
  ].filter(({ all }) => all.length));

  // How much of it.
  const answers = $derived<NoteContent[]>(asks.movie
    ? [{ id: 'one', title: 'Just this one', line: 'Movie, 9 GB', art: asks.title.wide, big: true, open: () => send('Movie') }, { id: 'all', title: 'All three', line: 'The whole collection, 3 requests', art: film('amber-route').wide, big: true, open: () => send('All 3 movies') }]
    : [{ id: 'next', title: 'Just the next one', line: 'Season 4, 8 episodes', art: film('hollow-tide').wide, big: true, open: () => { asks.picks = [4]; send('Season 4'); } }, { id: 'all', title: 'All I don’t have', line: 'Seasons 4 and 5, 16 episodes', art: film('saltglass').wide, big: true, open: () => send('Seasons 4 and 5') }, { id: 'on', title: 'All of it, from now on', line: 'New seasons ask for themselves', art: film('paper-astronomers').wide, big: true, open: () => send('Every season') }]);

  // One sentence.
  let tell = $state('June');
  const how = ['the next season', 'what I don’t have', 'everything, always'];
  let much = $state(how[1]!);

  // Following.
  const at = $derived(asks.step + (asks.step === 2 ? asks.done : asks.step === 3 ? 0.99 : 0.5));
  const way = $derived([
    { name: 'You asked', line: 'Seasons 4 and 5, today at 14:02', icon: 'send' as const }, { name: 'Morgan said yes', line: asks.step > 0 ? 'Today at 14:20' : 'Usually within a day', icon: 'check' as const },
    { name: 'On its way', line: asks.step === 2 ? `${Math.round(asks.done * 100)}%, about 20 minutes` : asks.step > 2 ? 'Took 42 minutes' : undefined, icon: 'download' as const }, { name: 'Ready to watch', line: asks.step > 2 ? 'Today at 15:06' : undefined, icon: 'play' as const },
  ]);

  // Together.
  let joined = $state(false);
  const crowd = $derived([{ ...face('June'), line: 'Asked first' }, face('Rowan'), face('Wren'), ...(joined ? [{ ...face('Morgan'), line: 'You' }] : [])]);

  // For admins.
  // svelte-ignore state_referenced_locally
  const asker = wanted ?? { id: 'winterkeep', who: 'June', name: 'Winterkeep', watched: 'Watched 12 of the last 14', what: '', room: '', tall: show.tall!, wide: show.wide! };
  /** Not a show with seasons to choose from. */
  const whole = asker.id !== 'winterkeep';
  const approve = () => { const says = whole ? `${asker.name} approved` : `${many(asks.picks.length, 'season')} approved`; if (wanted) { asks.settle([wanted.id], says); onsent(); } else answered = says; };
  let answered = $state<string>(), size = $derived(asks.picks.length * 19);
  const people = $derived(['June', 'Rowan', 'Pip'].filter((who) => asks.waits.some((one) => one.who === who)).map((who) => ({ who, all: asks.waits.filter((one) => one.who === who) })));
  let out = $state<string[]>([]);
  let toss = $state<{ toss: (way: 1 | -1) => boolean }>();
  const reasons = ['No room right now', 'You can watch it elsewhere', 'Ask again when it’s out', 'Not for this server'];
  let reason = $state(reasons[0]!), own = $state('');
</script>

{#snippet posters()}
  <Section title={asks.title.name} list="cards">
    {#if asks.movie}<Card art={asks.title.tall} name={asks.title.name} caption line="1 hr 52 min" picked onclick={() => {}} />
    {:else}{#each seasons as one (one.number)}<Card art={one.art} name={one.name} caption line={one.line} badges={badge(one)} corners={{ 'top-left': ['why'] }} aside={!!one.why} picked={one.why ? undefined : asks.picks.includes(one.number)} onclick={() => asks.flip(one)} />{/each}{/if}
  </Section>
{/snippet}
{#snippet quality()}<Cell icon="hd" label="In 4K"><Switch bind:on={asks.sharp} /></Cell>{/snippet}

{#if n === 1}
  {@render posters()}
  <Stack>
    <Cells>{@render quality()}<Cell icon="ticket" label="Left this week" value={String(asks.left)} /></Cells>
    <Button tinted wide size="large" label={asks.movie ? 'Request' : asks.picks.length ? `Request ${many(asks.picks.length, 'season')}` : 'Pick a season'} disabled={!asks.cost || asks.short} onclick={() => send()} />
  </Stack>
{:else if n === 'change'}
  {@render posters()}
  <Stack><Cells>{@render quality()}</Cells><Button tinted wide size="large" label="Save" disabled={!asks.cost} onclick={() => { asks.change(); onback(); }} /></Stack>
{:else if n === 2 || n === 'sent' || n === 9}
  <Stack gap="section">{#each groups as { name, all, big } (name)}<Rows label={name || 'Now'} named={!!name} notes={all.map((one) => row(one, big))} />{/each}</Stack>
{:else if n === 3}
  <Stack>
    <Ticket art={asks.title.tall!} name={asks.title.name} what={asks.sharp ? `${asks.what}, 4K` : asks.what} left={asks.left} disabled={!asks.cost || asks.short} onsend={() => send()} />
    <Cells>
      {#if !asks.movie}<Cell icon="layers" label="Seasons" value={asks.picks.join(', ') || 'None'}>{#snippet menu()}{#each seasons as one (one.number)}<Cell label={one.name} line={one.why ? one.line : undefined} disabled={!!one.why} pressed={asks.picks.includes(one.number)} keeps onclick={() => asks.flip(one)} />{/each}{/snippet}</Cell>{/if}
      {@render quality()}
    </Cells>
  </Stack>
{:else if n === 4}<Rows label="How much of it" notes={onpick && !asks.movie ? [...answers, { id: 'pick', title: 'Pick seasons', icon: 'layers', open: onpick }] : answers} />
{:else if n === 5}
  <Stack gap="section">
    <Stack across="wrap" gap="nest">
      <Text role="title">Get me</Text>
      {#if asks.movie}<Text role="title">{asks.title.name}</Text>{:else}<Button label={much}>{#snippet menu()}{#each how as one (one)}<Cell label={one} pressed={much === one} onclick={() => (much = one)} />{/each}{/snippet}</Button><Text role="title">of Winterkeep</Text>{/if}
      <Text role="title">in</Text>
      <Button label={asks.sharp ? '4K' : 'HD'}>{#snippet menu()}<Cell label="HD" pressed={!asks.sharp} onclick={() => (asks.sharp = false)} /><Cell label="4K" pressed={asks.sharp} onclick={() => (asks.sharp = true)} />{/snippet}</Button>
      <Text role="title">and tell</Text>
      <Button label={tell}>{#snippet menu()}{#each ['only me', 'June', 'Rowan', 'June and Rowan'] as one (one)}<Cell label={one} pressed={tell === one} onclick={() => (tell = one)} />{/each}{/snippet}</Button>
      <Text role="title">when it’s here.</Text>
    </Stack>
    <Button tinted wide size="large" icon="send" label="Request" onclick={() => send(asks.movie ? undefined : much === how[0] ? 'Season 4' : much === how[1] ? 'Seasons 4 and 5' : 'Every season')} />
  </Stack>
{:else if n === 6}
  <Stack>
    <Card size="alone" shape="poster" name="Winterkeep">{#snippet picture()}<Clearing name="Winterkeep" art={show.tall!} clear={clearOf(asks)} />{/snippet}</Card>
    <Swap fit="high" id={String(asks.step)} what={asks.step}>{#snippet children(step)}<Stack center><Stack center gap="tight"><Text role="title">{steps[step]}</Text><Text quiet counts>{step === 2 ? `${Math.round(asks.done * 100)}%, about 20 minutes` : ['Morgan usually answers within a day', 'It starts by itself', '', 'Seasons 4 and 5'][step]}</Text></Stack>{#if step === 3}<Button tinted size="large" icon="play" label="Play" tone="success" />{:else if step === 0}<Button label="Cancel" />{/if}</Stack>{/snippet}</Swap>
  </Stack>
{:else if n === 7}<Way steps={way} {at} />
{:else if n === 10}
  <Section title="Your requests" list="cards">{#each [...asks.mine].sort((one, other) => clearOf(other) - clearOf(one)) as one (one.id)}<Card name={one.name} caption line={shortOf(one)} onclick={() => {}}>{#snippet picture()}<Clearing name={one.name} art={one.tall} clear={one.no ? 0 : clearOf(one)} />{/snippet}</Card>{/each}</Section>
{:else if n === 11}
  <Section title="This week">
    {#each [['Tonight', '27', 'parallax-motel', '64% here'], ['Monday', '28', 'kestrel-station', 'Season 3'], ['Thursday', '31', 'emberline', 'Out that day']] as const as [label, place, id, line] (id)}<Rank {place} {label} art={film(id).wide}><Card caption name={film(id).name} art={film(id).tall} {line} /></Rank>{/each}
  </Section>
  <Section title="Later">
    {#each [['March', '12', 'winterkeep', 'Season 6'], ['May', '3', 'hollow-tide', 'Movie']] as const as [label, place, id, line] (id)}<Rank {place} {label} art={film(id).wide}><Card caption name={film(id).name} art={film(id).tall} {line} /></Rank>{/each}
  </Section>
  <Stack><Rows named label="No date yet" notes={asks.mine.filter((one) => one.step === 0 && !one.no).map((one) => ({ ...row(one), line: 'Waiting for a yes' }))} /></Stack>
{:else if n === 12}
  <Stack>
    <Crowd label="Who wants it" people={crowd} />
    <Stack center gap="tight"><Text role="title">{joined ? 'You and 3 others want this' : '3 people want this'}</Text><Text quiet>Waiting for a yes since Tuesday</Text></Stack>
    <Button tinted={!joined} wide size="large" icon={joined ? 'check' : 'plus'} label={joined ? 'You’ll hear when it’s here' : 'I want it too'} onclick={() => (joined = !joined)} />
  </Stack>
{:else if n === 13}
  <Stack><Rows label="Who asked" notes={[{ id: 'who', title: asker.who, line: asker.watched, faces: [face(asker.who)] }]} /></Stack>
  {#if whole}<Section title={asker.name} list="cards"><Card art={asker.tall} name={asker.name} caption line={asker.what} /></Section>{:else}{@render posters()}{/if}
  <Stack>
    <Cells>{@render quality()}<Cell icon="server" label="Room it takes" value={`${whole ? asker.room : `${size} GB`} of 1.2 TB`} /></Cells>
    <Swap fit="high" id={answered ?? 'ask'} what={{ now: answered }}>{#snippet children({ now })}{#if now}<Rows label="Answered" notes={[{ id: 'done', title: now, line: 'June knows', icon: 'check', tone: 'success', actions: [{ text: 'Undo', icon: 'undo', run: () => (answered = undefined) }] }]} />{:else}<Stack gap="nest"><Button tinted wide size="large" tone="success" label={whole ? 'Approve' : asks.picks.length ? `Approve ${many(asks.picks.length, 'season')}` : 'Pick a season'} disabled={!whole && !asks.picks.length} onclick={approve} /><Button tinted wide size="large" tone="danger" label="Not this time" onclick={() => { if (wanted) onchange(); else answered = 'Declined'; }} /></Stack>{/if}{/snippet}</Swap>
  </Stack>
{:else if n === 14}
  {#if asks.waits.length}
    <Stack>
      <Toss bind:this={toss} all={asks.waits} onyes={({ id }) => asks.answer([id])} onno={({ id }) => asks.answer([id])}>{#snippet children(one: Wanting)}<Card size="alone" shape="poster" name={one.name} art={one.tall} />{/snippet}</Toss>
      <Swap fit="high" id={asks.waits[0]!.id} what={asks.waits[0]!}>{#snippet children(one)}<Stack><Stack center gap="tight"><Text role="title">{one.name}</Text><Text quiet>{one.what}, {one.room}</Text></Stack><Rows label="Who asked" notes={[{ id: one.who, title: one.who, line: one.watched, faces: [face(one.who)] }]} /></Stack>{/snippet}</Swap>
      <Stack across spread><Button bare tinted size="large" tone="danger" icon="close" label="No" onclick={() => toss?.toss(-1)} /><Text quiet counts>{asks.waits.length} to go</Text><Button bare tinted size="large" tone="success" icon="check" label="Yes" onclick={() => toss?.toss(1)} /></Stack>
    </Stack>
  {:else}<Empty icon="check" title="All answered" line="Everyone knows." />{/if}
{:else if n === 15}
  {#each people as { who, all } (who)}{@const yes = all.filter(({ id }) => !out.includes(id))}
    <Section title={who} list="cards">{#snippet says()}<Stack across gap="nest"><Heads faces={[face(who)]} /><Stack gap="tight"><Text role="title">{who}</Text><Text quiet>{all[0]!.watched}</Text></Stack></Stack>{/snippet}{#snippet end()}<Button tinted tone="success" disabled={!yes.length} label={yes.length === all.length ? (all.length > 1 ? `Approve all ${all.length}` : 'Approve') : `Approve ${yes.length}`} onclick={() => { if (onopen) asks.settle(yes.map(({ id }) => id), yes.length > 1 ? `${yes.length} requests approved` : `${yes[0]!.name} approved`); else asks.answer(yes.map(({ id }) => id)); out = []; }} />{/snippet}{#each all as one (one.id)}<Card name={one.name} art={one.tall} caption line={one.room} picked={onopen ? undefined : !out.includes(one.id)} onclick={() => onopen ? onopen(one.id) : (out = out.includes(one.id) ? out.filter((id) => id !== one.id) : [...out, one.id])} />{/each}</Section>
  {:else}<Empty icon="check" title="All answered" line="Everyone knows." />{/each}
{:else if n === 16}
  <Stack>
    <Cells label="Why">{#each reasons as one (one)}<Cell label={one} pressed={!own && reason === one} onclick={() => { reason = one; own = ''; }} />{/each}<Cell icon="chat" label="Own words"><Field bind:value={own} placeholder="Optional" /></Cell></Cells>
    <Rows named label={`What ${asker.who} gets`} notes={[{ id: 'told', title: `${asker.name}, not this time`, line: own || reason, art: asker.wide, actions: [{ text: 'Ask again', run: () => {} }] }]} />
    <Button tinted wide size="large" tone="danger" label="Decline" onclick={() => { if (wanted) { asks.settle([wanted.id], `${wanted.name} declined`, true); onsent(); } else onback(); }} />
  </Stack>
{/if}
