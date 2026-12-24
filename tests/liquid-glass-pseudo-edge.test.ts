import { describe, expect, test } from "bun:test";
import { readPseudoEdge, readPseudoFill } from "../src/lib/ui/materials/liquid-glass/vendor/capture/pseudo-edge";

import { paintSequence } from "../src/lib/ui/materials/liquid-glass/vendor/capture/order";
import type { BoxDraft, ElementRecord } from "../src/lib/ui/materials/liquid-glass/vendor/capture/types";

const fixture = (overrides: Partial<CSSStyleDeclaration> = {}) => ({
  content: '""',
  display: "block",
  visibility: "visible",
  position: "absolute",
  top: "0px",
  right: "0px",
  bottom: "0px",
  left: "0px",
  transform: "none",
  opacity: "0.5",
  zIndex: "2",
  borderTopWidth: "0px",
  borderRightWidth: "0px",
  borderBottomWidth: "0px",
  borderLeftWidth: "0px",
  boxShadow: "rgb(255, 255, 255) 0px 0px 0px 1.5px inset",
  ...overrides,
}) as CSSStyleDeclaration;

describe("captured generated edge", () => {
  test("reads the computed Coast inset as a scaled rounded-box border", () => {
    expect(readPseudoEdge(fixture(), 2)).toEqual({
      widths: [3, 3, 3, 3],
      color: [1, 1, 1, 1],
      opacity: 0.5,
      z: 2,
    });
  });

  test("also accepts a plain solid edge without an inset shadow", () => {
    expect(readPseudoEdge(fixture({
      boxShadow: "none",
      borderTopWidth: "2px",
      borderBottomWidth: "1px",
      borderTopStyle: "solid",
      borderBottomStyle: "solid",
      borderTopColor: "rgba(64, 128, 255, 0.75)",
      borderBottomColor: "rgba(64, 128, 255, 0.75)",
    }), 1)).toEqual({
      widths: [2, 0, 1, 0],
      color: [64 / 255, 128 / 255, 1, 0.75],
      opacity: 0.5,
      z: 2,
    });
  });

  test("skips invisible, offset, textual, blurred, or overlapping pseudo effects", () => {
    for (const variant of [
      { opacity: "0" },
      { content: '"text"' },
      { left: "1px" },
      { boxShadow: "inset 0px 0px 2px 1.5px rgb(255, 255, 255)" },
      { boxShadow: "inset 0 0 0 1.5px white, 0 1px 2px black" },
    ]) expect(readPseudoEdge(fixture(variant), 1)).toBeNull();
  });
});

test("a generated edge paints over card art but under a higher stacking layer", () => {
  const box = (key: number) => ({key, order: NaN}) as BoxDraft;
  const rootBox = box(1);
  const art = box(2);
  const edge = box(3);
  const badge = box(4);
  const layers = {
    kind: "element",
    state: "drawn",
    drafts: [rootBox, edge],
    afterEdge: {draft: edge, z: 2},
    children: [
      {kind: "element", state: "drawn", layered: true, context: true, z: 3, drafts: [badge], children: []},
      {kind: "element", state: "drawn", drafts: [art], children: []},
    ],
  } as unknown as ElementRecord;
  expect(paintSequence(layers).map((draft) => draft.key)).toEqual([1, 2, 3, 4]);
});

test("reads a simple generated shade, with the card's computed opacity", () => {
  const plain = { backgroundColor: "rgb(0, 0, 0)", backgroundImage: "none", maskImage: "none",
    mixBlendMode: "normal", opacity: "0.38", zIndex: "1" };
  expect(readPseudoFill(fixture(plain))).toEqual({ color: [0, 0, 0, 1], opacity: 0.38, z: 1 });
  expect(readPseudoFill(fixture({ ...plain, opacity: "0" }))).toBeNull();
  expect(readPseudoFill(fixture({ ...plain, maskImage: "radial-gradient(black, transparent)" }))).toBeNull();
});
