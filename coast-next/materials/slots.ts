// The two materials by name. Apart from the rest, so a test can read it without Svelte.
export const slots = [
  { id: 'primary', label: 'Primary', line: 'Badges, and buttons on pictures and in the player.', glass: 'Clear' },
  { id: 'secondary', label: 'Secondary', line: 'The pill, the sidebar, menus, the search and the player.', glass: 'Regular' },
] as const;
