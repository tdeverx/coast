# Source organisation

Keep code beside the feature that owns it. Share a helper when it has a concrete shared purpose; avoid a general `helpers` folder or a service that owns every domain.

## Finding your way around

| Location | Responsibility |
| --- | --- |
| `src/routes` | Pages, loaders and HTTP entry points. Route-specific UI and fixtures can stay beside their route. |
| `src/lib/application` | Focused workflows spanning domains, such as disconnecting a source with Collection cleanup. |
| `src/lib/core` | Canonical transactional tracking, ratings, lists, profile and title writes. |
| `src/lib/catalogue` | Canonical metadata ingestion, resolution, overrides and provider-backed details/credits. |
| `src/lib/collection` | Personal membership, access, missing demand and managed Collection projection. |
| `src/lib/providers` | Adapter contracts, service instances, linked accounts, provider-specific storage and queue handlers. |
| `src/lib/sync` | Import/export reconciliation, conflicts, removal evidence and transactional outbound intent. |
| `src/lib/playback` | Playback planning, browser controller, authorised server sessions and party synchronisation. |
| `src/lib/media`, `games`, `music`, `reading`, `profile`, `social` | The named feature's contracts, rules, presentation and services. Shared media artwork selection lives in `media/artwork.ts`. |
| `src/lib/recommendations` | Interest evidence, provider suggestion caches, candidate queries and dynamic feed composition. |
| `src/lib/clubs` | Clubs: who is in one, what it is on, its comments by place, its group chat, votes and what it finished. Evenings of a club are parties in `planning`. |
| `src/lib/mix` | Someone's own mix: what is in it, the shuffle, what is on and what comes next. How it plays belongs to `playback`, and a watch in it is told apart in `core/tracking/apart.ts`. |
| `src/lib/planning` | Plans, release eligibility, reminders and the shared Plan dialog. Feature access lives in the central feature policy. |
| `src/lib/settings` | Settings section contracts, the classic UI and the separately gated redesign. |
| `src/lib/ui/cards` | Media card layout presets and slots, with the account editor under `editor/`. |
| `src/lib/server` | Database, authentication, security, diagnostics, storage and queue infrastructure; API dispatch and read models have dedicated subfolders. |
| `src/lib/ui/components` | Shared rendered components. Keep this flat for the component viewer and its generated inventory. |
| `src/lib/ui/shelves` | Cancellable client data sources for the shared Shelf renderer. |
| `src/lib/ui/work-menu` | Medium-specific action composition and stable game, reading and music command dialogs, behind the shared `WorkMenu` component. |
| `src/lib/ui/panels` | Browser navigation and URL state for Friends, Notifications and Streams. |
| `src/routes/(classic)/ui-preview`, `src/lib/ui/charts` | Preview recipes, fictional chart data and experimental chart examples. |
| `coastal` | The Coastal UI kit, a workspace package that imports nothing from Coast. Its README, `docs/` and strict check own its rules; `bun run kit:check` runs them. |
| `coast-next` | The locked v0.1 design built on the kit, with fictional data. A drawing to compare with, outside the application build, and deleted before the new interface merges. |
| `src/next`, `src/routes/(next)` | The new interface, built on Coastal. It answers the same addresses as the classic pages in `src/routes/(classic)` for every account. `src/hooks.ts` picks the files, `src/hooks.server.ts` decides from the account on every request, and `/classic` shows the classic interface without loading any of the new one, until the page is loaded again. Visitors who aren't signed in, and accounts held to their libraries outside a home, still get the classic pages. An address it has no page for yet says so. |
| `tests`, `scripts`, `drizzle`, `docs` | Verification, operational tooling, immutable schema history and source-of-truth guidance. |

The physical reader lives under `src/lib/reading/reader/physical/`: `book-model` and `page-geometry` own the binding and leaf shapes, `turn-gesture`/`turn-cascade` own interactive timelines, and `view` owns pure framing math. `physical-reader.ts` adapts Coast locations, `physical-pages.ts` uses the existing archive owner, `physical-pdf.ts` rasterizes PDF.js pages, and `physical-epub.ts` prints the pages that `src/lib/reading/pages/` sets from an EPUB, which needs no browser up to the drawing. `hold.svelte.ts` holds the open book, its place and its party for both interfaces. The local-only isolated lab imports this core while retaining its own host and server; the lab and its checkpoints are excluded from Git and container build context.

