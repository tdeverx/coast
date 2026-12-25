import { describe, expect, test } from 'bun:test';
import { blendModes, glassPresets } from '../src/lib/ui/materials/presets';
import { materialSurface, materialNames, defaultMaterialDrafts, materialDraftOverrides, readMaterialDrafts, sliderGroups, colorControls } from '../src/lib/ui/materials/tuning';
import { approvalStatus } from '../src/routes/(classic)/ui-preview/reference';

describe('material drafts', () => {
  test('all four materials share their fallback settings except refraction', () => {
    expect(materialNames.map(entry => entry.value)).toEqual(['clear', 'glassLight', 'glassDark', 'glassProminent']);
    expect(Object.keys(glassPresets.materials)).toEqual(Object.keys(glassPresets.fallbacks));
    for (const entry of materialNames) {
      expect(glassPresets.fallbacks[entry.value]).toEqual({ ...glassPresets.materials[entry.value], refraction: 0 });
    }
    expect(approvalStatus('glass')).toBe('approved');
    const { clear, glassLight, glassDark, glassProminent } = glassPresets.materials;
    expect(clear).toMatchObject({ fillOpacity: 20, blur: 4, brightness: 120 });
    expect(glassLight).toEqual({ ...clear, tint: 'var(--white)', fillOpacity: 40, blur: 10, brightness: 120 });
    expect(glassDark).toEqual({ ...clear, tint: 'var(--canvas)', fillOpacity: 40, blur: 10, brightness: 80 });
    expect(glassProminent).toEqual({ ...clear, tint: 'var(--accent)', fillOpacity: 40, blur: 5, brightness: 80 });
  });
  test('prominent glass uses the theme accent and remains independently editable', () => {
    const drafts = defaultMaterialDrafts();
    expect(drafts.glassProminent.tint).toBe('var(--accent)');
    drafts.glassProminent.tint = '#ff0000';
    expect(drafts.glassDark.tint).not.toBe('#ff0000');
  });
  test('every surface field is editable and drafts never mutate presets', () => {
    const keys = ['strokeAlignment', 'strokeBlend', 'shadowPosition', 'noiseBlend', 'noiseTintBlend', 'noiseCoverage', ...colorControls.map(control => control.key), ...sliderGroups.flatMap(group => group.controls.map(control => control.key))];
    expect(keys.sort()).toEqual(Object.keys(glassPresets.materials.clear).sort());
    const draft = defaultMaterialDrafts();
    draft.clear.fillOpacity = 80;
    expect(glassPresets.materials.clear.fillOpacity).toBe(20);
  });
  test('persisted drafts discard unknown fields and bound invalid numeric values', () => {
    const draft = readMaterialDrafts({ materials: { clear: { fillOpacity: 999, blur: NaN, depth: -1, strokeAlignment: 'wrong', shadowBlur: -10, shadowSpread: -999, shadowColor: '#123456', shadowPosition: 'inner', noiseOpacity: -5, noiseScale: Infinity, noiseBlend: 'overlay', noiseTintBlend: 'invalid', noiseCoverage: 'edges', unknown: true } }, fallbacks: { glassDark: { fillOpacity: 45 } } });
    expect(draft.clear.fillOpacity).toBe(100);
    expect(draft.clear.blur).toBe(4);
    expect(draft.clear.depth).toBe(0);
    expect(draft.clear.noiseOpacity).toBe(0);
    expect(draft.clear.noiseScale).toBe(1);
    expect(draft.clear.noiseBlend).toBe('overlay');
    expect(draft.clear.noiseTintBlend).toBe('multiply');
    expect(draft.clear.shadowBlur).toBe(0);
    expect(draft.clear.shadowSpread).toBe(-40);
    expect(draft.clear.shadowColor).toBe('#123456');
    expect(draft.clear.shadowPosition).toBe('inner');
    expect(draft.clear.noiseCoverage).toBe('edges');
    expect(draft.clear.strokeAlignment).toBe('external');
    expect(draft.glassDark.fillOpacity).toBe(45);
    expect('unknown' in draft.clear).toBe(false);
    expect(readMaterialDrafts(null)).toEqual(defaultMaterialDrafts());
  });
  test('old fallback-only edits carry forward and conflicting edits use the main material', () => {
    const restored = readMaterialDrafts({
      materials: { clear: { strokeOpacity: 35 } },
      fallbacks: { clear: { strokeOpacity: 60, shadowBlur: 12, refraction: 0 } },
    });
    expect(restored.clear).toMatchObject({ strokeOpacity: 35, shadowBlur: 12, refraction: 1 });
    expect(materialDraftOverrides(restored)).toEqual({ materials: { clear: { strokeOpacity: 35, shadowBlur: 12 } } });
  });
  test('all offered blend modes survive saved drafts', () => {
    for (const blend of blendModes) {
      const draft = readMaterialDrafts({ materials: { clear: { noiseBlend: blend, noiseTintBlend: blend, strokeBlend: blend } } });
      expect(draft.clear.noiseBlend).toBe(blend);
      expect(draft.clear.noiseTintBlend).toBe(blend);
      expect(draft.clear.strokeBlend).toBe(blend);
    }
  });
  test('stored edits round-trip while unedited properties follow the defaults', () => {
    const drafts = defaultMaterialDrafts();
    expect(materialDraftOverrides(drafts)).toEqual({ materials: {} });
    drafts.clear.strokeOpacity = 31;
    drafts.glassLight.tint = '#eeeeee';
    drafts.glassDark.fillOpacity = 45;
    const saved = materialDraftOverrides(drafts);
    expect(saved).toEqual({ materials: { clear: { strokeOpacity: 31 }, glassLight: { tint: '#eeeeee' }, glassDark: { fillOpacity: 45 } } });
    const restored = readMaterialDrafts(saved);
    for (const { value } of materialNames) {
      const material = materialSurface(restored, value);
      expect(material.strokeOpacity).toBe(31);
      expect(material.tint).toBe(value === 'glassLight' ? '#eeeeee' : glassPresets.materials[value].tint);
      expect(material.fillOpacity).toBe(value === 'glassDark' ? 45 : glassPresets.fallbacks[value].fillOpacity);
    }
  });
  test('legacy untouched surfaces follow new defaults while customized surfaces are kept', () => {
    const legacy = { materials: defaultMaterialDrafts() };
    legacy.materials.glassLight = { ...legacy.materials.glassLight, fillOpacity: 20, blur: 3, brightness: 110,
      strokeOpacity: 15, topInnerWidth: 8, topInnerOpacity: 15, topInnerSoftness: 3, topInnerSpread: -6,
      bottomInnerWidth: 8, bottomInnerOpacity: 15, bottomInnerSoftness: 3, bottomInnerSpread: -6 };
    legacy.materials.glassDark = { ...legacy.materials.glassDark, fillOpacity: 40, blur: 5, strokeOpacity: 31 };
    // Stored full surfaces from before side shadows existed.
    const stored = JSON.parse(JSON.stringify(legacy, (key, value) =>
      key.startsWith('leftInner') || key.startsWith('rightInner') ? undefined : value));
    const drafts = readMaterialDrafts(stored, { legacy: true });
    expect(drafts.glassLight).toEqual(glassPresets.materials.glassLight);
    expect(drafts.glassDark).toEqual(legacy.materials.glassDark);
  });
});
