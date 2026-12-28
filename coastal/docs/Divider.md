# Divider

<!-- options: written by `bun run docs`, from the piece itself -->

Sets two groups of lines apart: a line that runs out to both sides on the curve of the blur. With nothing before or after it, it is not there.

No options.

<!-- /options -->

## Use

Between two groups of lines in a [Menu](Menu.md): what belongs together stands together, and a line sets it apart from the next group. In a short menu the space is enough.

```svelte
<Cell icon="play" label="Play" onclick={play} />
<Divider />
<Cell icon="share" label="Share" menu={share} />
```

- Put one after every group that may be there. One at the start or the end does not show, and of two in a row only one does, so nothing has to ask whether a group is empty.
- It is a line of light, not an edge: all there in the middle, and gone before it reaches the sides, on the same curve as every blur.
- It lies in the space between two lines and takes none of its own, so a group starts as close to the last one as its lines stand to each other.
- Its strength is `--opacity-off`, the same 40% as everything else that is there and not for now.
