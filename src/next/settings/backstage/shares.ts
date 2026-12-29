/** What each takes of the line, in megabits a second, and its share of all that is in use. One nobody knows of takes as much as the others do. */
export function sharesOf(all: readonly { id: string; bitrate?: number | null }[]): { shares: Map<string, number>; rate?: number } {
  const known = all.flatMap(({ bitrate }) => bitrate || []), rate = known.reduce((sum, one) => sum + one, 0), usual = known.length ? rate / known.length : 1;
  const whole = all.reduce((sum, { bitrate }) => sum + (bitrate || usual), 0);
  return { shares: new Map(all.map(({ id, bitrate }) => [id, (bitrate || usual) / whole])), rate: known.length === all.length && known.length ? Math.round(rate * 10) / 10 : undefined };
}
