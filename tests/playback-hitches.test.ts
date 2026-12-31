import { expect, test } from 'bun:test';
import { hitchLimit, hitchWatch, lookEveryMs, type Hitch, type Moment } from '../src/lib/playback/hitches';
import { safeFields } from '../src/lib/diagnostics';

/** A player that plays as told, looked at as the app looks at it. */
function player() {
  const watch = hitchWatch(), told: Hitch[] = [], now: Moment = { at: 0, position: 100, paused: false, seeking: false, rate: 1, ready: true, hidden: false, shown: 0, dropped: 0 };
  const keep = (hitch?: Hitch) => { if (hitch) told.push(hitch); };
  return {
    now, told, watch,
    /** Time goes by. `plays` is how much of it the film moved on. */
    run(ms: number, { plays = 1, every = lookEveryMs, drops = 0 } = {}) {
      for (let left = ms; left > 0; left -= every) {
        const took = Math.min(left, every);
        now.at += took; now.position += took / 1000 * now.rate * plays; now.shown += Math.round(took / 1000 * 24); now.dropped += drops;
        keep(watch.look({ ...now }));
      }
    },
    correct(what: Parameters<typeof watch.correct>[0]) { keep(watch.correct(what, now.at)); },
    settle() { keep(watch.settle(now.at)); },
  };
}

test('a film that plays says nothing, not at another speed and not when the browser is vague about where it is', () => {
  const one = player();
  one.run(5000);
  one.now.rate = 1.03; one.correct('speed'); one.run(5000);
  for (let i = 0; i < 40; i += 1) { one.now.position += i % 2 ? 0.05 : -0.05; one.run(250); }
  expect(one.told).toEqual([]);
});

test('each slip has its reason and how much it cost', () => {
  const cause = (what: (one: ReturnType<typeof player>) => void) => { const one = player(); one.run(3000); what(one); one.run(3000); expect(one.told).toHaveLength(1); return one.told[0]!; };
  expect(cause(one => one.run(500, { plays: 0 }))).toMatchObject({ cause: 'unknown', lostMs: 500, frozenMs: 0, loading: false });
  expect(cause(one => { one.now.ready = false; one.run(500, { plays: 0 }); one.now.ready = true; })).toMatchObject({ cause: 'loading', lostMs: 500 });
  // Over before the next look.
  expect(cause(one => { one.watch.waits(); one.run(500, { plays: 0.3 }); })).toMatchObject({ cause: 'loading' });
  expect(cause(one => { one.now.hidden = true; one.run(1000, { plays: 0.4, every: 1000 }); one.now.hidden = false; })).toMatchObject({ cause: 'hidden', hidden: true, frozenMs: 0 });
  expect(cause(one => one.run(900, { every: 900 }))).toMatchObject({ cause: 'frozen', lostMs: 0, frozenMs: 650 });
  expect(cause(one => one.run(250, { drops: 6 }))).toMatchObject({ cause: 'dropped', dropped: 6 });
  expect(cause(one => { one.correct('speed'); one.run(500, { plays: 0 }); })).toMatchObject({ cause: 'speed', sinceSpeedMs: 0 });
});

test('a picture lost now and then is no slip, and keeps none from ending', () => {
  const one = player(), some = () => { for (let i = 0; i < 8; i += 1) { one.run(500); one.run(250, { drops: 1 }); } };
  some();
  expect(one.told).toEqual([]);
  one.run(500, { plays: 0 }); one.run(1000, { drops: 1 });
  expect(one.told).toMatchObject([{ cause: 'unknown', lostMs: 500 }]);
});

test('a film that is a little too slow all the time is told once it adds up, and single small slips are not', () => {
  const one = player();
  one.run(3000); one.run(37_000, { plays: 0.95 });
  expect(one.told.length).toBeGreaterThan(0);
  const lost = one.told.reduce((sum, { lostMs }) => sum + lostMs, 0);
  expect(lost).toBeWithin(1300, 1900);
  const two = player();
  for (let i = 0; i < 20; i += 1) { two.run(5000); two.run(250, { plays: 0.6 }); }
  expect(two.told).toEqual([]);
});

test('what Coast does to stay together counts until the picture moves again', () => {
  const one = player();
  one.run(3000);
  one.correct('jump'); one.now.seeking = true; one.run(1000, { plays: 0 });
  one.correct('jump'); one.now.seeking = false; one.now.position += 3; one.run(2000);
  expect(one.told).toHaveLength(1);
  expect(one.told[0]).toMatchObject({ cause: 'jump' });
  expect(one.told[0]!.lostMs).toBeWithin(1000, 1800);
  one.correct('party'); one.now.paused = true; one.run(2000, { plays: 0 }); one.now.paused = false; one.run(2000);
  expect(one.told.at(-1)).toMatchObject({ cause: 'party' });
  one.correct('hold'); one.now.paused = true; one.run(500, { plays: 0 }); one.now.paused = false; one.run(2000);
  expect(one.told.map(({ cause }) => cause)).toEqual(['jump', 'party', 'hold']);
});

test('standing still for long is told before it ends, once, and then the rest of it', () => {
  const one = player();
  one.run(3000);
  one.correct('party'); one.now.paused = true; one.run(35_000, { plays: 0 });
  expect(one.told).toMatchObject([{ cause: 'party', lostMs: 10_000 }]);
  one.correct('party'); one.now.paused = false; one.run(2000);
  expect(one.told.map(({ cause }) => cause)).toEqual(['party', 'party']);
  expect(one.told[1]!.lostMs).toBeWithin(25_000, 26_000);
});

test('one that has to load and stops the party is told as both', () => {
  const one = player();
  one.run(3000);
  one.now.ready = false; one.run(750, { plays: 0 });
  one.correct('party'); one.now.paused = true; one.run(1000, { plays: 0 });
  one.now.ready = true; one.now.paused = false; one.run(2000);
  expect(one.told.map(({ cause }) => cause)).toEqual(['loading', 'party']);
});

test('starting, a pause and a place somebody chose are no slips', () => {
  const one = player();
  one.run(1000, { plays: 0 }); one.run(3000);
  one.settle(); one.now.paused = true; one.run(5000, { plays: 0 }); one.now.paused = false; one.run(500, { plays: 0 }); one.run(2000);
  one.settle(); one.now.position += 600; one.run(750, { plays: 0 }); one.run(2000);
  one.now.position -= 30; one.run(2000);
  expect(one.told).toEqual([]);
});

test('a device that slips all the time is told in pieces, a few a minute, and says how many were left out', () => {
  const one = player();
  one.run(3000); one.run(35_000, { plays: 0.8 });
  expect(one.told).toHaveLength(3);
  const may = hitchLimit(2, 60_000);
  expect([0, 1000, 2000, 3000, 61_500].map(at => may(at)?.count)).toEqual([0, 0, undefined, undefined, 2]);
});

test('only known reasons and plain numbers get into the log', () => {
  expect(safeFields({ hitchCause: 'frozen', lostMs: 512.345, tabHidden: false, title: 'private', windowFocused: 'private' })).toEqual({ lostMs: 512.35, hitchCause: 'frozen', tabHidden: false });
  expect(safeFields({ hitchCause: 'private' })).toEqual({});
});
