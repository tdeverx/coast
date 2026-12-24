# Liquid Glass upstream

Source: https://github.com/unzoid/liquid-glass/tree/45812e579ebe84c152bc7b1c9d90aaf96fe2ab02/packages/liquid-glass

Pinned commit: `45812e579ebe84c152bc7b1c9d90aaf96fe2ab02`. This local fork includes the framework-neutral public API, capture, optics, motion, renderer, workers, and shaders only. The React bindings and demo site are not runtime dependencies. The accompanying MIT license preserves upstream and third-party notices.

The Coast Svelte integration is one directory above. Its bounded drag and recenter are adapted from the upstream `SurfaceDemo` in `apps/site/src/demos/catalog.tsx`.

Coast adjustments: removed an unused scene import and scoped the worker's type declaration to avoid changing Coast's global DOM types. The isolated material lab can opt into local optical overrides; absent those overrides, upstream presets and frame scheduling are unchanged.

Changes made for the kit, each marked `Coast:` in the code. None of them changes a pixel:

- A surface without a body (a `Plane`) no longer links a shader or takes a canvas the size of the screen. The first one used to hold the page for as long as the shader took to link.
- The page and its blurs are kept while something inside a surface scrolls (`DisplayList.pageScroll`). Before, any scrolling anywhere made all of them again.
- A progressive blur is mixed from several blurs. Each is now made only for the band that shows it (`render/progressive.ts`), not for the whole panel.
