# Overlay references

Native Svelte versions of the menu, context menu, select, dialog, action sheet, popover and callout at the pinned commit in [UPSTREAM](../vendor/UPSTREAM.md). Mount under a `MaterialScene` to activate the shared WebGL renderer. None of these components is connected to the Coast application UI.

- Choose a root and compose its compound parts from the barrel. Use `open`, `defaultOpen`, and `onOpenChange` for visibility. The select similarly accepts `value`, `defaultValue`, and `onValueChange`.
- Use Svelte snippets for children/icons and for custom menu triggers/rows. A custom render snippet gets DOM props and a content snippet; this replaces React element cloning and does not need a React runtime.
- The anchored popup motion, submenu geometry, dialog tracks, face handoffs, touch/context thresholds, scroll cues and press forecasting use the source renderer, spring constants and equations. The button and toolbar share press-geometry/forecast maps with menu motion.
- Svelte uses an explicit portal shell and reactive registrations instead of React layout hooks. The popover follows its anchor and flips to fit; explicit placement changes spring, while resize and scroll follow directly. Nested portal descendants follow measured anchor layout instead of React’s registered child transforms. Native device timing and pixel-identical behavior under every renderer or browser have not been verified.
- `OverlayShowcase.svelte` is the independent interactive reference.
