# The new UI, on its own

Nothing here is used by the live app. Two layers, one rule between them:

| Layer | Folders | May import |
| --- | --- | --- |
| **General**: works in any web project | `components/` (the approved set), `styles/`, `system/` (glass plate, faces, bars, one-spring motion, type and gap names) | Only each other. Never Coast, never anything about media. |
| **Coast**: built from it | `explorations/shared/` (made-up titles, people and artwork, and a plate that finds a title's art), `explorations/<name>/` | Both layers |

If a piece needs to know what a film is, it is Coast. If it only needs a picture and two lines, it is general.

Not clean yet: a few approved components still import helpers from `src/lib` (menu preview, client context, glass presets, ProgressiveBlur). They need bringing across before this can be packaged.

    bun run --bun vite --config ui-next/explorations/vite.config.mjs                        # sidebar, port 4360
    EXPLORATION=hero bun run --bun vite --config ui-next/explorations/vite.config.mjs       # another exploration
    bun run --bun vite build --config ui-next/explorations/vite.config.mjs                  # static copy in ui-next/.preview

In the sidebar page, `[` and `]` step through the ideas.
