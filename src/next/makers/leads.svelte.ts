// Where someone in a cast leads. The shell says it, since only that knows the sidebar.
export type Someone = { /** Which one they are on TMDB. */ id: number; name: string; art?: string; /** Who they are in the title they were pressed in. */ line?: string };
export const leads = $state<{ person?: (someone: Someone) => void }>({});
/** A press on a link to someone's page brings the short version. With a key held it stays a link. */
export const meets = (someone: Someone) => (event: MouseEvent) => { if (!leads.person || event.metaKey || event.ctrlKey || event.shiftKey) return; event.preventDefault(); leads.person(someone); };
