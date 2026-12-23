import type { Component } from 'svelte';
import type { Feel } from '../shared/feel';
import type { Hero } from './model';
import Horizon from './Horizon.svelte';
export type Direction = { id: string; name: string; idea: string; feel: Feel; view: Component<{ hero: Hero; phone?: boolean }> };
export const directions: Direction[] = [
  { id: 'horizon', name: 'Horizon', idea: 'Everything stands on one line, and the line is how far through you are.', feel: { response: .5, bounce: .12, travel: 16, step: 28, page: 'push' }, view: Horizon },
];
