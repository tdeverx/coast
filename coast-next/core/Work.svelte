<!-- A book, a comic, an album or a game as Coast shows it anywhere. A press opens its page. -->
<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import { Card } from '../../coastal';
  import { greyed } from '../../coastal/plain';
  import Title from '../card/Title.svelte';
  import { useCore } from './core.svelte';
  import { isHere } from './here';
  import { albumOf, type Work } from './media';
  import { usePlays } from './plays.svelte';
  let { work, caption = true, here = false, aired = false, onopen, onpoint, picks }: { work: Work; caption?: boolean; /** It is what the page is showing now. */ here?: boolean; /** Coming out, see `Spec`. */ aired?: boolean; onopen?: () => void; onpoint?: ComponentProps<typeof Card>['onpoint']; picks?: ComponentProps<typeof Title>['picks'] } = $props();
  const core = useCore(), plays = usePlays();
  const there = $derived(aired || isHere(work.kind, work.id)), art = $derived((of: string) => (there ? of : greyed(of)));
  const open = () => core.openWork(work.kind, work.id);
  const play = () => { if (work.kind === 'album') plays.hear(albumOf(work.id)); else open(); };
</script>

<Title kind={work.kind} title={{ id: work.id, name: work.name, tall: art(work.art), wide: art(work.wide ?? work.art), line: work.line, facts: work.done ? { watched: true } : {} }} away={!there} wide={aired} {caption} guide {here} {picks} onopen={onopen ?? open} onplay={play} more={onpoint ? { onpoint } : {}} />
