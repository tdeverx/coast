import type { GlassScene } from './liquid-glass/vendor';

/** What there is to hear from the glass: how long one of its frames took on the page, and how much glass was drawn again in it. */
export type Hears = { took(ms: number): void; drew(count: number): void };
type Scene = Pick<GlassScene, 'telemetry'>;

const scenes = new Set<Scene>(), heard = new Map<Hears, Map<Scene, () => void>>();
const listen = (to: Hears, { telemetry }: Scene) => {
  const off = [telemetry.subscribeWork(to.took), telemetry.subscribeFrames((_, redrawn) => to.drew(redrawn.length))];
  return () => { for (const stop of off) stop(); };
};

/** A screen's glass, for as long as it is there. Frame says so. */
export function working(scene: Scene) {
  scenes.add(scene);
  for (const [to, on] of heard) on.set(scene, listen(to, scene));
  return () => {
    scenes.delete(scene);
    for (const on of heard.values()) { on.get(scene)?.(); on.delete(scene); }
  };
}

/** Hears from all glass there is and all that comes. What shows it stands beside Frame, so it has no other way in. Nothing is timed while nobody listens. */
export function hearGlass(to: Hears) {
  heard.set(to, new Map([...scenes].map((scene) => [scene, listen(to, scene)])));
  return () => {
    for (const stop of heard.get(to)?.values() ?? []) stop();
    heard.delete(to);
  };
}
