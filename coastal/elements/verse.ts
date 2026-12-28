/** Something said or sung, and when, in seconds. */
export type Line = { at: number; text: string };
/** Which one it is at now, or -1 before the first. */
export const lineAt = (lines: Line[], at: number) => lines.findLastIndex((line) => line.at <= at);