Small root modules such as `artwork.ts`, `library.ts` and `progress.ts` are shared pure contracts or mappings. A single-file helper does not need its own directory. Give a feature a folder when it has several related responsibilities.

## Naming and boundaries

- Use kebab-case for modules and folders, PascalCase for rendered `.svelte` components, `.svelte.ts` for reactive modules and `.server.ts` for server-only modules outside `src/lib/server`. SvelteKit protects the entire `server` directory.
- Put pure shared contracts in `model.ts` or a specifically named `.ts` module. Browser code must not import server services at runtime. Use `import type` for genuinely type-only dependencies.
- Provider adapters translate remote data and make requests. They do not own canonical writes or cross-domain cleanup. Synchronisation owns reconciliation; `application` owns multi-domain workflows.
- Routes handle routing and compose existing services. Keep provider requests, database writes and reconciliation out of components. UI data sources own cancellation, pagination and content revisions; renderers own presentation.
- Keep preview fixtures separate from production data. Use the injected API/playback contexts rather than replacing global fetch or the real controller.
- Reuse the established UUIDs, account generations, API paths, queue keys and database names. Name TypeScript types for the data a consumer actually reads. Folder cleanup must not silently change a stored or external contract.

Keep gated features in their owning domain and point their central permission at that domain. The recommendation endpoints retain their existing `/api/v1/experiments/*` paths. Their implementation is now in `recommendations`; an organisational pass does not rename HTTP contracts.

## Authoring convention

Use two-space indentation, semicolons and the surrounding module's quote style. Put separate statements on separate lines. Expand branches, loops and asynchronous sequences when they contain multiple operations, so the lock owner, cancellation path and failure handling are visible. Wrap long conditions and object arguments at their logical boundaries; keep SQL templates readable as SQL rather than splitting them to satisfy a column limit. Short single-expression callbacks may remain inline. Extract a named decision only when it owns a concrete responsibility.

`bun run code:style` uses the installed TypeScript parser to reject adjacent statements collapsed onto one line in the explicitly adopted modules listed in `scripts/source-style.ts`. CI runs this check. It ignores semicolons inside SQL/string literals and `for` headers. This is a focused control-flow guard, not a general formatter or a claim that all legacy source follows the convention. Add actively edited modules to that list after expanding their compound lines; keep formatting changes local and avoid unrelated repository-wide churn. The command also accepts explicit TypeScript paths for a local review.

Inside a transaction, pass its database handle to helpers that read or write data. A global pool read while holding an account lock can wait for another connection behind transactions already waiting for that same lock; it also cannot see the transaction's uncommitted changes.

## Checks when moving code

Update imports, including dynamic imports and tooling/test consumers. Regenerate the UI inventory with `bun run ui:inventory` when component consumers move, then run `bun run ui:inventory:check` and `bun run code:inventory`. Run `bun run check`, relevant existing tests and `bun run build` to catch server/client boundary mistakes. Database tests use disposable databases through `bun run test:db`.

Run SvelteKit type checking and production builds sequentially in the same checkout: both regenerate `.svelte-kit` files, so running them together can corrupt a generated module mid-read. Pure unit tests and isolated database suites can run independently.

Current guides should name the current tree. Dated audits retain their original paths and evidence. Follow the [performance guide](performance.md) when a reorganisation also changes data loading, caching or rendering.

## Boundaries to handle in separate passes

The Settings sidebar editor, `ui/work-menu/ScreenActions`, persistent player, Jellyfin synchronisation and database schema remain large. Split them around a concrete responsibility when working on that feature, preserving the approved UI and transactional boundaries; line count alone is not a reason to extract code.

Catalogue cards, heroes and embedded items enter through `ui/components/WorkMenu`; do not add another medium switch at each consumer. Its explicit kind/work/source/occurrence identity selects screen or catalogue composition. `controls/work.svelte.ts` owns local personal action state; `controls/menu-resource.svelte.ts` owns optional menu-read lifetimes. Game, reading and music command components reuse domain endpoints and retain their dialogs outside submenu children. Source/admin metadata fields remain in their domains; shared private title/artwork reads live in `catalogue/overrides/presentation.server.ts` and reference canonical works.

Two runtime dependency loops use deferred imports: sync changes reads the current sync value while reconciliation enqueues changes; the playback controller loads party commands while party playback calls the controller. They are not eager initialisation loops. Breaking them would require changing those coordination boundaries, so this organisational pass leaves their behaviour intact.
