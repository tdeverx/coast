import { describe, expect, test } from 'bun:test';
import { labTint, mixLabOptics, tintCSS, type LabOpticalFrame } from '../docs/audits/2026-12-14-ui/material-lab/material/optics-motion';
import { AnimationTracks } from '../src/lib/ui/materials/liquid-glass/vendor/capture/animation-tracks';
import { resolveClipPolygon } from '../src/lib/ui/materials/liquid-glass/vendor/capture/polygon';
import { limitTranslation, translationBounds } from '../src/lib/ui/materials/liquid-glass/drag';
import { reflectionFrostOf, resolveMaterial, tuneMaterial } from '../src/lib/ui/materials/liquid-glass/vendor/core/material';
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

  test('reflection filtering and per-edge controls do not frost clear glass', () => {
    const base = resolveMaterial({ kind: 'clear', appearance: 'dark', width: 200, height: 120, tint: null });
    const tuned = tuneMaterial(base, {
      reflectionFrost: 3,
      reflectionEdges: { top: [1.5, 0.25, 2, 3], left: [0, 0, 1, 1] },
    });
    expect(tuned.frost).toBe(0);
    expect(tuned.dispersion).toBe(base.dispersion);
    expect(tuned.shine).toBe(base.shine);
    expect(tuned.reflectionFrost).toBe(3);
    expect(tuned.reflectionEdges).toEqual({ top: [1.5, 0.25, 2, 3], left: [0, 0, 1, 1] });
  });


  test('reflection-only backing is required on return until all edges are disabled', () => {
    const base = resolveMaterial({ kind: 'clear', appearance: 'dark', width: 200, height: 120, tint: null });
    const off = [0, 0, 1, 1] as const;
    const enabled = tuneMaterial(base, { reflectionFrost: 3, reflectionEdges: { left: off, right: off } });
    expect(enabled.frost).toBe(0);
    expect(reflectionFrostOf(enabled)).toBe(3);
    expect(reflectionFrostOf(tuneMaterial(base, {
      reflectionFrost: 3, reflectionEdges: { top: off, bottom: off, left: off, right: off },
    }))).toBe(0);
  });
  test('tone, blur blend and outline are independent of the material preset', () => {
    const base = resolveMaterial({ kind: 'clear', appearance: 'dark', width: 200, height: 120, tint: null });
    const tuned = tuneMaterial(base, {
      blackLift: 0.25, contrast: 0.7, highlightRolloff: 0.2, saturation: 1.35,
      blurBlend: 0.4, outline: 0.5, outlineCaps: 0.3,
    });
    expect(tuned).toEqual({
      ...base, lift: 0.25, gain: 0.7, curve: 0.2, saturation: 1.35,
      blurGamma: 1.4, hairline: 0.5, hairlineCap: 0.3,
    });
    expect(tuneMaterial(base, { blurBlend: -0.2 }).blurGamma).toBe(0.8);
  });

  test('clear dimming uses the adaptive layer without changing the optics', () => {
    const base = resolveMaterial({ kind: 'clear', appearance: 'dark', width: 200, height: 120, tint: null });
    expect(tuneMaterial(base, { dimming: 0.35 })).toEqual({ ...base, dim: 0.35 });
    expect(tuneMaterial({ ...base, dim: 0.5 }, { dimming: 0.35 }).dim).toBe(0.5);
  });

  test('custom shadow geometry leaves the material optics untouched and can be disabled', () => {
    const base = resolveMaterial({ kind: 'clear', appearance: 'dark', width: 200, height: 120, tint: null });
    const overrides = { shadowBlur: 64, shadowSpread: 14, shadowX: -18, shadowY: 24 };
    const tuned = tuneMaterial(base, overrides);
    expect(tuned).toEqual({ ...base, shadow: { ...base.shadow!, x: -18, y: 24, blur: 64, spread: 14 } });
    expect(tuneMaterial(base, { ...overrides, shadow: 0 }).shadow).toBeNull();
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


describe('lab optics motion', () => {
  test('interpolates blur, tint and outline without changing the requested endpoints', () => {
    const clear: LabOpticalFrame = {
      optics: { minimumFrost: 0, outline: 0.34, lightAngle: 350 },
      tint: labTint('#000000', 0), radius: 12, smoothing: 0, specular: false,
    };
    const regular: LabOpticalFrame = {
      optics: { minimumFrost: 10, outline: 0.46, lightAngle: 10 },
      tint: labTint('#ff0000', 1), radius: 28, smoothing: 1, specular: false,
    };
    expect(mixLabOptics(clear, regular, 0)).toBe(clear);
    expect(mixLabOptics(clear, regular, 1)).toBe(regular);
    const middle = mixLabOptics(clear, regular, 0.5);
    expect(middle.optics.minimumFrost).toBe(5);
    expect(middle.optics.lightAngle).toBe(0);
    expect(middle.radius).toBe(20);
    expect(middle.smoothing).toBe(0.5);
    expect(tintCSS(middle.tint)).toBe('#ff000080');
  });

  test('changes the texture only at its invisible midpoint', () => {
    const base: LabOpticalFrame = {
      optics: { textureStyle: 1, frostTexture: 1, textureFollowsFrost: true },
      tint: labTint('#ffffff', 0), radius: 28, smoothing: 1, specular: false,
    };
    const next: LabOpticalFrame = { ...base, optics: { ...base.optics, textureStyle: 3 } };
    expect(mixLabOptics(base, next, 0.25).optics.textureStyle).toBe(1);
    expect(mixLabOptics(base, next, 0.5).optics.frostTexture).toBe(0);
    expect(mixLabOptics(base, next, 0.75).optics.textureStyle).toBe(3);
    expect(mixLabOptics(base, next, 0.75).optics.frostTexture).toBe(0.5);
  });
});

describe('capture clip paths', () => {
  test('resolves a percentage pennant against its border box', () => {
    expect(resolveClipPolygon('polygon(0 0, 68% 0, 100% 50%, 68% 100%, 0 100%)',
      { x: 6, y: 7, width: 400, height: 48 }, 1)).toEqual({
      rect: { x: 6, y: 7, width: 400, height: 48 },
      polygon: { evenOdd: false, points: [0, 0, 272, 0, 400, 24, 272, 48, 0, 48] },
    });
  });

  test('keeps negative offsets, zoomed pixel lengths and the even-odd fill rule', () => {
    expect(resolveClipPolygon('polygon(evenodd, -10px 0, 50% 0, 0 50%) border-box',
      { x: 20, y: 10, width: 100, height: 80 }, 2)).toEqual({
      rect: { x: 0, y: 10, width: 70, height: 40 },
      polygon: { evenOdd: true, points: [0, 0, 70, 0, 20, 40] },
    });
  });

  test('leaves unsupported shapes to the fallback instead of approximating a wrong shape', () => {
    const box = { x: 0, y: 0, width: 40, height: 50 };
    expect(resolveClipPolygon('circle(50%)', box, 1)).toBeNull();
    expect(resolveClipPolygon('polygon(0 0, calc(100% - 5px) 0, 0 100%)', box, 1)).toBeNull();
    expect(resolveClipPolygon('polygon(0 0, 100% 0)', box, 1)).toBeNull();
  });
});

describe('capture animation tracks', () => {
  test('a pseudo-element settling does not end the host transform', () => {
    const tracks = new AnimationTracks<string>();
    tracks.begin('card', 'transition:::transform');
    tracks.begin('card', 'transition:::after:opacity');
    expect(tracks.end('card', 'transition:::after:opacity')).toBe(true);
    expect([...tracks.keys()]).toEqual(['card']);
    expect(tracks.end('card', 'transition:::transform')).toBe(true);
    expect([...tracks.keys()]).toEqual([]);
  });

  test('a cancelled hover does not drop a replacement with the same property key', () => {
    const tracks = new AnimationTracks<string>();
    tracks.begin('card', 'transform');
    tracks.begin('card', 'transform');
    expect(tracks.end('card', 'transform')).toBe(true);
    expect([...tracks.keys()]).toEqual(['card']);
    expect(tracks.end('card', 'transform')).toBe(true);
    expect(tracks.end('card', 'transform')).toBe(false);
    expect([...tracks.keys()]).toEqual([]);
  });
});
