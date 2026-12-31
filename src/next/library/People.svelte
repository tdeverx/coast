<!-- Everyone in what can be played, or in one title: the library's grid with faces in it, in groups by how many titles they are in, their letter or when they were last seen. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Empty, Lazy, Letters, Page, Section, Waiting } from 'coastal';
  import type { Crowded } from '#lib/screen-pages.js';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { whileEmpty } from '../empty.svelte';
  import Lost from '../Lost.svelte';
  import type { Setting } from '../narrow';
  import { keptOn, narrows } from '../narrows.svelte';
  import { useBar } from '../search/bar.svelte';
  import { nameOf } from '../titles';
  import Trouble from '../Trouble.svelte';
  import { everyoneOf, inTitle } from './crowd.svelte';
  import Faces from './Faces.svelte';
  import NoneLike from './NoneLike.svelte';
  import Nothing from './Nothing.svelte';
  import { peoplePath } from './people';
  import { marksOf } from './sentence';
  let { title, onname }: { /** Only who is in this one. */ title?: string; /** Hears what the page is called. */ onname?: (name: string) => void } = $props();
  const me = untrack(() => page.data.user?.id ?? ''), bar = useBar();
  const set = keptOn<Crowded>('library people', me, { who: '', of: '', order: 'most' }), inside = keptOn<{ who: Crowded['who'] }>(untrack(() => `library people in ${title}`), me, { who: '' });
  const crowd = $derived.by(() => { const { who, of, order } = set.said, part = inside.said.who; return untrack(() => (title ? inTitle(title, part, me) : everyoneOf({ who, of, order }, me))); });
  const revision = $derived(contentRevisionKey(page.data, ['tracking']));
  $effect(() => { void revision; const now = crowd; untrack(() => void now.load()); });
  whileEmpty(() => !crowd.groups && !crowd.failed);
  let list = $state<ReturnType<typeof Lazy>>(), at = $state<string>();
  const groups = $derived(crowd.groups ?? []), item = $derived(crowd.item), name = $derived(item && nameOf(item));
  $effect(() => { if (item) { const { kind } = item; untrack(() => { bar.kind = kind; }); } });
  $effect(() => { onname?.(name ? `People in ${name}` : 'People'); });
  const all = () => void goto(peoplePath());
  const settings = $derived<Setting[]>([
    { key: 'who', label: 'Who', icon: 'user', value: (title ? inside : set).said.who, choices: [{ value: '', label: 'Cast and crew' }, { value: 'cast', label: 'Cast' }, { value: 'crew', label: 'Crew' }], set: title ? inside.set('who') : set.set('who') },
    { key: 'of', label: 'In', icon: 'film', value: title ?? set.said.of, set: (value) => { if (value === title) return; set.set('of')(value); if (title) all(); },
      choices: [{ value: '', label: 'Everything in your library' }, { value: 'movie', label: 'Movies' }, { value: 'show', label: 'Shows' }, ...(title ? [{ value: title, label: name ?? 'One title', short: name ? `in ${name}` : 'in one title' }] : [])] },
    // Those in one title stand as they are named in it.
    ...(title ? [] : [{ key: 'order', label: 'Order', icon: 'sliders' as const, order: true, value: set.said.order, choices: [{ value: 'most', label: 'Most titles' }, { value: 'title', label: 'Name' }, { value: 'last', label: 'Seen last' }], set: set.set('order') }]),
  ]);
  const clear = () => { if (title) { inside.clear(); all(); } set.clear(); };
  narrows(() => (crowd.groups ? { settings, clear } : undefined));
  const narrowed = $derived(!!(title ? inside.said.who : set.said.who || set.said.of)), lost = $derived(title && crowd.failed && !crowd.groups ? (crowd.gone ? 'gone' : 'failed') : undefined);
  const none = $derived(!!crowd.groups && !groups.length && !narrowed);
</script>

{#snippet hero()}{#if lost}<Lost stage={lost} what="title" onretry={() => crowd.load()} />{:else}<Nothing id="people" name="Nobody yet" story="They show here once your library has some movies or shows." />{/if}{/snippet}
{#snippet waiting()}<Waiting shape="circle" caption />{/snippet}
{#snippet away()}<Trouble onretry={() => void crowd.load()} />{/snippet}
{#snippet nothing()}{#if narrowed}<NoneLike all="Show everyone" onclear={() => { if (title) inside.clear(); else set.said = { ...set.plain, order: set.said.order }; }} />{:else}<Empty sky="clear" title="Nobody is known yet" />{/if}{/snippet}

<Page hero={lost || none && !title ? hero : undefined}>
  <Section title={name ? `People in ${name}` : 'People'} alone list="whole" shown={title ? inside.said.who : Object.values(set.said).join(' ')} instead={crowd.failed && !crowd.groups ? away : !crowd.groups ? waiting : groups.length ? undefined : nothing}>
    {#key crowd}<Letters label="Go to" marks={marksOf(groups, !title && set.said.order === 'title' ? 'title' : 'last')} {at} onto={(key) => list?.show(key)}>
      <Lazy bind:this={list} label="People" gap="section" items={groups} key={({ key }) => key} heights={crowd.heights} onat={(key) => (at = key)}>{#snippet children(group)}<Faces {crowd} {group} />{/snippet}</Lazy>
    </Letters>{/key}
  </Section>
</Page>
