import { expect, test } from 'bun:test';
import { createSpring, springTo, stepSpring } from '../materials/liquid-glass/vendor/core/spring';
import { motions, springOf, type MotionName, type Moves } from './motion';

/** How many pictures it takes, and the largest step it ever takes to be there. */
function goes(name: MotionName, to: number, moves?: Moves) {
  const spring = createSpring();
  springTo(spring, to, springOf(name, moves));
  let pictures = 0, before = 0;
  do { before = spring.value; pictures++; } while (stepSpring(spring, 1 / 60) && pictures < 1000);
  return { pictures, last: Math.abs(to - before), there: spring.value === to };
}

test('what looks different has arrived once nobody can see the rest of it', () => {
  for (const name of Object.keys(motions) as MotionName[]) {
    const way = goes(name, 1), look = goes(name, 1, 'look');
    expect(look.there).toBe(true);
    // Less than a step of a colour, of which there are 255.
    expect(look.last).toBeLessThan(1 / 255);
    expect(look.pictures).toBeLessThan(way.pictures * 0.8);
  }
});

test('px have arrived once what is written down of them no longer changes', () => {
  for (const name of Object.keys(motions) as MotionName[]) {
    const way = goes(name, 400), px = goes(name, 400, 'px');
    expect(px.there).toBe(true);
    expect(px.last).toBeLessThan(0.05);
    expect(px.pictures).toBeLessThan(way.pictures);
  }
});
