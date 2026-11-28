import { expect, test } from 'bun:test';
import { exportMaterialPreset } from '../src/lib/ui/materials/export';
import { defaultMaterialDrafts, colorControls } from '../src/lib/ui/materials/tuning';

test('export captures the complete selected treatment and resolves every layer color', () => {
  const drafts = defaultMaterialDrafts();
  const surface = drafts.glassDark;
  surface.shadowSpread = 12;
  surface.noiseBlend = 'screen';
  const exported = exportMaterialPreset('glassDark', surface, () => 'rgb(18, 52, 86)');
  expect(exported.format).toBe('coast-material-preset');
  expect(exported.version).toBe(1);
  expect(exported.materials.shadowSpread).toBe(12);
  expect(exported.fallbacks.noiseBlend).toBe('screen');
  expect(Object.keys(exported.materials).sort()).toEqual(Object.keys(surface).sort());
  for (const { key } of colorControls) {
    expect(exported.materials[key]).toBe('rgb(18, 52, 86)');
  }
  expect(exported.fallbacks).toEqual({ ...exported.materials, refraction: 0 });
  expect(surface.tint).toContain('var(');
  expect(exported.variant).toBe('glassDark');
});
