# SaidName

<!-- options: written by `bun run docs`, from the piece itself -->

A name in a sentence of an `About`. It is bright, so it stands out of the words round it, and where it leads somewhere a line comes under it once it is pointed at.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `text` | `string` | required |  |
| `href` | `string` |  | Leads to a page about it. |
| `onclick` | `() => void` |  | Opens something right here. |

<!-- /options -->

## Use

One name in the sentence of an [About](About.md), which draws it for every part of `said` that is not a string.

```svelte
<Text as="p"><Text inline quiet>A match because you love </Text><SaidName text="Fantasy" href={genre} /></Text>
```

- It has all of the ink at rest, unlike a [Link](Link.md): the words round it step back, so it is what the eye finds.
- Without `href` or `onclick` it is only bright.
