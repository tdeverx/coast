import { expect, test } from 'bun:test';
import { Fireworks, kinds, lightOf, RISE, type FireworkKind } from './fireworks';
import { effectInks } from './inks';
import { airSettings, blown, effectSettings, fit } from './settings';
import { makeLedge } from './weather';

const chance = (seed = 7) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const show = (seed?: number) => { const it = new Fireworks(chance(seed)); it.width = 1440; it.height = 900; it.strength = 0.65; return it; };

test('a few go up, and then it is dark again', () => {
  for (let seed = 1; seed < 30; seed++) {
    const it = show(seed);
    it.volley();
    expect(it.shells.length).toBeGreaterThan(0);
    expect(it.shells.length).toBeLessThan(4);
    let time = 0;
    while (!it.dark && time < 20) { it.step(1 / 60); time += 1 / 60; }
    expect(time).toBeLessThan(12);
    expect(it.pause).toBeGreaterThan(1);
  }
});

test('each has the screen to itself', () => {
  for (let seed = 1; seed < 30; seed++) {
    const it = show(seed);
    for (let i = 0; i < 4; i++) it.volley();
    it.shells.forEach(({ x, y }, i) => {
      expect(x).toBeGreaterThanOrEqual(144); expect(x).toBeLessThanOrEqual(1296); expect(y).toBeLessThan(450);
      if (i) expect(Math.abs(x - it.shells[i - 1]!.x)).toBeGreaterThan(80);
    });
  }
});

test('light comes with the burst and goes with the last star', () => {
  const air = { wind: 0, gravity: 1, linger: 1 };
  for (const kind of Object.keys(kinds) as FireworkKind[]) {
    expect(lightOf({ kind, air, age: -RISE / 2 })).toBe(0);
    expect(lightOf({ kind, air, age: 0.08 })).toBeGreaterThan(0.6);
    expect(lightOf({ kind, air, age: kinds[kind].lasts })).toBe(0);
  }
});

test('a spark jumps off what it lands on, and one behind the page does not', () => {
  for (const front of [true, false]) {
    const it = show(), ledge = makeLedge(1, 0, 1);
    it.place(ledge, { x: 0, y: 200, width: 400, height: 100 });
    it.ledges.set('card', ledge);
    it.sparks.push({ x: 200, y: 180, vx: 0, vy: 150, r: 1, ink: 'gold', left: 3, of: 3, turn: 0, front });
    for (let i = 0; i < 40; i++) it.step(1 / 60);
    if (front) expect(it.sparks[0]!.y).toBeLessThan(201); else expect(it.sparks[0]!.y).toBeGreaterThan(210);
  }
});

test('it goes up in the colours and kinds it is given, and never the same twice in a row', () => {
  const it = show();
  it.colours = ['gold', 'red', 'green']; it.kinds = ['ring', 'palm'];
  for (let i = 0; i < 40; i++) it.volley();
  it.shells.forEach(({ ink, heart, kind }, i) => {
    expect(['gold', 'red', 'green']).toContain(ink); expect(['gold', 'red', 'green']).toContain(heart); expect(['ring', 'palm']).toContain(kind);
    if (i) { expect(ink).not.toBe(it.shells[i - 1]!.ink); expect(kind).not.toBe(it.shells[i - 1]!.kind); }
  });
  it.colours = []; it.shells = []; it.volley();
  expect(effectInks).toContain(it.shells[0]!.ink);
});

test('wind takes sparks along, and what lingers takes longer to go', () => {
  const usual = { wind: 0, gusts: 0, gravity: 100, linger: 100 }, end = (air: typeof usual) => {
    const it = show(3); Object.assign(it, blown(air, 0)); it.volley();
    let time = 0, x = 0; while (!it.dark && time < 40) { it.step(1 / 60); time += 1 / 60; if (it.sparks[0]) x = it.sparks[0].x; }
    return { time, x };
  };
  expect(end({ ...usual, wind: 100 }).x).toBeGreaterThan(end(usual).x + 50);
  expect(end({ ...usual, linger: 200 }).time).toBeGreaterThan(end(usual).time + 1);
});

test('no value gets past its ends, and each piece starts at the usual one', async () => {
  expect(fit(airSettings.wind, 5000)).toBe(100); expect(fit(airSettings.gravity, 0)).toBe(25); expect(fit(airSettings.linger, NaN)).toBe(100);
  for (const [file, name] of [['Fireworks', 'fireworks'], ['Weather', 'snow'], ['Weather', 'rain'], ['Fog', 'fog']] as const) {
    const source = await Bun.file(new URL(`./${file}.svelte`, import.meta.url)).text();
    for (const [key, set] of Object.entries(effectSettings[name])) if ('min' in set) expect(source).toContain(`${key} = ${set.usual}`);
  }
});
