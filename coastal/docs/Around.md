# Around

<!-- options: written by `bun run docs`, from the piece itself -->

What is on right now, each as a drop of glass with whoever is on it: two people on the same thing are one drop. The one you look at sinks towards your own drop, which stands under it. It flows into that one when you join, and pulls away from it when you leave.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `things` | `On[]` | required | What is on, whoever can be joined first. |
| `you` | `On['faces'][number]` | required | You, as the drop that joins and leaves. |
| `at` | `number` | `$bindable(0)` | Which of them you look at, counted from 0. Your drop stands under it. |
| `inside` | `string` |  | The `id` of the one you are in. |
| `label` | `string` | required | For a screen reader. |
| `onjoin` | `(id: string) => void` |  | Your drop has flowed into this one. |
| `onleave` | `(id: string) => void` |  | You pressed the one you are in. |

<!-- /options -->

## Use

For the question who is on what, and whether you can go along. It grew out of the glass that flows together in For You, and that is what it shows: joining is two drops becoming one. It is optional, so it comes from `coastal/charts`.

```svelte
<Widget bare name="Around" says={things[at].name} note={line}><Around {things} {you} bind:at {inside} label="What is on right now" {onjoin} {onleave} /></Widget>
```

- A drop is as big as the people in it, and they hang at different heights, so they never read as a line of cells. The one that is looked at hangs lowest: yours stands under it, and glass flows into what is nearest.
- Press a drop and your own comes to stand under it. Where that one `can` be joined yours says Join and takes the tint that means go.
- `onjoin` comes when your drop has flowed in. Hand the `id` back as `inside`, and your face stands with the others. Press that drop again to leave.
- Its `Widget` is `bare`, and it is not pressed as a whole: the drops are what is pressed. See the family in [Widget](Widget.md).
