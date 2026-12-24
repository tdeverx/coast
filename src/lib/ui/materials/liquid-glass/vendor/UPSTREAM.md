# Liquid Glass upstream

Source: https://github.com/unzoid/liquid-glass/tree/45812e579ebe84c152bc7b1c9d90aaf96fe2ab02/packages/liquid-glass

Pinned commit: `45812e579ebe84c152bc7b1c9d90aaf96fe2ab02`. This local fork includes the framework-neutral public API, capture, optics, motion, renderer, workers, and shaders only. The React bindings and demo site are not runtime dependencies. The accompanying MIT license preserves upstream and third-party notices.

The Coast Svelte integration is one directory above. Its bounded drag and recenter are adapted from the upstream `SurfaceDemo` in `apps/site/src/demos/catalog.tsx`.

Coast adjustments: removed an unused scene import and scoped the worker's type declaration to avoid changing Coast's global DOM types. The isolated material lab can opt into local optical overrides; absent those overrides, upstream presets and frame scheduling are unchanged.
