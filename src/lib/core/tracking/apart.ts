import { sql, type SQL } from 'drizzle-orm';
/** Watched in someone's own mix. That counts in what they have seen, and never moves where they are. */
export const APART = 'mix';
/** Everything that says where someone is leaves those out. */
export const moves = (event: SQL) => sql`${event}.source<>${APART}`;
/** What was watched in a mix only goes elsewhere if they asked for that, and its event then says so. */
export const told = (event: SQL) => sql`(${event}.source<>${APART} or ${event}.value is true)`;
