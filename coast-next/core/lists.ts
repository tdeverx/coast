// What someone put together. No looks in here.
import * as pool from '../row-styles/pool';

/** In their order. */
export const lists = [{ name: 'For rainy days', titles: pool.pick(['practical-magic', 'lake-house', 'heartstopper', 'the-gilded-age', 'ratatouille', 'stardust', 'casper', 'two-weeks']) }, { name: 'With the whole family', titles: pool.ofGenre('Family', 4, 9) }, { name: 'One more episode', titles: pool.shows.slice(8, 18) }];
