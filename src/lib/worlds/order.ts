/** The order it came out in is the one people know, so that one is first: the page opens with it, and titles keep its order in every list. */
export const mainOrder = <T extends { type: string }>(orders: readonly T[]) => orders.toSorted((one, other) => Number(other.type === 'release') - Number(one.type === 'release'));

const guess: Record<string, { minutes: number; episodes: number }> = { movie: { minutes: 120, episodes: 1 }, series: { minutes: 45, episodes: 8 }, special: { minutes: 50, episodes: 1 }, ova: { minutes: 30, episodes: 1 }, short: { minutes: 10, episodes: 1 }, 'one-shot': { minutes: 15, episodes: 1 } };
/** How long all of it takes. What nobody knows is taken to be as long as most of its kind. */
export function minutesOf({ kind, season, runtime, episodes }: { kind: string; season: number | null; runtime?: number | null; episodes?: number | null }) {
  const usual = guess[season === null ? kind : 'series'] ?? guess.movie!;
  return Math.max(1, Math.round((runtime || usual.minutes) * (kind === 'movie' ? 1 : episodes || usual.episodes)));
}
