/** How bad a number is: fine, worth a look, or felt by whoever uses it. They are the tones of a Dot. */
export type Severity = 'success' | 'warning' | 'danger';
export type Reading = { id: string; tone: Severity; said: string };

/** Everything that is counted. Times are in ms. */
export type Counted = {
  fps: number;
  /** What one picture of this screen takes. */
  period: number;
  /** The worst frame of the last five seconds. */
  worst: number;
  /** The frames of the last ten seconds longer than `PAUSE`. */
  pauses: number[];
  /** The most glass drawn again in one frame, and what the frames of the glass took on the page. None while it is at rest. */
  glass?: { redrawn: number; each: number; most: number };
  /** The slowest answer from the server in the last ten seconds. */
  answer?: number;
  /** What the pictures of this page weighed, in bytes. */
  pictures: number;
  /** What plays. How much of it is loaded ahead counts only while there is more to load. */
  film?: { shown: number; dropped: number; ahead: number; whole: boolean };
};

/** Longer than this is a pause you can see. */
export const PAUSE = 50;
const rank: Severity[] = ['success', 'warning', 'danger'];
const upTo = (value: number, fine: number, fair: number): Severity => (value <= fine ? 'success' : value <= fair ? 'warning' : 'danger');
const worse = (...all: Severity[]) => rank[Math.max(...all.map((one) => rank.indexOf(one)))]!;
const time = (ms: number) => (ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms)} ms`);

/** Every number with how bad it is and the words for it, the ones that are felt most first. */
export function readings({ fps, period, worst, pauses, glass, answer, pictures, film }: Counted): Reading[] {
  const rate = Math.round(1000 / period), longest = Math.max(0, ...pauses), all: Reading[] = [
    { id: 'rate', tone: fps >= rate * 0.9 ? 'success' : fps >= rate * 0.6 ? 'warning' : 'danger', said: `${fps} of ${rate} fps` },
    { id: 'worst', tone: upTo(worst, period * 2.2, Math.max(PAUSE, period * 3.5)), said: `Slowest frame ${time(worst)}` },
    { id: 'pauses', tone: !pauses.length ? 'success' : pauses.length < 3 && longest <= 100 ? 'warning' : 'danger', said: pauses.length ? `${pauses.length} ${pauses.length === 1 ? 'pause' : 'pauses'}, longest ${time(longest)}` : 'No pauses' },
    { id: 'redrawn', tone: upTo(glass?.redrawn ?? 0, 6, 14), said: `${glass?.redrawn ?? 0} glass redrawn` },
    { id: 'glass', tone: glass ? worse(upTo(glass.each, period * 0.25, period * 0.5), upTo(glass.most, period * 0.6, period)) : 'success', said: glass ? `Glass ${glass.each.toFixed(1)} ms, most ${glass.most.toFixed(1)}` : 'Glass at rest' },
    { id: 'answer', tone: upTo(answer ?? 0, 500, 2000), said: answer === undefined ? 'No requests' : `Slowest request ${time(answer)}` },
    { id: 'pictures', tone: upTo(pictures, 10e6, 25e6), said: `Pictures ${(pictures / 1e6).toFixed(1)} MB` },
  ];
  if (film) all.push({
    id: 'film', tone: worse(upTo(film.shown ? film.dropped / film.shown : 0, 0.01, 0.05), film.whole || film.ahead >= 10 ? 'success' : film.ahead >= 3 ? 'warning' : 'danger'),
    said: `Video ${film.dropped} dropped, ${Math.round(film.ahead)} s ahead`,
  });
  return all;
}
