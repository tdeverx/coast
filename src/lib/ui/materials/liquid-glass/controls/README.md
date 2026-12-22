# Svelte reference controls

These components are the framework-native versions of the upstream Button, Switch, Slider, Segmented, Page Control and Color Picker. Use them inside a `MaterialScene`. Import them from this folder's `index.ts`; Coast's existing controls do not import this library.

The props follow the upstream controls with Svelte snippets, DOM attribute names, and event handlers. Value props are controlled when supplied; otherwise the corresponding default seeds local state. The controls use the upstream motion machines and glass shapes, retain native buttons or keyboard-operable ARIA sliders, and supply hidden fields where the upstream supports form submission.

The iOS bindings use the upstream drag pad, stationary thumb stages, and predictive compositor/glide plans where the scene exposes them. Native keyboard, mouse, and the desktop worker-rendered path can be checked in WebKit; iOS hardware compositor behavior and 120 Hz pacing are not verified by those tests.

A stock React vs. Svelte desktop WebKit comparison checked the documented control sizes, rendered resting and held states and value changes after drag/release. It exercised one representative fixture per control, not all prop permutations. Remaining pixel differences in those settled samples were under one RGB channel level on average (out of 255); they are not a pixel-exact guarantee.
