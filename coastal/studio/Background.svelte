<!-- What the thing in a `Studio` stands on, as lines for its options: the picture, a pattern, the dots of a canvas, or nothing. It is the same everywhere something is looked at. -->
<script lang="ts">
  import Cell from '../elements/Cell.svelte';
  import Picker from '../elements/Picker.svelte';
  import Slider from '../elements/Slider.svelte';
  import { startGround, type Ground } from './ground';
  import { patternColours, patterns, washes, type Pattern } from './pattern';
  let { ground = $bindable(startGround), start = startGround, arts }: {
    /** What it is now. Hand the same one to the `Studio`. */
    ground?: Ground;
    /** What it is until someone picks something else. */
    start?: Ground;
    /** Pictures to pick from. Without these there is one, that of the thing itself. */
    arts?: { id: string; name: string; art: string }[];
  } = $props();
  const pattern = $derived(ground.pattern), set = (part: Partial<Pattern>) => { ground = { ...ground, pattern: { ...pattern, ...part } }; };
  const colours: Record<Pattern['colour'], string> = { info: 'Blue', success: 'Green', warning: 'Amber', danger: 'Red', ink: 'White' };
  const marks: Record<Pattern['marks'], string> = { dots: 'Dots', grid: 'Grid', stripes: 'Stripes', diagonal: 'Diagonal', waves: 'Waves', checks: 'Checks' };
  const lights: Record<Pattern['wash'], string> = { round: 'Round', diagonal: 'Diagonal', across: 'Across', none: 'None' };
  const kinds = { pattern: 'Pattern', dots: 'Dot grid', none: 'Nothing' } as const;
  const own = 'art ', named = ({ on, art }: Ground) => (on === 'art' ? own + (art ?? '') : on);
  const pick = (to: string) => { ground = to.startsWith(own) ? { ...ground, on: 'art', art: to.slice(own.length) || undefined } : { ...ground, on: to as Ground['on'] }; };
  const pictures = $derived(arts ? arts.map(({ id, name, art }) => ({ value: own + id, label: name, art, group: 'Pictures' })) : [{ value: own, label: 'Picture' }]);
  const others = Object.entries(kinds).map(([value, label]) => ({ value, label }));
</script>

<Picker icon="image" label="Background" value={named(ground)} options={arts ? [...others, ...pictures] : [...pictures, ...others]} onchange={(to) => pick(String(to))} onreset={named(ground) === named(start) ? undefined : () => pick(named(start))} />
{#if ground.on === 'pattern'}
  <Picker icon="sparkle" label="Colour" value={pattern.colour} options={patternColours.map((value) => ({ value, label: colours[value] }))} onchange={(colour) => set({ colour: colour as Pattern['colour'] })} />
  <Picker icon="layers" label="Pattern" value={pattern.marks} options={patterns.map((value) => ({ value, label: marks[value] }))} onchange={(to) => set({ marks: to as Pattern['marks'] })} />
  <Picker icon="moon" label="Light" value={pattern.wash} options={washes.map((value) => ({ value, label: lights[value] }))} onchange={(wash) => set({ wash: wash as Pattern['wash'] })} />
  <!-- by hand: as near and as far apart as the marks still read as a pattern -->
  <Cell icon="ruler" label="Spacing" value={String(pattern.apart)}><Slider min={16} max={72} step={2} says={(px) => `${px} pixels`} bind:value={() => pattern.apart, (apart) => set({ apart })} /></Cell>
{/if}
