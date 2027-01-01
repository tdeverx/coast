// From the stats page (`coast-next/time`, number 1). Many things that go to new places at once, each on a spring of its own and one a little after the other. One step for all of them, taken before the glass draws.
import { useLink } from '../../coastal/materials/linked.svelte';
import { motions, type MotionName } from '../../coastal/tokens/motion';

/** Left, top, width, height, turned in degrees, and how much of it there is. */
export type Spot = readonly [x: number, y: number, w: number, h: number, turn: number, much: number];
export function useField(on: MotionName = 'carry') {
  const link = useLink(), { response, bounce } = motions[on], stiff = (2 * Math.PI / response) ** 2, drag = 2 * (1 - bounce) * (2 * Math.PI / response);
  const nodes = new Map<string, { node: HTMLElement; now: number[]; pace: number[]; to: Spot; wait: number }>();
  let runs = false, stop = () => {};
  const write = ({ node, now }: { node: HTMLElement; now: number[] }) => {
    const [x, y, w, h, turn, much] = now as [number, number, number, number, number, number];
    node.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${turn.toFixed(2)}deg)`;
    node.style.width = `${Math.max(0, w).toFixed(2)}px`; node.style.height = `${Math.max(0, h).toFixed(2)}px`;
    node.style.opacity = Math.min(1, Math.max(0, much)).toFixed(3);
  };
  const step = (dt: number) => {
    // by hand: after a pause it does not jump, and a slow picture is taken in small steps
    const whole = Math.min(dt, 0.05), many = Math.ceil(whole / 0.008) || 1, bit = whole / many;
    let going = false;
    for (const one of nodes.values()) {
      if (one.wait > 0) { one.wait -= dt; going = true; continue; }
      let far = 0;
      for (let i = 0; i < 6; i += 1) {
        for (let n = 0; n < many; n += 1) { one.pace[i]! += (stiff * (one.to[i]! - one.now[i]!) - drag * one.pace[i]!) * bit; one.now[i]! += one.pace[i]! * bit; }
        far = Math.max(far, Math.abs(one.to[i]! - one.now[i]!) * (i === 5 ? 100 : 1), Math.abs(one.pace[i]!) * (i === 5 ? 10 : 0.1));
      }
      if (far < 0.05) { if (far) { one.now = [...one.to]; one.pace.fill(0); write(one); } continue; }
      write(one); going = true;
    }
    runs = going;
    return going;
  };
  return {
    link,
    keep: (id: string) => (node: HTMLElement) => { nodes.set(id, { node, now: [0, 0, 0, 0, 0, 0], pace: [0, 0, 0, 0, 0, 0], to: [0, 0, 0, 0, 0, 0], wait: 0 }); return () => { nodes.delete(id); }; },
    /** `wait` in seconds. With `at` they are there at once, or start from there. */
    go(spots: ReadonlyMap<string, Spot>, wait: (id: string) => number = () => 0, at?: ReadonlyMap<string, Spot> | true) {
      for (const [id, one] of nodes) {
        const to = spots.get(id) ?? [one.now[0]!, one.now[1]!, one.now[2]!, one.now[3]!, one.now[4]!, 0] as const;
        one.to = to; one.wait = link.still ? 0 : wait(id);
        const from = at === true || link.still ? to : at?.get(id);
        if (from) { one.now = [...from]; one.pace.fill(0); write(one); }
      }
      if (!runs) { runs = true; stop(); stop = link.run(step); }
    },
    stop: () => stop(),
  };
}
