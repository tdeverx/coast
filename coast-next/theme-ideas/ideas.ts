// The ten ideas for the theme picker and the ten for subtitles, by number. Sketches: one is picked, becomes a piece of the kit, and this folder goes.
import type { Component } from 'svelte';
import type { Values } from '../settings/list.svelte';
import type { Themes } from '../materials/themes.svelte';

import ThemeRows from './theme/Rows.svelte';
import ThemeMosaic from './theme/Mosaic.svelte';
import ThemeRings from './theme/Rings.svelte';
import ThemeWheel from './theme/Wheel.svelte';
import ThemeDeck from './theme/Deck.svelte';
import ThemePad from './theme/Pad.svelte';
import ThemeDrift from './theme/Drift.svelte';
import ThemeSentence from './theme/Sentence.svelte';
import ThemeField from './theme/Field.svelte';
import ThemeFan from './theme/Fan.svelte';
import SaidDirect from './said/Direct.svelte';
import SaidChart from './said/Chart.svelte';
import SaidLooks from './said/Looks.svelte';
import SaidFour from './said/Four.svelte';
import SaidRuler from './said/Ruler.svelte';
import SaidLayers from './said/Layers.svelte';
import SaidLens from './said/Lens.svelte';
import SaidPlayer from './said/Player.svelte';
import SaidScript from './said/Script.svelte';
import SaidReels from './said/Reels.svelte';

export type Idea<Props extends Record<string, unknown>> = { name: string; line: string; look: Component<Props> };
export const themeIdeas: Idea<{ themes: Themes }>[] = [
  { name: 'Rows', line: 'Every line is made of its own theme.', look: ThemeRows },
  { name: 'Mosaic', line: 'Small screens. Press what is on the large one to change it.', look: ThemeMosaic },
  { name: 'Rings', line: 'Three rings. Pull one round for more of its colour.', look: ThemeRings },
  { name: 'Wheel', line: 'Spin it. The one that comes to rest at the top is in use.', look: ThemeWheel },
  { name: 'Pad', line: 'One theme to a page. Pull the page off for the next.', look: ThemePad },
  { name: 'Deck', line: 'A deck of cards. Press one and it comes out on top.', look: ThemeDeck },
  { name: 'Drift', line: 'Bubbles that float about. Press one and it swells in the middle.', look: ThemeDrift },
  { name: 'Sentence', line: 'Written out. Press a bright word, pull a number sideways.', look: ThemeSentence },
  { name: 'Field', line: 'Colours across, more of them higher up. Move a piece.', look: ThemeField },
  { name: 'Fan', line: 'A fan of paint cards. Press one and it stands upright.', look: ThemeFan },
];
export const saidIdeas: Idea<{ settings: Values; themes: Themes }>[] = [
  { name: 'On the picture', line: 'Everything is set where it shows.', look: SaidDirect },
  { name: 'Chart', line: 'Press the line that reads well from where you sit.', look: SaidChart },
  { name: 'Ready looks', line: 'Take one, then make it yours.', look: SaidLooks },
  { name: 'Four pictures', line: 'The same line on the four hardest pictures at once.', look: SaidFour },
  { name: 'Ruler', line: 'The size is measured: slide the ruler under the needle.', look: SaidRuler },
  { name: 'Layers', line: 'Taken apart into three sheets. Press one and change it.', look: SaidLayers },
  { name: 'Lens', line: 'Turn the ring round the lens for the size.', look: SaidLens },
  { name: 'In the player', line: 'Set where they are read, while the film goes on.', look: SaidPlayer },
  { name: 'Reels', line: 'Roll a reel. What stops in the window is chosen.', look: SaidReels },
  { name: 'The lines themselves', line: 'The subtitles say what can be done. Press the underlined words.', look: SaidScript },
];
