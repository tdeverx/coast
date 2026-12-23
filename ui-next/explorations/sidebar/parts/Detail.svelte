<!-- The pages a hub opens. Same parts, same page change, wherever they are opened from. -->
<script lang="ts">
  import Button from '../../../components/Button.svelte';
  import Field from '../../../components/Field.svelte';
  import FieldItem from '../../../components/FieldItem.svelte';
  import SegmentedControl from '../../../components/SegmentedControl.svelte';
  import Group from './Group.svelte'; import Rows from './Rows.svelte'; import Face from '../../../system/Face.svelte'; import Faces from '../../../system/Faces.svelte'; import Plate from '../../shared/Plate.svelte';
  import Bar from '../../../system/Bar.svelte'; import Card from './Card.svelte'; import Strip from './Strip.svelte'; import NewsRow from './NewsRow.svelte'; import Asks from './Asks.svelte'; import WeekWeave from './WeekWeave.svelte'; import SwitchFaces from './SwitchFaces.svelte'; import Reactions from './Reactions.svelte';
  import { doing, party, people, requested, soon, titles, wide, tall } from '../../shared/data';
  import { useHub, useNav, type Page } from '../system/hub.svelte';
  import { flip } from 'svelte/animate';
  import { useMoves } from '../../../system/feel';
  let { page: given }: { page: Page } = $props();
  // A page keeps what it opened with while it is leaving.
  const page = $state.snapshot(given) as Page;
  const hub = useHub(), nav = useNav(), moves = useMoves();
  const who = page.kind === 'friend' ? people[page.id] : undefined;
  const title = page.kind === 'title' ? titles[page.id] : page.kind === 'party' ? titles[party.title] : who?.title ? titles[who.title] : undefined;
  const heading = page.kind === 'friend' || page.kind === 'title' || page.kind === 'party' ? '' : { inbox: 'Inbox', settings: 'Settings', profiles: 'Who’s here', week: 'Your week', requests: 'Requests', soon: 'Coming up' }[page.kind];
  let tab = $state('all'), saved = $state(false), sent = $state(false);
  const shown = $derived(hub.news.filter(n => tab === 'all' || n.group === tab));
