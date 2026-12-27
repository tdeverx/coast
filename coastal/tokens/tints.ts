/**
 * What someone can tint a material with, see `theme`. Most are colours the kit already has, by the name of their token.
 * The ones with a colour of their own are only for this.
 */
export const tints = {
  light: '--ink', dark: '--canvas',
  lavender: '--accent', blue: '--info', teal: '#2fd6d0', green: '--success',
  amber: '--warning', orange: '#ff8b3d', red: '--danger', pink: '#ff6fb8', violet: '#8f6bff',
} as const;
