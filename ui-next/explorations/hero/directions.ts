import type { Component } from 'svelte';
import type { Feel } from '../shared/feel';
import type { Hero } from '../../system/hero/hero';
import Horizon from '../../system/hero/Horizon.svelte';
import Carousel from '../../system/hero/Carousel.svelte';
import Panel from '../../system/hero/Panel.svelte';
export type Direction = { id: string; name: string; idea: string; feel: Feel; view: Component<{ hero: Hero; phone?: boolean }> };
export const directions: Direction[] = [
  { id: 'horizon', name: 'Horizon', idea: 'Everything stands on one line, and the line is how far through you are.', feel: { response: .5, bounce: .12, travel: 16, step: 28, page: 'push' }, view: Horizon },
  { id: 'carousel', name: 'Carousel', idea: 'The cover is the hero, with its neighbours either side to flick through.', feel: { response: .5, bounce: .16, travel: 14, step: 24, page: 'turn' }, view: Carousel },
  { id: 'panel', name: 'Panel', idea: 'The picture is left alone and everything else is on one piece of glass.', feel: { response: .44, bounce: .1, travel: 12, step: 24, page: 'lift' }, view: Panel },
];
