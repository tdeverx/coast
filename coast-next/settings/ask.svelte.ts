/** What has to be said yes to before it happens. One at a time, on whatever page it is. */
export type Ask = { title: string; message: string; yes: string; /** Something is lost. */ danger?: boolean; run: () => void };
class Asker { now = $state.raw<Ask>(); }
export const asker = new Asker();
