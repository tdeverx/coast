// A few made-up themes, for the pieces that show one.
import { untouched, type Finish } from '../index';

const all = (change: Partial<Finish>) => ({ primary: { ...untouched, ...change }, secondary: { ...untouched, ...change }, controls: { ...untouched, ...change } });
export const themes = [
  { id: 'glass', name: 'Glass', theme: all({}) },
  { id: 'blue', name: 'Blue glass', theme: all({ tint: 'blue', amount: 35 }) },
  { id: 'plain', name: 'Plain', theme: all({ kind: 'plain', opacity: 60 }) },
];
