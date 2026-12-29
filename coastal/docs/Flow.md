# Flow

<!-- options: written by `bun run docs`, from the piece itself -->

Steps under each other with a line from each to the next, on a canvas without an end. Where a step has several ways on, they stand side by side and each goes its own way. It opens with all of it in sight. From there it goes where a hand takes it, nearer and further off too, and the dots go on in every direction. The steps find their own places, so nobody has to tidy up and every distance stays the same.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | For a screen reader. |
| `title` | `string` |  | Its name, on the canvas over the first step. |
| `steps` | `T[]` | required | From the top down. After one with `ways` nothing follows, what comes next stands in those. |
| `lit` | `ReadonlySet<string>` |  | What something passed on its way, by the ids of steps and by `step/way`. Those lines are bright. See `passed`. |
| `at` | `string \| FlowPlace` |  | What is being looked at or set up: the `id` of a step, or the place where one is to come in. It comes near and to the middle, and once there is none any more, all of it is in sight again. |
| `whole` | `boolean` | `$bindable(true)` | All of it is in sight. A hand that moves the canvas ends that, and setting it brings it back. |
| `within` | `boolean` | `false` | It is as high as what it stands in. For above the options in a side. |
| `full` | `boolean` | `false` | It is all there is to the page: the canvas is the screen, also under what stands along its edges. |
| `aside` | `boolean` | `false` | A side stands over the end of it. The dots go on under that, the steps run out before it, and what is looked at stands clear of it. Not on a screen too small for both. |
| `dots` | `boolean` | `true` | The dots it is made of. Without them it stands on what is behind it. |
| `onmove` | `(lies: Lies) => void` |  | Hears where it lies each time it goes somewhere, so what is behind it can go along. |
| `onadd` | `(place: FlowPlace) => void` |  | Something is to come in at a place. Every line then gets a plus for it. |
| `start` | `Snippet` |  | Stands in the middle while there are no steps. |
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

What a step can be set to, and what can come in at a place, stand in a [Side](Side.md) next to the canvas, so it all stays in sight. `at` is the one those are about. It comes near and to the middle, and a plus is lit. On a step, light the `Cell` with `opens` and `open`. A [Studio](Studio.md) with `fill` does that: hand it the `Flow`, with `aside` while the side is open, and `within` when it stands above its options on a small screen.

`lit` is what something passed, for showing what happened that time. `passed(steps, ['check/yes'])` works it out from the ways it took. `flat(steps)` gives every step in one list.

Nobody drags a step to its place: the steps find it, one panel wide and with one gap between them. Behind them is a grid of [Dots](Dots.md), and every line runs along a row of them. `dots={false}` leaves them out, so it stands on what is behind it, and `onmove` says where the canvas lies, for something that goes along. A [Studio](Studio.md) does both with its `ground`.

The canvas has no end. It opens with all of it in sight, no bigger than life, and goes where a hand takes it: drag it or use two fingers, a wheel or the arrows, and pinch, hold Control with the wheel, or press plus and minus to go nearer or further off. `whole` says whether all of it is in sight. Bind it, and give people a button that sets it once they have moved away.

Alone on a page, give it `full`: the canvas is then the screen, also behind the bar, and the page has nothing to scroll. With `aside` the dots go on under the side as well, so leave out the `Edge` that would blur them. `title` stands on the canvas over the first step and moves along. `start` is what stands on it while there are no steps, like an [Empty](Empty.md) with a button.

