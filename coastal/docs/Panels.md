# Panels

<!-- options: written by `bun run docs`, from the piece itself -->

A comic one panel at a time. The whole of it lies on one long table, page beside page, and what someone sees goes over it from panel to panel. What is round the panel is dark. `whole` steps back to the page. A press on the right half goes on, on the left half back.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required |  |
| `pages` | `ComicPage[]` | required | Each with its picture, how large that is, and where its panels are on it in the order they are read, in the px of that picture. A page without panels is one itself. |
| `at` | `number` | `$bindable(0)` | Which step it is at, counted from 0 over all the pages. See `stepsOf`. |
| `whole` | `boolean` | `false` | The page instead of one panel. |

<!-- /options -->

## Use

A concept, not approved. A comic on the whole screen, in a [Stage](Stage.md). It goes from panel to panel, and the rest of the page stays dark around it. The right half goes on, the left half goes back. `whole` shows the page, for who wants to see how it was drawn. `stepsOf` gives every step, to count them. Where the panels are has to come from somewhere: Coast does not find them yet.

```svelte
<Stage label="The Last Lighthouse" {onclose}>
  <Panels label="The Last Lighthouse" pages={[{ art, wide: 1200, high: 1800, panels: [[40, 40, 1120, 840], [40, 920, 540, 840]] }]} bind:at {whole} />
</Stage>
```
