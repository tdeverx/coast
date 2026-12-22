import { describe, expect, test } from 'bun:test';
import { limitTranslation, translationBounds } from '../src/lib/ui/materials/liquid-glass/drag';
import { resolveMaterial } from '../src/lib/ui/materials/liquid-glass/vendor/core/material';
import { sameSceneOptions, sameSurfaceOptions } from '../src/lib/ui/materials/liquid-glass/surface-options';


describe('standalone liquid glass material', () => {
  test('drag leaves an equal inset on all sides of a centered surface', () => {
    const stage = { clientWidth: 500, clientHeight: 300 } as HTMLElement;
    const lens = { offsetWidth: 200, offsetHeight: 120 } as HTMLElement;
    const bounds = translationBounds(stage, lens, 12);
    expect(bounds).toEqual({ x: 138, y: 78 });
    expect(limitTranslation(-160, bounds.x)).toBe(-138);
    expect(limitTranslation(85, bounds.y)).toBe(78);
    expect(limitTranslation(30, bounds.x)).toBe(30);
  });

  test('a narrower stage does not invert or widen the drag limits', () => {
    const stage = { clientWidth: 200, clientHeight: 116 } as HTMLElement;
    const lens = { offsetWidth: 200, offsetHeight: 120 } as HTMLElement;
    expect(translationBounds(stage, lens, 12)).toEqual({ x: 0, y: 0 });
  });

  test('regular and clear retain the upstream frost and dispersion distinction', () => {
    const base = { appearance: 'dark', width: 200, height: 120, tint: null } as const;
    const regular = resolveMaterial({ ...base, kind: 'regular' });
    const clear = resolveMaterial({ ...base, kind: 'clear' });
    expect(regular.frost).toBe(10);
    expect(regular.dispersion).toBe(0);
    expect(clear.frost).toBe(0);
    expect(clear.dispersion).toBeGreaterThan(0);
    expect(resolveMaterial({ ...base, kind: 'clear', floating: true }).frost).toBeGreaterThan(0);
  });
});

describe('framework adapter options', () => {
  test('equal corner tuples and unchanged scene options do not reset the renderer', () => {
    expect(sameSurfaceOptions({ radius: [3, 6, 9, 12] }, { radius: [3, 6, 9, 12] })).toBe(true);
    expect(sameSurfaceOptions({ radius: [3, 6, 9, 12] }, { radius: [3, 6, 9, 13] })).toBe(false);
    expect(sameSurfaceOptions({ radius: 22 }, { radius: 22, floating: true })).toBe(false);
    expect(sameSceneOptions({ tintAmount: 'default' }, { tintAmount: 'default' })).toBe(true);
    expect(sameSceneOptions({ appearance: 'dark' }, { appearance: 'light' })).toBe(false);
  });
});
