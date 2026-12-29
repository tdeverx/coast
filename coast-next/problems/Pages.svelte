<!-- Every page of a report in the sidebar, for the ideas by themselves and for all of them together. Only pieces of the kit. -->
<script lang="ts">
  import { Bubble, Button, Cell, Cells, Empty, Field, Group, Rows, Stack, Steps, Swap, Text, Write, clock, type NoteContent } from '../../coastal';
  import { found, said } from '../card/acts';
  import { face, lineOf, many, named, placeAt, placeOf, saysOf, stages, stepsOf, together, wheres, type About, type Report, type Reports } from './reports.svelte';
  let { at, reports, only, me = 'Morgan', still, go, back, onwatch }: {
    /** `tell`, `sentence`, `list`, `one:` with a report, `waits`, `answer:`, `find:` or `why:` with one. */
    at: string; reports: Reports;
    /** One idea by itself leaves out what belongs to the others. */
    only?: 'telling' | 'moment' | 'chat' | 'steps' | 'check' | 'together' | 'fix' | 'quick';
    /** Who looks at it, for the picture beside their words. */
    me?: string;
    /** The picture of what plays at some second. */
    still?: (at: number) => string;
    go: (to: string) => void; back: () => void;
    /** Go and look, right before the moment it is about. */
    onwatch: (one: Report) => void;
  } = $props();
  const [what, id] = $derived(at.split(':') as [string, string?]);
  // A page keeps what it was about while it leaves.
  // svelte-ignore state_referenced_locally
  let before = $state.raw(reports.one(at.split(':')[1]));
  const one = $derived(reports.one(id) ?? before);
  $effect(() => { const now = reports.one(id); if (now) before = now; });
  const all = $derived(only === undefined), you = $derived({ name: me, art: face(me).art });

  // Telling.
  let words = $state(''), about = $state.raw<About>(), sign = $state('');
  const topic = $derived(about && reports.of.abouts.some(({ id }) => id === about!.id) ? about : reports.of.abouts.at(reports.kind === 'show' || reports.kind === 'movie' ? 2 : 0)!), notices = $derived(topic.signs.includes(sign) ? sign : topic.signs[0]!);
  const send = (name: string, it: string) => { reports.send(name, it, words.trim() || undefined); words = ''; go('list'); };
  const knownRow = (it: Report): NoteContent => { const in_ = it.who.includes('You'); return { id: it.id, title: saysOf(it), line: in_ ? 'You’ll hear when it’s fixed' : many(it.who), faces: it.who.filter((who) => who !== 'You').map(face), actions: [in_ ? { text: 'Not me', run: () => reports.join(it.id) } : { text: 'Me too', tone: 'success', run: () => reports.join(it.id) }] }; };

  // Your own, by what you can do.
  const row = (it: Report): NoteContent => ({
    id: it.id, title: it.name, line: it.fresh ? `${saysOf(it)}. Sent just now` : it.no ?? lineOf(it), art: it.art, big: it.stage === 2 && !it.no, ends: it.ends, open: () => go(`one:${it.id}`),
    actions: it.ends ? [{ text: 'Undo', icon: 'undo', runs: true, run: () => reports.drop(it.id) }] : it.stage === 2 && !it.no ? [{ text: 'Check it', tone: 'success', run: () => onwatch(it) }] : undefined,
  });
  const groups = $derived([
    { name: 'Is it right again?', all: reports.mine.filter(({ stage, no }) => stage === 2 && !no) }, { name: 'Being looked at', all: reports.mine.filter(({ stage, no }) => stage === 1 && !no) },
    { name: 'Told', all: reports.mine.filter(({ stage, no }) => stage === 0 && !no) }, { name: 'Done', all: reports.mine.filter(({ stage, no }) => stage === 3 || no) },
  ].filter(({ all }) => all.length));

  // Answering.
  const seerr = $derived(!!one && (one.kind === 'show' || one.kind === 'movie')), subtitles = $derived(one?.about === 'Subtitles');
  const quick = ['On it', 'Which device is that on?', 'Try it again now', 'It’s the only copy there is'];
  const reasons = ['It’s the only copy there is', 'It works for me', 'That’s how it was made', 'It’s about to be removed'];
  let reason = $state(reasons[0]!), own = $state('');
  const fix = (says: string) => { reports.say(one!.id, says, me); reports.move(one!.id, 2); };
  const no = () => { const says = own.trim() || reason; reports.change(one!.id, { no: says }); reports.say(one!.id, says, me); go('waits'); };
  /** From where an admin sits, your words are somebody else’s, and the other way round. */
  const lines = $derived((one?.lines ?? []).map((it) => (it.from?.name === me ? { ...it, from: undefined } : !it.from && !one!.who.includes(me) && me === 'Morgan' ? { ...it, from: face('Rowan') } : it)));
</script>

