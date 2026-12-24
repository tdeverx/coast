import type { Component, Snippet } from 'svelte'; import type { Flow } from './flow.svelte';
import Curtain from './takes/Curtain.svelte'; import Already from './takes/Already.svelte'; import Along from './takes/Along.svelte';
export const takes: { id: string; name: string; idea: string; tryit: string; view: Component<{ flow: Flow; play: Snippet }> }[] = [
  { id: 'curtain', name: 'Curtain', idea: 'The credits step aside, and what’s next was waiting behind them.', tryit: 'Press the credits to go back to them.', view: Curtain },
  { id: 'already', name: 'Already there', idea: 'The next one fills the screen behind the credits. Its lights come up as it counts down.', tryit: 'Pull the edge of the credits: back to see them again, or away to start.', view: Already },
  { id: 'along', name: 'Along the way', idea: 'What you finished shrinks into its stop on Climb’s path, and you walk on to the next one.', tryit: 'Press the next stop on the path. It grows to fill the screen.', view: Along }
];
