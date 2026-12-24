# Reference bars and fields

These standalone Svelte 5 components are adapted from the pinned upstream React sources named below. They are not imports of the production Coast components. See `../vendor/UPSTREAM.md` and `../vendor/LICENSE`.

| Svelte exports | Upstream | Interaction carried over |
| --- | --- | --- |
| `GlassToolbar`, `GlassToolbarButton`, `GlassToolbarSeparator`, `GlassToolbarSpacer` | `react/toolbar.tsx` | Visible worker-rendered pieces between spacers, horizontal or vertical layout, RTL and keyboard focus navigation, hover/focus pill, glass press spring following the pointer, worker and compositor forecasting, and transferring the applicable piece to a menu. |
| `GlassTabBar`, `GlassTab` | `react/tabbar.tsx`, `react/segmented.tsx` | Worker-rendered floating tab body, captured label refraction by default, upstream lens drag and selection physics, compact/expanded worker-rendered fold, presented-frame label handoff, device-pixel alignment, keyboard and scroll controls, controlled/uncontrolled selection, and iOS drag pad and compositor playback when supported. |
| `GlassSearchField`, `GlassComposer`, `GlassNotice` | `react/fields.tsx`, `react/search-ring.ts` | Search spring/capsule and outline, labels and keyboard dismissal, trimmed message submission and focus reset, notice actions, and pointer squeeze on the individual buttons. |

Desktop WebKit comparison against the pinned original showed matching 274 px expanded / 62 px compact tab hosts and the same retained 624 px drawing canvas during the fold. The sample icons and page artwork are different. The split toolbar menu case absorbed and restored only the correct cluster, leaving the other cluster visible. Physical iOS touch/compositor latency was not hardware-tested. Use `Showcase.svelte` within the reference `MaterialScene` to compare before manually taking individual pieces into Coast.
