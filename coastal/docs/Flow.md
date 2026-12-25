# Flow

<!-- options: written by `bun run docs`, from the piece itself -->

Steps under each other with a line from each to the next, on a sheet that goes on sideways. Where a step has several ways on, they stand side by side and each goes its own way. The sheet has dots on it, as far apart as makes every line run along a row of them. The steps find their own places, so nobody has to tidy up and every distance stays the same.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | For a screen reader. |
| `steps` | `T[]` | required | From the top down. After one with `ways` nothing follows, what comes next stands in those. |
| `lit` | `ReadonlySet<string>` |  | What something passed on its way, by the ids of steps and by `step/way`. Those lines are bright. See `passed`. |
| `at` | `string \| FlowPlace` |  | What is being looked at or set up: the `id` of a step, or the place where one is to come in. It comes to the middle of the sheet. |
| `within` | `boolean` | `false` | It is as high as what it stands in, and scrolls up and down too. For above the options in a side. |
| `full` | `boolean` | `false` | It is all there is to the page: the sheet goes on under what stands above it, and down to the foot of the screen. |
| `aside` | `boolean` | `false` | A side stands over the end of it, like in a `Studio` with `fill`. It goes on under that, and what is looked at stands clear of it. Not on a screen too small for both. |
| `onadd` | `(place: FlowPlace) => void` |  | Something is to come in at a place. Every line then gets a plus for it. |
| `start` | `Snippet` |  | Stands in the middle of the sheet while there are no steps. |
| `children` | `Snippet<[step: T]>` | required | Draws a step, one panel wide. |

<!-- /options -->



## Use

For something that happens step by step and may split, like an automation. Hand it the steps, and draw one: mostly `Cells`, with what the step is on the first line and what can be set under it.

```svelte
<Flow label="What happens to a request" {steps} at={chosen} onadd={(place) => …}>
  {#snippet children(step)}<Cells><Cell icon={step.icon} label={step.name} /></Cells>{/snippet}
</Flow>
```

A step is an `id`, and `ways` when there is more than one way on. Each way has a name and steps of its own, so nothing follows a step that splits: what comes next stands in its ways.

With `onadd` every line gets a plus, and it says at which place something is to come in. A place is `{ after, way }`, the id of the step before it, and of the way when it is the first one there. Without `onadd` there is no plus.

What a step can be set to, and what can come in at a place, stand in a [Side](Side.md) next to the sheet, so it all stays in sight. `at` is the one those are about. It comes to the middle, and a plus is lit. On a step, light the `Cell` with `opens` and `open`. A [Studio](Studio.md) with `fill` does that: hand it the `Flow`, with `aside` while the side is open, and `within` when it stands above its options on a small screen.

`lit` is what something passed, for showing what happened that time. `passed(steps, ['check/yes'])` works it out from the ways it took. `flat(steps)` gives every step in one list.

Nobody drags a step to its place: the steps find it, one panel wide and with one gap between them. The sheet has a grid of dots, and every line runs along a row of them. Alone on a page, give it `full`: the dots then reach every edge of the screen, also behind the title and the bar, and scroll along with the steps. In a `Section` that takes `list="whole"`. `start` is what stands on it while there are no steps, like an [Empty](Empty.md) with a button.

When it is wider than the screen it scrolls sideways, and starts with the first step in the middle.
