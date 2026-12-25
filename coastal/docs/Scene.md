# Scene

<!-- options: written by `bun run docs`, from the piece itself -->

The picture of what a page is about, in the top right corner behind it, running out along the diagonal on the curve of the blur. It comes out of where it stood small, goes back there, and stays in the corner whatever scrolls over it. A little of what is behind it shows through.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `art` | `string` | required |  |
| `out` | `boolean` | required | It belongs in the corner now. |
| `within` | `boolean` | `false` | In the corner of what it stands in, like a panel, instead of the screen's. That clips it. |
| `from` | `() => HTMLElement \| null \| undefined` |  | What shows it small. That is asked with every step, since it may move meanwhile. Without it the picture comes up where it is. |
| `onback` | `() => void` |  | It is back where it came from. |

<!-- /options -->

# Scene

## Use

The picture of what a page in a [Side](Side.md) is about. The side does this by itself for a page with `art`, so you only need it for something that is not a side.

```svelte
{#if away}<Scene art={film.wide} out={open} from={() => row.querySelector('.art')} onback={() => (away = false)} />{/if}
```

It stands in the top right corner, as wide as the blur of the side and as high, and runs out to the opposite corner on the curve of the blur, so words over it stay easy to read. It never scrolls. Put it before the content, and the glass of that content sees it.

`from` is where the picture stands small, like in a row. It comes out of that and goes back into it, on push, together with whoever [Goes](Goes.md) along. The small one gives way meanwhile. Without a place to come from it comes up where it is.

`within` puts it in the corner of what it stands in instead, as wide as that, like in the panel beside a [Rail](Rail.md). What it stands in clips it to its own corners.

Put it in for as long as the picture is there or on its way, and take it out when `onback` says it is back.
