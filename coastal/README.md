# Coastal

A UI kit for the web, working name. Svelte 5. It knows nothing about Coast or about any app, it only gets used by them.

| Folder | What it holds |
| --- | --- |
| `tokens/` | Every value: `tokens.css` for the sizes, colours, text and motion, `motion.ts` for the springs, `layers.ts` for what sits on what, `materials.ts` for the glass and the blur |
| `materials/` | Liquid glass and progressive blur. Any surface can be made of either |
| `layout/` | The bones. They own every distance |
| `elements/` | What stands in them. They take options, never styling |
| `docs/` | How to use each piece |
| `tools/` | For building only, an app never gets them. `FrameRate` shows the frame rate and the longest recent pause |
| `check/` | The strict check |

## The rules

1. A value comes from `tokens/`. If it is not there, it does not exist.
2. Values can move. A new token needs a good reason and Taylor's yes, then its name goes in `tokens/approved.json`. Until that yes it waits in `tokens/proposed.json`, and every check says so.
3. Only `Frame` stacks things, in the order of `tokens/layers.ts`.
4. Everything is reusable. A page only arranges pieces and has no styling of its own.
5. A piece that changes takes its docs along.

`bun run check` fails when one of these is broken. `bun run docs` rewrites the option tables from the pieces. `bun run test` tests the check itself.

## Motion

`--motion` is for an answer in place, like a tint. Anything that travels uses one of three springs in `tokens/motion.ts`: push, carry or refocus. The side and its blur slide in with `--motion-push`. The other two get their CSS name when a piece first uses them. Which page change uses which is still open.

## Liquid glass

`tokens/materials.ts` is the one place the glass is set, with every setting of the material lab. It holds the two finishes, `glass` (the lab's Regular) and `clear`, and the progressive blur. A change there reaches everything made of them. The check fails when a piece sets the glass itself. Glass that is given another finish eases into it with `--motion`, from the look it has at that moment.

One `curve`, in the same file, decides how anything goes from nothing to full: the blur, the black that comes with it, and the opacity a strip of blur loses where it ends in the middle of the screen (`falloff` on `Edge`).

`Surface` is one piece of glass. `Group` lets neighbours flow together, `Morph` opens one piece into several, `Highlight` is the lit spot that follows the pointer.

Scrolling with a trackpad moves the page and draws the glass in one go (`linked-wheel-scroll.ts`, set up once in `Frame`), so the glass does not trail. It works for the page and for anything that scrolls in it. Touch, the keyboard, zooming and a mouse wheel stay the browser's.

`materials/liquid-glass` is the glass from Coast's UI refactor and its material lab, made faster but looking the same. Left out are the switches, sliders, menus and toolbars built on it, and what joined it to the old UI. The motion those need is here, waiting and not offered yet: `vendor/motion`, `control-surface.svelte.ts` and `thumb-stage.svelte.ts`. It becomes the second of two physics, touch for things that stay put and jelly for clear glass that travels over something. It is a Svelte port of [unzoid/liquid-glass](https://github.com/unzoid/liquid-glass) (MIT). The licence is in `vendor/LICENSE`, the pinned version and the local changes in `vendor/UPSTREAM.md`.

Two things to know about it. It sees the page by reading it, so it cannot see CSS blurs or filters, and only simple pseudo-elements, which is why the progressive blur is one of its materials. And it needs WebGL 2; without it, surfaces fall back to a plain fill.

Inter is in `fonts/`, under the SIL Open Font License.
