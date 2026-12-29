// The way to say that something is wrong with a title, from wherever it stands: its menu, or the player with the very moment. The shell sets it to the page in the sidebar.
export type Caught = { /** Seconds into it. */ moment: number; /** What was on the screen then. */ still?: string };
export const telling: { open: (id: string, caught?: Caught) => void } = { open: () => {} };