{#snippet talk(it: Report, hint: string)}
  <Stack>
    {#if lines.length}<Group down>{#each lines as line (line.id)}<Bubble {line} {you} />{/each}</Group>{/if}
    <Write {hint} stays onsend={(text) => reports.say(it.id, text, me === 'Morgan' ? me : undefined)} />
  </Stack>
{/snippet}
{#snippet where()}
  {#if reports.kind === 'show'}<Cell icon="tv" label="Where" value={reports.where}>{#snippet menu()}{#each wheres as it (it)}<Cell label={it} pressed={reports.where === it} onclick={() => (reports.where = it)} />{/each}{/snippet}</Cell>{/if}
{/snippet}

{#if what === 'tell'}
  <Stack>
    {#if (all || only === 'together') && reports.known.length}<Rows named label="Told already" notes={reports.known.map(knownRow)} />{/if}
    {#if reports.at !== undefined && only !== 'together'}
      <Rows label="The moment" notes={[{ id: 'moment', big: true, title: reports.title.name, line: `At ${clock(reports.at)}`, art: still?.(reports.at) ?? reports.title.wide }]} />
      <Stack across gap="nest" center><Button icon="rewind" label="10 seconds" onclick={() => (reports.at = Math.max(0, reports.at! - 10))} /><Button icon="forward" label="30 seconds" onclick={() => (reports.at! += 30)} /></Stack>
    {/if}
    {#if only !== 'together'}
      <Cells label="What did you notice?">{#each reports.of.abouts as it (it.id)}<Cell icon={it.icon} label={it.name} opens={false}>{#snippet details()}{#each it.signs as sign (sign)}<Cell label={sign} onclick={() => send(it.id, sign)} />{/each}{#if it.id === 'other'}<Cell label="What I wrote" disabled={!words.trim()} onclick={() => send(it.id, 'In your own words')} />{/if}{/snippet}</Cell>{/each}</Cells>
      <Cells label="More about it">{@render where()}<Cell icon="chat" label="Own words"><Field bind:value={words} placeholder="Optional" length={300} /></Cell></Cells>
    {:else}<Button wide label="Something else is wrong" onclick={() => go('tell')} />{/if}
  </Stack>
{:else if what === 'sentence'}
  <Stack gap="section">
    <Stack across="wrap" gap="nest">
      <Text role="title">In</Text>
      {#if reports.kind === 'show'}<Button label={reports.where}>{#snippet menu()}{#each wheres as it (it)}<Cell label={it} pressed={reports.where === it} onclick={() => (reports.where = it)} />{/each}{/snippet}</Button>{:else}<Text role="title">{reports.title.name}</Text>{/if}
      <Text role="title">something is off with the</Text>
      <Button label={topic.id === 'other' ? 'rest' : topic.name.toLowerCase()}>{#snippet menu()}{#each reports.of.abouts as it (it.id)}<Cell icon={it.icon} label={it.name} pressed={it.id === topic.id} onclick={() => (about = it)} />{/each}{/snippet}</Button>
      <Button label={notices}>{#snippet menu()}{#each topic.signs as it (it)}<Cell label={it} pressed={it === notices} onclick={() => (sign = it)} />{/each}{/snippet}</Button>
    </Stack>
    <Button tinted wide icon="send" label="Send" onclick={() => send(topic.id, notices)} />
  </Stack>
{:else if what === 'list'}
  <Stack gap="section">{#each groups as { name, all } (name)}<Rows named label={name} notes={all.map(row)} />{:else}<Empty icon="flag" title="Nothing reported" line="Press the flag on anything that isn’t right." />{/each}</Stack>
{:else if what === 'one' && one}
  <Stack gap="section">
    <Stack>
      <Rows label="What it is about" notes={[{ id: one.id, big: true, title: saysOf(one), line: placeOf(one) || one.name, art: one.art }]} />
      {#if all || only === 'steps' || only === 'check'}<Swap fit="high" id={one.no ? 'no' : String(one.stage)} what={one}>{#snippet children(it)}<Stack>
        <Stack center gap="tight"><Text role="title">{it.no ? 'Can’t be fixed' : stages[it.stage]}</Text><Text quiet>{it.no ?? (it.stage === 2 ? 'Is it right for you too?' : it.stage === 3 ? 'Thanks for checking' : many(it.who))}</Text></Stack>
        {#if it.stage === 2 && !it.no && only !== 'steps'}<Stack gap="nest"><Button wide icon="play" label={it.at === undefined ? 'Have a look' : `Watch from ${clock(Math.max(0, it.at - 10))}`} onclick={() => onwatch(it)} /><Button tinted wide tone="success" label="All good again" onclick={() => reports.move(it.id, 3)} /><Button tinted wide danger label="Still wrong" onclick={() => { reports.move(it.id, 0); reports.say(it.id, 'Still wrong'); }} /></Stack>{/if}
      </Stack>{/snippet}</Swap>{/if}
    </Stack>
    {#if (all || only === 'steps') && !one.no}<Steps label="How far it is" at={placeAt(one)} steps={stepsOf(one)} />{/if}
    {#if all || only === 'chat'}{@render talk(one, 'Write to Morgan')}{/if}
  </Stack>
{:else if what === 'waits'}
  <Stack gap="section">
    {#each [{ name: 'New', of: reports.waits.filter(({ stage }) => stage === 0) }, { name: 'You’re on it', of: reports.waits.filter(({ stage }) => stage === 1) }].filter(({ of }) => of.length) as { name, of } (name)}
      <Rows named label={name} notes={of.map((it) => ({ id: it.id, big: true, title: it.name, line: lineOf(it), art: it.art, faces: it.who.map((who) => face(named(who))), open: () => go(`answer:${it.id}`) }))} />
    {:else}<Empty icon="check" title="Nothing is wrong" line="As far as anyone told you." />{/each}
  </Stack>
{:else if what === 'answer' && one}
  <Stack gap="section">
    <Stack>
      <Rows label="What it is about" notes={[{ id: one.id, big: true, title: saysOf(one), line: placeOf(one) || one.name, art: one.art }]} />
      <Rows label="Who has it" notes={[{ id: 'who', title: together(one.who), line: `${named(one.who[0]!)} told you ${one.when[0]!.toLowerCase()}${one.when.slice(1)}`, faces: one.who.map((who) => face(named(who))) }]} />
    </Stack>
    {#if only !== 'quick'}
      <Stack>
        <Cells title="What Coast knows">
          {#if one.at !== undefined}<Cell icon="clock" label="Moment" value={clock(one.at)} />{/if}
          <Cell icon="file" label="File" value={seerr ? '1080p, 4.2 GB' : one.kind === 'book' ? 'EPUB, 8 MB' : 'Original'} />
          {#if subtitles}<Cell icon="subtitles" label="Subtitles" value="English, in the file" />{/if}
          <Cell icon="phone" label="On" value={seerr ? 'iPhone, converted' : 'iPad'} />
          <Cell icon="server" label="Also in Seerr" value={seerr ? 'Yes' : 'No, only here'} />
        </Cells>
        <Cells title="Fix it">
          {#if subtitles}<Cell icon="search" label="Find other subtitles" opens onclick={() => go(`find:${one!.id}`)} />{/if}
          {#if one.kind === 'movie'}<Cell icon="retry" label="Get another copy" line="Deletes this one and asks again" onclick={() => { reports.say(one!.id, 'Getting another copy', me); reports.move(one!.id, 1); }} />{/if}
          {#if !seerr}<Cell icon="refresh" label="Look its details up again" onclick={() => fix('Looked everything up again')} />{/if}
          {#if seerr}<Cell icon="external" label={one.kind === 'show' ? 'Open in Sonarr' : 'Open in Radarr'} away /><Cell icon="external" label="Open in Seerr" away />{:else}<Cell icon="external" label={one.kind === 'game' ? 'Open in IGDB' : 'Open in Jellyfin'} away />{/if}
        </Cells>
      </Stack>
    {/if}
    {#if only === 'quick'}<Cells label="Say">{#each quick as it (it)}<Cell icon="send" label={it} onclick={() => { reports.say(one!.id, it, me); if (it === quick[0]) reports.move(one!.id, 1); }} />{/each}</Cells>{/if}
    {#if only !== 'fix'}{@render talk(one, 'Write to everyone who has it')}{/if}
    <Swap fit="high" id={one.no ? 'no' : String(one.stage)} what={one}>{#snippet children(it)}
      {#if it.stage > 1 || it.no}<Rows label="Answered" notes={[{ id: 'done', title: it.no ? 'Can’t be fixed' : 'Fixed', line: `${it.who.length === 1 ? 'They' : 'All of them'} hear about it`, icon: it.no ? 'close' : 'check', tone: it.no ? 'danger' : 'success', actions: [{ text: 'Undo', icon: 'undo', run: () => reports.move(it.id, 1) }] }]} />
      {:else}<Stack gap="nest">{#if it.stage === 0 && only !== 'quick'}<Button tinted wide label="I’m on it" onclick={() => { reports.move(it.id, 1); reports.say(it.id, 'On it', me); }} />{/if}<Button tinted wide tone="success" label="It’s fixed" onclick={() => fix('Fixed, have a look')} /><Button tinted wide danger label="Can’t be fixed" onclick={() => go(`why:${it.id}`)} /></Stack>{/if}
    {/snippet}</Swap>
  </Stack>
{:else if what === 'find' && one}
  <Stack><Cells title="English" message="From Jellyfin, for this very file first.">{#each found('en') as it (it.id)}<Cell label={it.name} line={said(it) || undefined} value={it.downloads.toLocaleString('en')} onclick={() => { fix('There are new subtitles now, have a look'); back(); }} />{/each}</Cells></Stack>
{:else if what === 'why' && one}
  <Stack>
    <Cells label="Why">{#each reasons as it (it)}<Cell label={it} pressed={!own.trim() && reason === it} onclick={() => { reason = it; own = ''; }} />{/each}<Cell icon="chat" label="Own words"><Field bind:value={own} placeholder="Optional" length={200} /></Cell></Cells>
    <Rows named label={one.who.length > 1 ? 'What they get' : `What ${named(one.who[0]!)} gets`} notes={[{ id: 'told', title: `${one.name} stays as it is`, line: own.trim() || reason, art: one.art }]} />
    <Button tinted wide danger label="Tell them" onclick={no} />
  </Stack>
{/if}
