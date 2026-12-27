// The materials by name, and what each starts with: what comes up under a finger is light, or it would be lost on the dark. Apart from the rest, so a test can read it without Svelte.
export const slots = [
  { id: 'primary', label: 'Primary', line: 'Badges, and buttons on pictures and in the player.', glass: 'Clear', starts: { tint: 'dark', opacity: 75 } },
  { id: 'secondary', label: 'Secondary', line: 'The pill, the sidebar, menus, the search and the player.', glass: 'Regular', starts: { tint: 'dark', opacity: 75 } },
  { id: 'controls', label: 'Controls', line: 'What comes up under your finger in segments, switches and sliders.', glass: 'Clear', starts: { tint: 'light', opacity: 15 } },
] as const;
