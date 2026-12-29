# Dots

<!-- options: written by `bun run docs`, from the piece itself -->

The grid of dots a canvas is made of, on the page colour. It goes on past every edge, so there is no end to it. A canvas that moves says where it is, and the dots go along: `--x` and `--y` in px, `--zoom`, and `--every` for fewer of them far off.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `element` | `HTMLElement` | `$bindable()` | What draws them, for the canvas that moves it. |

<!-- /options -->

# Dots

## Use

The one grid of dots, for anything that is a canvas. It fills what it stands in, so that has to be `position: relative` and cut off what goes past it.

```svelte
<Dots />
```

[Flow](Flow.md) moves it along with its steps, and a [Studio](Studio.md) has it as one of the things to look at something on. Neither draws dots of its own.
