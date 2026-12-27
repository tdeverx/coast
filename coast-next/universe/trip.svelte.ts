import type { Stops } from '../../coastal';
/** The page and its foot stand in two layers, and the bar at the foot moves the page. */
export const trip = $state<{ away?: 'up' | 'down'; look?: number; line?: Stops }>({});
