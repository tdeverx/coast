/** Which way glass answers here. `today` is the kit as it is, the others are what could replace it. `exact` gives all of it the numbers of the round button. */
export type Take = 'today' | 'edges' | 'shape' | 'exact';
export const take = { now: 'today' as Take };
