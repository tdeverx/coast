# Channels

<!-- options: written by `bun run docs`, from the piece itself -->

Everything that is on, from edge to edge of the screen: a line for each channel, and everything on it as long as it takes. It scrolls both ways by itself. The channels stay at the left and the hours at the top, and a name stays in sight for as long as what it names does. Now is a line through all of it, and what is on now is not darkened.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | What a screen reader calls all of it. |
| `channels` | `Channel[]` | required | The same as a `Guide` takes. What is on tomorrow goes on counting, so its `at` is over a day. |
| `long` | `number` | required | How many minutes there are to scroll through, from the first midnight on. |
| `now` | `number` |  |  |
| `says` | `(minutes: number) => string` | required | The time as the app writes it. At midnight that can be the day. |
| `onat` | `(from: number, to: number) => void` |  | Hears how far it is scrolled, by which minute stands beside the channels and which at the other end. |
| `onpick` | `(id: string) => void` | required |  |

<!-- /options -->

## Use

Not approved yet. The `hero` of a [Page](Page.md) without anything under it, as it is as high as the screen and scrolls by itself. For one evening among other rows there is the [Guide](Guide.md).

```svelte
<Page hero={guide} />

{#snippet guide()}<Channels label="Guide" {channels} long={7 * 1440} {now} says={clock} onpick={open} />{/snippet}
```

- It opens at `now`, and `show(minutes)` goes anywhere else.
- Only what is near the screen is drawn, so a week of many channels is no problem.
- Whatever floats at the top and at the foot lies over it. The hours stand under that.