</script>
<div class="bar" class:plain={!!heading}><span data-back-wrap><Button actionSize="regular" finish="glass" iconShape="circle" contentSpec={{ icon: 'arrowLeft', label: 'Back' }} onclick={() => nav.back()} /></span>{#if heading}<h1>{heading}</h1>{/if}</div>

{#if title && !heading}
  <header class="hero"><img data-hero src={page.kind === 'title' ? tall(title.id) : wide(title.id)} alt="" />
    <div class="over">
      {#if who}<div class="who"><Face person={who} size={72} ring /></div><h1>{who.name}</h1><p>{who.status === 'offline' ? `Here ${who.seen}` : `${doing[title.kind]} ${title.name}`}</p>
      {:else if page.kind === 'party'}<Faces list={party.people.map(p => people[p])} size={40} /><h1>{title.name}</h1><p>Joss is hosting, {party.at} in</p>
      {:else}<h1>{title.name}</h1><p>{title.meta}</p>{/if}
    </div>
  </header>
{/if}

{#if page.kind === 'friend' && who && title}
  <div class="actions">
    {#if who.party}<Button actionSize="regular" contentSpec={{ text: hub.joined ? 'Leave party' : 'Join party', icon: 'party' }} onclick={() => hub.joined = !hub.joined} />{:else}<Button actionSize="regular" contentSpec={{ text: title.kind === 'game' ? 'Play together' : 'Start together', icon: 'play' }} />{/if}
    <Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'star', label: 'Recommend something' }} /><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'more', label: 'More' }} />
  </div>
  <Group title="React" i={1}><Reactions id={who.id} /></Group>
  <Group title="In common" count={`${who.taste}%`} i={2}><Strip><Card id="saltglass" /><Card id="paper-astronomers" /><Card id="kestrel-station" /><Card id="understory" /></Strip></Group>
  <Group title="Lately" i={3}><div class="stack">{#each ['kestrel-station', 'low-sun'] as id, i}<Plate art={id} label={titles[id].name} onclick={e => nav.go({ kind: 'title', id }, e)}><div class="line"><span class="two"><strong>{titles[id].name}</strong><span>{i ? 'Sunday' : 'Yesterday'}</span></span></div></Plate>{/each}</div></Group>
{:else if page.kind === 'party'}
  <div class="stack"><Bar value={party.progress} /><div class="times nums"><span>{party.at}</span><span>{party.length}</span></div></div>
  <div class="actions"><Button actionSize="regular" contentSpec={{ text: hub.joined ? 'Leave party' : 'Take a seat', icon: 'party' }} onclick={() => hub.joined = !hub.joined} /><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'link', label: 'Copy link' }} /></div>
  <Group title="In the room" count={hub.joined ? 3 : 2} i={1}><Field>{#each [...party.people, ...(hub.joined ? [hub.profile] : [])] as id (id)}<FieldItem label={people[id].name} icon="user" control={{ kind: 'text', value: id === 'joss' ? 'Host' : 'Ready', readonly: true }} />{/each}</Field></Group>
  <Group title="Ask someone in" i={2}><div class="stack">{#each ['mira', 'ana'] as id}<Plate><div class="line"><Face person={people[id]} size={32} /><span class="two"><strong>{people[id].name}</strong></span><Button actionSize="badge" activeMode="action" active={hub.nudged.includes(id)} activeIcon="check" activeLabel="Asked" contentSpec={{ text: 'Invite', icon: 'plus' }} onclick={() => hub.nudged = hub.nudged.includes(id) ? hub.nudged.filter(x => x !== id) : [...hub.nudged, id]} /></div></Plate>{/each}</div></Group>
{:else if page.kind === 'title' && title}
  <div class="actions"><Button actionSize="regular" contentSpec={{ text: { album: 'Listen', book: 'Read', comic: 'Read', game: 'Play' }[title.kind as 'album'] ?? 'Resume', icon: 'play' }} /><Button actionSize="regular" iconShape="circle" activeMode="action" active={saved} activeIcon="check" contentSpec={{ icon: 'bookmark', label: 'Save for later' }} onclick={() => saved = !saved} /><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'party', label: 'Start a party' }} /></div>
  <Group title="Friends here" i={1}><div class="stack">{#each ['mira', 'ana'] as id, i}<Plate label={people[id].name} onclick={e => nav.go({ kind: 'friend', id }, e)}><div class="line"><Face person={people[id]} size={32} /><span class="two"><strong>{people[id].name}</strong><span>{i ? 'Finished, 9 out of 10' : 'A few minutes ahead'}</span></span></div></Plate>{/each}</div></Group>
  <Group title="Tell someone" i={2}><div class="tell">{#each ['joss', 'devi', 'wren', 'oskar', 'theo'] as id}<button type="button" class:sent={hub.nudged.includes(title.id + id)} onclick={() => hub.nudged.push(title.id + id)} aria-label={`Recommend to ${people[id].name}`}><Face person={people[id]} size={48} dot={false} /><span>{hub.nudged.includes(title.id + id) ? 'Sent' : people[id].name}</span></button>{/each}</div></Group>
{:else if page.kind === 'inbox'}
  <SegmentedControl label="Notifications" bind:value={tab} options={[{ value: 'all', label: 'All' }, { value: 'social', label: 'Social' }, { value: 'requests', label: 'Requests' }, { value: 'system', label: 'System' }]} />
  {#if tab === 'all'}<Asks />{/if}
  <div class="stack">{#each shown as item (item.id)}<div animate:flip={moves.flip} in:moves.pop out:moves.fold><NewsRow {item} /></div>{/each}</div>
  {#if hub.unread}<div class="actions centre"><Button actionSize="small" contentSpec={{ text: 'Mark all read', icon: 'check' }} onclick={() => hub.readAll()} /></div>{/if}
{:else if page.kind === 'settings'}
  <SegmentedControl label="Your status" value={hub.status} onchange={v => hub.status = v as typeof hub.status} options={[{ value: 'online', label: 'Online' }, { value: 'away', label: 'Away' }, { value: 'busy', label: 'Busy' }, { value: 'offline', label: 'Hidden' }]} />
  <Field><FieldItem toggle label="Share activity" icon="friends" bind:checked={hub.share} /></Field>
  <Group title="Look" i={1}><Field><FieldItem toggle label="Liquid glass" icon="layers" bind:checked={hub.glass} /><FieldItem toggle label="Artwork reflections" icon="image" bind:checked={hub.reflections} /><FieldItem toggle label="Seasonal effects" icon="sparkle" bind:checked={hub.season} /></Field></Group>
  <Group title="Everything else" i={2}><Rows rows={[{ label: 'Personalise', icon: 'sliders', onclick() {} }, { label: 'Home profiles', icon: 'home', onclick: e => nav.go({ kind: 'profiles' }, e) }, { label: 'Connections', icon: 'link', note: '4 working', onclick() {} }, { label: 'Privacy', icon: 'shield', onclick() {} }, { label: 'All settings', icon: 'settings', onclick() {} }]} /></Group>
{:else if page.kind === 'profiles'}<SwitchFaces />
  <Rows rows={[{ label: 'Manage profiles', icon: 'user', onclick() {} }, { label: 'PINs', icon: 'key', onclick() {} }, { label: 'Log out', icon: 'logout', onclick() {} }]} />
{:else if page.kind === 'week'}<WeekWeave tallness={260} />
  <Group title="Taste" i={1}><Field><FieldItem label="Most watched" icon="film" control={{ kind: 'text', value: 'Science fiction', readonly: true }} /><FieldItem label="Average rating" icon="star" control={{ kind: 'text', value: '7.8', readonly: true }} /><FieldItem label="Usually starts" icon="clock" control={{ kind: 'text', value: '8:30 PM', readonly: true }} /></Field></Group>
{:else if page.kind === 'requests'}<div class="stack">{#each requested as r}<Plate art={r.title} label={titles[r.title].name} onclick={e => nav.go({ kind: 'title', id: r.title }, e)}><div class="line tall"><span class="two"><strong>{titles[r.title].name}</strong><span>{r.state}</span></span><span class="steps">{#each [1, 2, 3] as n}<i class:on={n <= r.step}></i>{/each}</span></div></Plate>{/each}</div>
{:else if page.kind === 'soon'}<div class="stack">{#each soon as s}<Plate art={s.title} label={titles[s.title].name} onclick={e => nav.go({ kind: 'title', id: s.title }, e)}><div class="line tall"><span class="two"><strong>{titles[s.title].name}</strong><span>{s.line}</span></span><b class="nums">{s.time}</b></div></Plate>{/each}</div>
{/if}

<style>
  .bar { position: sticky; top: 24px; z-index: 5; height: 0; } .bar.plain { height: 40px; display: grid; place-items: center; margin-block: 24px -4px; } .bar > span { position: absolute; left: 0; top: 0; } h1 { font: var(--page-title); }
  .hero { position: relative; height: 344px; margin: calc(-1 * var(--group-gap)) calc(-1 * var(--hub-gutter)) 0; isolation: isolate; } .hero > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 30%; mask-image: linear-gradient(to right, transparent, #000 38%), linear-gradient(to top, transparent, rgb(0 0 0 / .5) 38%, #000 66%); mask-composite: intersect; } @media (max-width: 767px) { .hero > img { mask-image: linear-gradient(to top, transparent, rgb(0 0 0 / .5) 38%, #000 66%); } }
  .over { position: absolute; z-index: 1; inset: auto var(--hub-gutter) 4px; display: grid; gap: 2px; } .over h1 { font: 850 28px/32px var(--font-sans); letter-spacing: -.025em; } .over p { font: var(--title); color: rgb(255 255 255 / .78); } .who { margin-bottom: 8px; }
  .actions { display: flex; gap: 8px; } .actions > :global(:first-child) { flex: 1; } .actions > :global(:first-child .button), .actions > :global(.button:first-child) { width: 100%; } .actions.centre { justify-content: center; } .actions.centre > :global(*) { flex: none; }
  .stack { display: grid; gap: var(--hub-gap); } .line { display: flex; align-items: center; gap: 12px; height: 52px; padding-inline: 12px; } .line.tall { height: 72px; padding-inline: 16px; } .two { flex: 1; text-shadow: 0 1px 6px rgb(0 0 0 / .5); } .line b { font: var(--title); text-shadow: 0 1px 6px rgb(0 0 0 / .6); }
  .times { display: flex; justify-content: space-between; font: var(--detail); color: var(--quiet-ink); }
  .tell { display: flex; justify-content: space-between; } .tell button { display: grid; justify-items: center; gap: 6px; border: 0; background: none; padding: 0; font: var(--detail); cursor: pointer; transition: opacity var(--action-feedback); } .tell .sent { opacity: .5; }
  .steps { display: flex; gap: 4px; } .steps i { width: 18px; height: 4px; border-radius: 9px; background: rgb(255 255 255 / .25); } .steps .on { background: #fff; }
</style>
