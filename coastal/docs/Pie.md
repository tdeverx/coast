# Pie

<!-- options: written by `bun run docs`, from the piece itself -->

How far along something is, as an icon that fills like a pie. It stands where an icon would and is as heavy as one.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `done` | `number` | required | From 0 to 1. At 1 it is whole. |
| `size` | `'small' \| 'normal' \| 'large'` | `'normal'` |  |
| `by` | `'slice' \| 'disc' \| 'ring'` | `'slice'` | A slice in an outline, a slice on a lighter disc, or only the outline that fills. |

<!-- /options -->

## Use

A concept, not approved. An icon for how far along something is, in a badge or at the end of a line. Say how much is left in words next to it, or in the label of what it stands in. What is finished gets a tick instead.

```svelte
<Pie done={0.62} size="small" />
```
