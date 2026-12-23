import { expect, test } from "bun:test";
import { resolveLinearMask } from "../src/lib/ui/materials/liquid-glass/vendor/capture/linear-mask";

const rect = { x: 17, y: 23, width: 100, height: 80 };
const style = (maskImage: string, overrides: Record<string, string> = {}) => ({
  maskImage, maskPosition: "0% 0%", maskMode: "match-source", maskOrigin: "border-box",
  maskClip: "border-box", maskComposite: "add", maskRepeat: "repeat", maskSize: "auto",
  ...overrides,
}) as unknown as CSSStyleDeclaration;

test("positions a sized shelf fade against the bottom edge at CSS zoom", () => {
  const result = resolveLinearMask(style("linear-gradient(to bottom, transparent, rgb(0 0 0 / 50%))", {
    maskPosition: "50% 100%", maskSize: "100% 12px", maskRepeat: "no-repeat",
  }), rect, 2);
  expect(result).toEqual({
    rect: { ...rect, y: 79, height: 24 },
    mask: { axis: [0, 1 / 24, 0], stops: [0, 0, 1, 0.5] },
  });
});

test("resolves missing stops, double positions, and decreasing positions", () => {
  const mask = resolveLinearMask(style(
    "linear-gradient(transparent -10%, #0008, #000 30% 40%, transparent 20%, #000)",
  ), rect, 1)?.mask;
  expect(mask?.stops).toEqual([-0.1, 0, 0.1, 136 / 255, 0.3, 1, 0.4, 1, 0.4, 0, 1, 1]);
});

test("uses the original image projection when the mask is clipped by the box", () => {
  const result = resolveLinearMask(style("linear-gradient(to right, transparent, #000)", {
    maskPosition: "-20px 0px", maskSize: "100% 100%", maskRepeat: "no-repeat",
  }), rect, 1);
  expect(result?.rect).toEqual({ ...rect, width: 80 });
  expect(Math.round((result?.mask.axis[2] ?? -1) * 100)).toBe(20);
});

test("leaves unsupported mask types and CSS operations uncaptured", () => {
  const linear = "linear-gradient(transparent, #000)";
  for (const declaration of [
    style("radial-gradient(#000, transparent)"), style("url(mask.svg)"),
    style(linear + ", " + linear), style(linear, { maskMode: "luminance" }),
    style(linear, { maskSize: "12px 12px" }), style(linear, { maskOrigin: "padding-box" }),
    style("linear-gradient(#000, 20%, transparent)"),
  ]) expect(resolveLinearMask(declaration, rect, 1)).toBeNull();
});
