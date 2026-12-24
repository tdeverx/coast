# Coastal

A UI kit for the web, working name. Svelte 5. It knows nothing about Coast or about any app, it only gets used by them.

| Folder | What it holds |
| --- | --- |
| `tokens/` | Every value: `tokens.css` for the sizes, colours, text and motion, `motion.ts` for the springs, `layers.ts` for what sits on what, `materials.ts` for the glass and the blur |
| `materials/` | Liquid glass and progressive blur. Any surface can be made of either |
| `layout/` | The bones. They own every distance |
| `elements/` | What stands in them. They take options, never styling |
| `docs/` | How to use each piece |
| `check/` | The strict check |

## The rules

1. A value comes from `tokens/`. If it is not there, it does not exist.
2. Values can move. A new token needs a good reason and Taylor's yes, then its name goes in `tokens/approved.json`. Until that yes it waits in `tokens/proposed.json`, and every check says so.
3. Only `Frame` stacks things, in the order of `tokens/layers.ts`.
4. Everything is reusable. A page only arranges pieces and has no styling of its own.
5. A piece that changes takes its docs along.

`bun run check` fails when one of these is broken. `bun run docs` rewrites the option tables from the pieces. `bun run test` tests the check itself.

## Motion

`--motion` is for an answer in place, like a tint. Anything that travels uses one of three springs: `--motion-push`, `--motion-carry` or `--motion-refocus`. The side and its blur slide in with push. Which page change uses which is still open.

## Liquid glass

`materials/liquid-glass` is the glass from Coast's UI refactor, made faster but looking the same, with only the parts the kit uses. It is a Svelte port of [unzoid/liquid-glass](https://github.com/unzoid/liquid-glass) (MIT). The licence is in `vendor/LICENSE`, the pinned version and the local changes in `vendor/UPSTREAM.md`.

Two things to know about it. It sees the page by reading it, so it cannot see CSS blurs, filters or pseudo-elements, which is why the progressive blur is one of its materials. And it needs WebGL 2; without it, surfaces fall back to a plain fill.

Inter is in `fonts/`, under the SIL Open Font License.
