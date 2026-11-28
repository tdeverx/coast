import { expect, test } from 'bun:test';

const source = await Bun.file(new URL('../src/lib/ui/heroes/stretch.ts', import.meta.url)).text();
const javascript = new Bun.Transpiler({ loader: 'ts' }).transformSync(source).replace('export function', 'function');

test('only a top-edge pull stretches the hero and reduced motion clears it', () => {
  const surface = new EventTarget();
  const motion = Object.assign(new EventTarget(), { matches: false });
  const scroll = { scrollTop: 0 };
  const styles = new Map<string, string>();
  const hero = {
    closest: () => null,
    getClientRects: () => [{}],
    style: {
      setProperty: (name: string, value: string) => styles.set(name, value),
      removeProperty: (name: string) => styles.delete(name),
    },
  };
  const action = new Function('window', 'document', 'Element', javascript + '\nreturn stretchHeroAtTop;')(
    Object.assign(surface, { matchMedia: () => motion, innerHeight: 720 }), { scrollingElement: scroll }, class {},
  );
  const wheel = (deltaY: number) => surface.dispatchEvent(Object.assign(new Event('wheel'), { deltaY, deltaX: 0, deltaMode: 0 }));
  const binding = action(hero);
  try {
    wheel(-80);
    expect(styles.get('--hero-pull')).toBe('scaleY(1.03)');
    expect(scroll.scrollTop).toBe(0);
    wheel(80);
    expect(styles.has('--hero-pull')).toBe(false);
    scroll.scrollTop = 20;
    wheel(-80);
    expect(styles.has('--hero-pull')).toBe(false);
    scroll.scrollTop = 0;
    wheel(-160);
    expect(styles.get('--hero-pull')).toBe('scaleY(1.04)');
    motion.matches = true;
    motion.dispatchEvent(new Event('change'));
    wheel(-80);
    expect(styles.has('--hero-pull')).toBe(false);
  } finally {
    binding.destroy();
  }
});
