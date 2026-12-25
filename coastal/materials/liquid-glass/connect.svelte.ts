// How a piece leaves its neighbour and comes back is adapted from upstream GlassMorph (MIT; see vendor/LICENSE).
import { untrack } from 'svelte';
import type { Attachment } from 'svelte/attachments';
import { createSpring, springSet, springTo, stepSpring } from './vendor';
import { forecastSprings, lookAhead } from './vendor/scene/ios/forecast';
import { springOf } from '../../tokens/motion';
import { outOfFocus, type Link } from '../linked.svelte';
import type { GlassScene } from './vendor';
import { meets, rebound } from './press-surface';
import { handSpeed } from '../hand';
import { morphPose, morphScale, placeOf } from './surface-context';
import { resized } from '../resized';

const within = (value: number) => Math.min(1, Math.max(0, value));
/** It is small while it touches what it leaves or flows into, so that never bulges: at half the way it has a quarter of its size. Most of it grows and shrinks clear of that. */
const grown = (apart: number) => within(apart) ** 2;
const smooth = (value: number) => value * value * (3 - 2 * value);
/** What is in it is there only while it stands clear: gone before it runs into something, and not there yet when it comes out. */
const there = (apart: number) => smooth(within((apart - 0.5) / 0.45));

type Place = ReturnType<typeof placeOf>;

/** The spot closest to `own` where it is hidden inside `other`, from one middle to the other. */
function wayInto(own: Place, other: Place) {
  const along = (at: number, size: number, start: number, length: number) => {
    const inset = Math.min(size, length) / 2, middle = at + size / 2;
    return Math.min(start + length - inset, Math.max(start + inset, middle)) - middle;
  };
  return { x: along(own.x, own.width, other.x, other.width), y: along(own.y, own.height, other.y, other.height) };
}

/** The nearest glass of the same group that stands on its own. */
function nearest(node: HTMLElement) {
  const own = placeOf(node);
  let best: HTMLElement | undefined, least = Infinity;
  for (const other of node.closest('[data-lg-group]')?.querySelectorAll<HTMLElement>('[data-lg-member]') ?? []) {
    if (node.contains(other) || other.closest('[data-connected="true"]')) continue;
    const { x, y } = wayInto(own, placeOf(other)), far = Math.hypot(x, y);
    if (far < least) { least = far; best = other; }
  }
  return best;
}

/**
 * Lets a piece be one with the nearest glass of its group, or stand on its own. Between the two it flows out of
 * that glass or back into it, on push, in step with everything else. The movement lives here and nowhere else.
 * `from` is the glass it belongs to, for where another one stands nearer.
 * A number is a finger that holds it on the way: how far it is one with the other, from 0 to 1.
 */
export function connecting(connected: () => boolean | number, link: Link, scene: () => GlassScene | undefined, onjoin?: () => void, from?: () => HTMLElement | undefined): Attachment<HTMLElement> {
  return (node) => {
    const spring = createSpring(1 - Number(untrack(connected)));
    let home: HTMLElement | undefined, way = { x: 0, y: 0 }, revision = 0;
    /** Which way a finger that holds it goes: out, or back in. */
    let held: boolean | undefined;
    const hand = handSpeed();
    /** Out, or back in. */
    let out = false;
    const bounce = rebound(() => {
      const to = out ? { x: -way.x, y: -way.y } : way;
      return out ? [[home, to], [node.querySelector('[data-coast-liquid-material]'), to]] : [[home, to]];
    });
    const share = () => (out ? spring.value : 1 - spring.value);
    const go = (next: boolean) => { out = next; bounce.go(out ? 'leaves' : 'hits', share()); };
    const step = (speed: number) => bounce.step(share(), out ? speed : -speed);

    const draw = (moving = false) => {
      const glass = scene(), apart = spring.value;
      // Only what is in it blurs, the glass takes its shape.
      for (const inside of node.querySelectorAll<HTMLElement>('[data-lg-member] > :not(canvas)')) inside.style.filter = apart === 1 ? '' : outOfFocus(there(apart));
      const poseAt = (value: number) => ({ x: way.x * (1 - value), y: way.y * (1 - value), scale: grown(value) });
      const styleAt = (value: number) => {
        const { x, y, scale } = poseAt(value);
        return { transform: `translate(${x}px,${y}px) scale(${scale})`, opacity: String(there(value)) };
      };
      // Longer threads on the way, and none left once it stands in its place.
      morphScale.set(node, grown(apart) * (1 + within(1 - apart) * 0.64));
      if (glass?.controllers) {
        // At rest nothing is told in advance, so a press on it is seen as it is.
        if (apart === 1 && !moving) morphPose.delete(node);
        else morphPose.set(node, poseAt(apart));
        const ahead = moving ? lookAhead(revision, () => forecastSprings([spring], () => spring.value).map((frame) => frame.value)) : undefined;
        glass.glide(node, styleAt(apart), ahead?.plan(styleAt));
      } else if (apart === 1) {
        node.style.removeProperty('transform');
        node.style.removeProperty('opacity');
      } else Object.assign(node.style, styleAt(apart));
    };
    let leave = () => {};
    const layout = () => {
      // Whoever it was one with is where it comes from, also when others leave at the same time.
      if (!home?.isConnected || (connected() && spring.value === 1)) {
        const next = from?.() ?? nearest(node);
        if (next !== home) { leave(); home = next; leave = home ? resized(size, home) : () => {}; }
      }
      way = home ? wayInto(placeOf(node), placeOf(home)) : { x: 0, y: 0 };
    };
    const size = () => { layout(); draw(spring.active); scene()?.requestFrame(); };
    const still = resized(size, node);

    $effect(() => {
      const joined = connected(), target = 1 - Number(joined);
      revision += 1;
      layout();
      if (spring.value === target && !spring.active) return draw();
      if (link.still || typeof joined === 'number') {
        if (link.still) bounce.stop();
        // Held by a finger the thread pulls and snaps just the same, at the speed of the finger.
        else if (target !== spring.value && held !== target > spring.value) go((held = target > spring.value));
        springSet(spring, target);
        hand.at(target);
        if (!link.still) step(hand.speed());
        draw();
        scene()?.requestFrame();
        if (!target) onjoin?.();
        return;
      }
      springTo(spring, target, springOf('push'), hand.letGo());
      held = undefined;
      go(!!target);
      let told = false;
      const done = meets(node, home), stop = link.run((dt) => {
        const moving = stepSpring(spring, dt);
        if (!moving) done();
        // Told once, also when it was let go or turned round so close that nothing was run into.
        if ((step(spring.velocity) || !moving) && !out && !told) { told = true; onjoin?.(); }
        draw(moving);
        return moving;
      });
      return () => { stop(); done(); };
    });
    return () => {
      bounce.stop();
      still();
      leave();
      morphScale.delete(node);
      morphPose.delete(node);
    };
  };
}
