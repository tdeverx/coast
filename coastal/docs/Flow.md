# Flow

<!-- options: written by `bun run docs`, from the piece itself -->

Steps under each other with a line from each to the next, on a sheet that goes on sideways. Where a step has several ways on, they stand side by side and each goes its own way. The steps find their own places, so nobody has to tidy up and every distance stays the same.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | For a screen reader. |
| `steps` | `T[]` | required | From the top down. After one with `ways` nothing follows, what comes next stands in those. |
| `lit` | `ReadonlySet<string>` |  | What something passed on its way, by the ids of steps and by `step/way`. Those lines are bright. See `passed`. |
| `add` | `Snippet<[place: FlowPlace]>` |  | `Cell`s for what can come in at a place. Every line then gets a plus that opens them. |
| `children` | `Snippet<[step: T]>` | required | Draws a step, one panel wide. |

<!-- /options -->



## Use

For something that happens step by step and may split, like an automation. Hand it the steps, and draw one: mostly `Cells`, with what the step is on the first line and what can be set under it.

```svelte
<Flow label="What happens to a request" {steps} {add}>
  {#snippet children(step)}<Cells><Cell icon={step.icon} label={step.name} /></Cells>{/snippet}
</Flow>
```

A step is an `id`, and `ways` when there is more than one way on. Each way has a name and steps of its own, so nothing follows a step that splits: what comes next stands in its ways.

`add` draws the `Cell`s of a menu for a place on it, and every line gets a plus that opens them. Leave out what does not fit there. A place is `{ after, way }`, the id of the step before it, and of the way when it is the first one there. Without `add` it is only to look at.

`lit` is what something passed, for showing what happened that time. `passed(steps, ['check/yes'])` works it out from the ways it took. `flat(steps)` gives every step in one list.

Nobody drags a step to its place: the steps find it, one panel wide and with one gap between them. When it is wider than the screen it scrolls sideways, and starts with the first step in the middle.
