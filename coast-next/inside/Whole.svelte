<!-- Everything about one part, on a card: the top of a title's page, and under it the rows that page has. It scrolls by itself, and the ones beside it stay in reach. The size comes from what it stands in, as `--wide` and `--high`. A concept: the kit has no page on a card yet. -->
<script lang="ts">
  import { About, Button, Card, Rating, Section, Shade, Text, Title, type FactContent } from '../../coastal';
  import { useMotion } from '../../coastal/materials/linked.svelte';
  import Does from './Does.svelte';
  import Picture from './Picture.svelte';
  import { dateOf, factsOf, large, lastsOf, mine, placeWords, stateWords, storyOf, type Inside, type Place } from './data.svelte';
  let { inside, place, near = true, onclose }: { inside: Inside; place: Place; /** It is the one in front, so it can be used. */ near?: boolean; onclose: () => void } = $props();
  const { focus } = useMotion(), part = $derived(place.part), story = $derived(storyOf(inside, part)), sealed = $derived(mine.sealed(inside, part)), told = $derived(inside.kind === 'show' || inside.kind === 'collection');
  const cast = $derived(part.cast ?? inside.cast ?? []), icons = { Director: 'film', Writer: 'pencil' } as const;
  const facts = $derived<FactContent[]>([
    { icon: 'star', label: 'You', control: stars },
    ...(part.out ? [{ icon: 'calendar' as const, label: 'Released', value: dateOf(part.out) }] : []),
    ...(lastsOf(part) ? [{ icon: 'clock' as const, label: 'Length', value: lastsOf(part) }] : []),
    ...Object.entries(part.makes ?? {}).filter(([, names]) => names.length).map(([label, names]) => ({ icon: icons[label as keyof typeof icons], label: names.length > 1 ? `${label}s` : label, value: names.slice(0, 2).join(', ') })),
  ]);
  /** Where it stands in all of it. */
  const said = $derived.by(() => { const { parts } = place.group, days = parts.flatMap(({ out }) => (out?.includes('-') ? [out] : [])).sort(), many = inside.groups.length > 1; return [`${large(inside.one)} `, { text: String(part.n) }, ` of ${parts.length}${many ? ` in ${place.group.name}` : ''}`, ...(days.length > 1 ? [', out from ', { text: dateOf(days[0]!) }, ' to ', { text: dateOf(days.at(-1)!) }] : []), '.']; });
  let scroll = $state<HTMLElement>();
  // The next time it is in front it begins at its top again.
  $effect(() => { if (!near && scroll) scroll.scrollTop = 0; });
</script>

{#snippet stars()}<Rating label="Your rating" value={mine.stars[part.id] ?? 0} onchange={(value) => { mine.stars[part.id] = value; }} />{/snippet}
<article class="whole" data-corner style:--ground={part.tint ?? inside.tint} aria-label="{placeWords(inside, place)}: {part.name}" inert={!near}>
  <div class="scroll" bind:this={scroll}>
    <header>
      <div class="still"><Picture {inside} {part} top={inside.shape !== 'wide'} /></div>
      <div class="dark"><Shade edge="bottom" words /></div>
      <div class="words">
        <Text as="p" counts>{inside.name}, {placeWords(inside, place).replace(/^(Season|Side)/, (word) => word.toLowerCase())}</Text>
        <Title name={part.name} as="h2" />
        <div class="facts">{#each [stateWords(inside, part), ...factsOf(part)] as fact}<Text quiet counts>{fact}</Text>{/each}</div>
        {#if story}<Text as="p" role="read" lines={3}>{story}</Text>{:else if told}<Text as="p" role="read" quiet>{sealed && part.story ? 'Its story stays hidden until you have seen it.' : 'Nobody has written down what this one is about yet.'}</Text>{/if}
        <div class="does" {@attach focus(() => near)}><Does {inside} {part} /></div>
      </div>
    </header>
    <div class="rows">
      {#if cast.length}<div class="people" data-own-hand><Section title="Who is in it">{#each cast as one (one.name)}<Card shape="circle" caption icon="user" name={one.name} line={one.line} art={one.art} onclick={() => {}} />{/each}</Section></div>{/if}
      <Section title="About" list="whole"><About id={part.id} {story} {said} {facts} /></Section>
    </div>
  </div>
  <div class="close" {@attach focus(() => near)}><Button bare icon="close" label="Close" onclick={onclose} /></div>
</article>

<style>
  .whole { --corner: var(--radius); --side: var(--wide); position: relative; width: var(--wide); height: var(--high); overflow: hidden; background: var(--mixed); --mixed: color-mix(in srgb, var(--ground, var(--canvas)) var(--opacity-off), var(--canvas)); }
  /* What runs out in it runs out into its own colour. */
  .scroll { --canvas: var(--mixed); position: absolute; inset: 0; overflow: hidden auto; overscroll-behavior: contain; scrollbar-width: none; }
  /* The title of the first row is in sight, so you can see there is more. */
  header { position: relative; min-height: calc(var(--high) - var(--space-edge) - var(--size-control)); display: grid; align-items: end; }
  .still, .dark { position: absolute; inset: 0; }
  .still { mask-image: linear-gradient(black 62%, transparent); } /* by hand: it is whole where faces are, and gone where the words begin */
  .dark { inset-block-start: 30%; pointer-events: none; mask-image: linear-gradient(black 62%, transparent); } /* by hand: as far as the words reach */
  .words { position: relative; display: grid; gap: var(--space-nest); max-width: var(--width-read); padding: var(--space-edge); }
  .facts { display: flex; flex-wrap: wrap; gap: 0 var(--space-gap); }
  .does { margin-block-start: var(--space-nest); min-height: var(--size-control); opacity: 0; visibility: hidden; }
  .rows { --width-page: calc(var(--wide) - 2 * var(--space-edge)); position: relative; display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-section); padding-block-end: var(--space-edge); }
  .people { --outer-card: var(--size-dial); min-width: 0; }
  .close { position: absolute; top: var(--space-gap); right: var(--space-gap); opacity: 0; visibility: hidden; }
</style>
