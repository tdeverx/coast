import type { Stops } from 'coastal';
/** The page and its foot stand in two layers, and the bar at the foot moves the page. */
export class Trip { away = $state<'up' | 'down'>(); look = $state<number>(); line = $state<Stops>(); }
