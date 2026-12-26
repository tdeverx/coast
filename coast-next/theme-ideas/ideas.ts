// The ten ideas for the theme picker and the ten for subtitles, by number. Sketches: one is picked, becomes a piece of the kit, and this folder goes.
import type { Component } from 'svelte';
import type { Values } from '../settings/list.svelte';
import type { Themes } from '../materials/themes.svelte';

import ThemeRows from './theme/Rows.svelte';
import ThemeMosaic from './theme/Mosaic.svelte';
import ThemeRings from './theme/Rings.svelte';
import SaidDirect from './said/Direct.svelte';
import SaidChart from './said/Chart.svelte';
import SaidLooks from './said/Looks.svelte';

export type Idea<Props extends Record<string, unknown>> = { name: string; line: string; look: Component<Props> };
export const themeIdeas: Idea<{ themes: Themes }>[] = [
  { name: 'Rows', line: 'Every line is made of its own theme.', look: ThemeRows },
  { name: 'Mosaic', line: 'Small screens. Press what is on the large one to change it.', look: ThemeMosaic },
  { name: 'Rings', line: 'Three rings. Pull one round for more of its colour.', look: ThemeRings },
];
export const saidIdeas: Idea<{ settings: Values }>[] = [
  { name: 'On the picture', line: 'Everything is set where it shows.', look: SaidDirect },
  { name: 'Chart', line: 'Press the line that reads well from where you sit.', look: SaidChart },
  { name: 'Ready looks', line: 'Take one, then make it yours.', look: SaidLooks },
];
