// The looks of what is upcoming, by number. `0` is how it was, to compare with. All of them are the guide. No looks in here.
import type { ComponentProps } from 'svelte';
import type { Guide } from '../../coastal';
export const takes = { 0: undefined, 1: 'over', 2: 'beside', 3: 'upright', 4: 'open', 5: 'folds' } satisfies Record<number, ComponentProps<typeof Guide>['uncut']>;
export type Take = `${keyof typeof takes}`;
