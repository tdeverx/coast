/** Which way glass answers here. `today` is the kit as it is, the others are what could replace it.
 *  `small` and `natural` move large glass as a small model of itself, `exact` gives all of it the numbers of the round button. */
export const takes = ['today', 'small', 'natural', 'exact', 'edges', 'shape'] as const;
export type Take = (typeof takes)[number];
export const take = { now: 'today' as Take };
