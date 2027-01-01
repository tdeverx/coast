# Logo

<!-- options: written by `bun run docs`, from the piece itself -->

A name as a picture, see-through round it. Its lettering is what is measured and lined up. A glow, a shadow that runs out or a reflection is drawn too, but goes on past that, under what comes after it, and fades away there.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `src` | `string` | required |  |
| `name` | `string` | required | What it says, for whoever cannot see it. |
| `size` | `'title' \| 'button'` | `'title'` | How large the lettering gets. `title`: as wide as there is room, and no higher than two lines of the words it stands for. `button`: as high as fits in a `Button`. |
| `onerror` | `() => void` |  | It cannot be shown. |

<!-- /options -->

## Use

A name as a picture. `Title` and `Button` draw theirs with it, so a logo is measured in one way everywhere. The signs of a `World` use the same measure.

```svelte
<Logo src={picture} name="Saltglass" />
```

- **Only the lettering counts.** Many logos have a glow, rays, dust or a reflection round them. `solid.ts` reads how solid the picture is, line by line, and finds the part that is lettering. That part gets the size, starts at the edge and keeps the distance to what comes next. The rest is still drawn, and runs on under what comes after it.
- A line is lettering when enough of what is in it is nearly as solid as the most solid part of the logo. So one that is faint all over is measured like any other, and a small line over the title counts too.
- A title that lets a lot through counts too, where it stands apart from a small line that does not. A glow or a reflection never stands apart: it touches its letters.
- What runs on under a `title` fades from the foot of the lettering: a fifth of it is left where the words begin, and nothing a tight space further. So the words over it can be read.
- A solid shadow or a plate behind the letters is part of the lettering.
- A picture that may not be read, or in which nothing is found, counts as a whole.
- What it stands in says where the glow has to end. `Look` ends it at the edge of its picture and `Button` at its own.
