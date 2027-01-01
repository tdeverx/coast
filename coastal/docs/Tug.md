# Tug

<!-- options: written by `bun run docs`, from the piece itself -->

A tug of war between two people: a few things by name, each cut out of a picture of its own and pulled over to whoever likes it more. In the middle it is theirs together.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `left` | `Face` | required | Who pulls to the left. |
| `right` | `Face` | required | And who to the right. |
| `all` | `{ id: string; name: string; lean: number; art?: string }[]` | required | From top to bottom. `lean` is how far it is pulled: -1 is all the way to the left, 1 all the way to the right, and 0 is the middle. |
| `label` | `string` | required | For a screen reader. |
| `near` | `string` | `$bindable()` | The one that is pointed at. The others step back. |
| `onpick` | `(id: string) => void` | required | Opens what one of them names. |

<!-- /options -->

## Use

Two people and the same few things, where who likes each of them more is the point. Stands in a [Section](Section.md) with `list="whole"`, as wide as that.

```svelte
<Tug left={you} right={friend} {all} label="Your themes, from you to June" bind:near onpick={open} />
```

- `lean` is where each stands between the two: the middle is both, and an end is one of them alone. Work it out from what is farthest apart, so the line is used.
- They begin in the middle and are pulled from there, in the order you hand them. The closest first reads as one shape that opens towards its foot.
- Take a handful or two, so all of them are on the screen at once. Each is a [Cutout](Cutout.md), so each needs a picture of its own, and a press has to open what it names.
- `near` is the one that is pointed at. Say its numbers in the title of the section: nothing stands on the line but names.
- On a phone the names are as large as a title, or a long one would have no room to be pulled.
- How much of each there is, is a [Graph](Graph.md). Where a few people stand on one scale is a [Lane](Lane.md).
