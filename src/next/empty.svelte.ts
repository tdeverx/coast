// Whether the page that comes has nothing to show yet, so the one before stays until it has. No looks in here.
const waiting = new Set<object>();
/** Said by a page while all of it would be a placeholder. One that has a name, a picture or a single row to show is not empty. */
export const whileEmpty = (is: () => boolean) => { $effect(() => { if (!is()) return; const mine = {}; waiting.add(mine); return () => { waiting.delete(mine); }; }); };
export const isEmpty = () => waiting.size > 0;
/** Another page is there, so what the one before was waiting for no longer matters. */
export const clearEmpty = () => waiting.clear();
/** This address opened something beside the page, and the page that goes with it is not there yet. */
export const passing = $state({ is: false });
