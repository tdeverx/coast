// How a piece leaves its neighbour and comes back is adapted from upstream GlassMorph (MIT; see vendor/LICENSE).
import { untrack } from 'svelte';
import type { Attachment } from 'svelte/attachments';
import { createSpring, springSet, springTo, stepSpring } from './vendor';
import { forecastSprings, lookAhead } from './vendor/scene/ios/forecast';
import { motions } from '../../tokens/motion';
import { outOfFocus, type Link } from '../linked.svelte';
import type { GlassScene } from './vendor';
import { SNAPS, touchOf } from './press-surface';
import { morphPose, morphScale } from './surface-context';

/** Where a piece coming back is taken in. */
const MEETS = 0.1;

const within = (value: number) => Math.min(1, Math.max(0, value));
/** Slow to shrink away, quick to grow. */
const grown = (apart: number) => 1 - (1 - within(apart)) ** 2;
const smooth = (value: number) => value * value * (3 - 2 * value);
/** What is in it is there only while there is room for it. */
const there = (apart: number) => smooth(within((apart - 0.25) * 2));

/** Where something is laid out, whatever is moving it at the moment. */
function placeOf(node: HTMLElement) {
  let x = 0, y = 0;
  for (let at: HTMLElement | null = node; at; at = at.offsetParent as HTMLElement | null) { x += at.offsetLeft; y += at.offsetTop; }
  return { x, y, width: node.offsetWidth, height: node.offsetHeight };
}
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
  for (const other of node.closest('[data-lg-group]')?.querySelectorAll<HTMLElement>('[data-coast-liquid-material]') ?? []) {
    if (node.contains(other) || other.closest('[data-connected="true"]')) continue;
    const { x, y } = wayInto(own, placeOf(other)), far = Math.hypot(x, y);
    if (far < least) { least = far; best = other; }
  }
  return best;
}

/**
 * Lets a piece be one with the nearest glass of its group, or stand on its own. Between the two it flows out of
 * that glass or back into it, on push, in step with everything else. The movement lives here and nowhere else.
 */
export function connecting(connected: () => boolean, link: Link, scene: () => GlassScene | undefined, joined?: () => void): Attachment<HTMLElement> {
  return (node) => {
    const spring = createSpring(Number(!untrack(connected)));
    let home: HTMLElement | undefined, way = { x: 0, y: 0 }, revision = 0;

    const draw = (moving = false) => {
      const glass = scene(), apart = spring.value;
      // Only what is in it blurs, the glass takes its shape.
      for (const inside of node.querySelectorAll<HTMLElement>('[data-coast-liquid-material] > :not(canvas)')) inside.style.filter = apart === 1 ? '' : outOfFocus(there(apart));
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
    const layout = () => {
      // Whoever it was one with is where it comes from, also when others leave at the same time.
      if (!home?.isConnected || (connected() && spring.value === 1)) {
        if (home) sizes.unobserve(home);
        home = nearest(node);
        if (home) sizes.observe(home);
      }
      way = home ? wayInto(placeOf(node), placeOf(home)) : { x: 0, y: 0 };
    };
    const sizes = new ResizeObserver(() => { layout(); draw(spring.active); scene()?.requestFrame(); });
    sizes.observe(node);

    $effect(() => {
      const target = Number(!connected());
      revision += 1;
      layout();
      if (spring.value === target && !spring.active) return draw();
      if (link.still) {
        springSet(spring, target);
        draw();
        scene()?.requestFrame();
        if (!target) joined?.();
        return;
      }
      const { response, bounce } = motions.push;
      springTo(spring, target, { response, dampingRatio: 1 - bounce });
      // All the speed it picks up on the way goes into the rebound, always the way it travels. Coming loose, it
      // pulls its neighbour along until the thread snaps. Coming home, it knocks its neighbour on.
      let top = 0;
      return link.run((dt) => {
        const before = spring.value, moving = stepSpring(spring, dt), now = spring.value;
        top = Math.max(top, Math.abs(spring.velocity));
        if (target && before < SNAPS && now >= SNAPS) {
          for (const pulled of [node.querySelector('[data-coast-liquid-material]'), home]) touchOf(pulled)?.nudge(-way.x * top, -way.y * top);
        }
        if (!target && before > MEETS && now <= MEETS) {
          touchOf(home)?.nudge(way.x * top, way.y * top, true);
          joined?.();
        }
        draw(moving);
        return moving;
      });
    });
    return () => {
      sizes.disconnect();
      morphScale.delete(node);
      morphPose.delete(node);
    };
  };
}
