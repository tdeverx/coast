/**
 * What someone can make subtitles look like, see `Words`. The size is in percent of what they are by themselves.
 * The faces are those a device has by itself, so nothing is loaded for them.
 */
export const wording = { least: 50, most: 200, start: 100 } as const;
export const faces = {
  coast: 'var(--font)',
  serif: 'Georgia, "Times New Roman", serif',
  mono: 'ui-monospace, Menlo, Consolas, monospace',
} as const;
