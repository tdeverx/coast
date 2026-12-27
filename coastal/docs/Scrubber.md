# Scrubber

<!-- options: written by `bun run docs`, from the piece itself -->

Where something is, on one line from its start to its end. Press or drag along it to go somewhere else. The line is cut where a chapter begins, and where an intro, a recap or the credits begin and end.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | What it is the time of, for a screen reader. |
| `kind` | `Playing['kind']` | `'film'` | What it is a line of. For a book it counts in pages, and the keys go one at a time. |
| `at` | `number` | required | Where it is, in seconds. |
| `length` | `number` | required | How long it is, in seconds. |
| `onseek` | `(seconds: number) => void` | required | Hears where to go, once it is let go. |
| `chapters` | `Chapter[]` | `[]` | The line is cut where each of them begins. |
| `segments` | `Segment[]` | `[]` | An intro and the like, in seconds. The line is cut at both ends of each. |
| `disabled` | `boolean` | `false` | It still says where it is, and cannot be moved, like when someone else has the controls. |
| `tall` | `boolean` | `false` | All of what it stands in goes along the line, not only the line itself: the nearest thing around it that is `position: relative`. |
| `look` | `number` |  | What someone looks at, when that is not where it is: all of the ink goes up to the nearer of the two, and less of it on to the other. A drag and the keys then move this one, and `at` stays. |
| `step` | `number` |  | How far an arrow key goes, for a line that does not count in seconds. |
| `says` | `(at: number) => string` |  | A place on it in words, for a screen reader, when it is no time. |
| `moving` | `number` | `$bindable()` | Where it is being dragged to, in seconds, to say it somewhere. Nothing while nobody drags. |
| `pointing` | `number` | `$bindable()` | What a mouse points at, in seconds, to say what is there. Nothing while none does. |

<!-- /options -->

## Use

In a player, over its controls. It moves only when `at` does, so the app says where it is.

```svelte
<Scrubber label="Night Ferry" at={1710} length={6840} onseek={go} bind:moving />
```

- Nothing jumps while it is dragged: `onseek` hears once, when it is let go. Until then `moving` says where that would be.
- The arrow keys go 10 seconds, Page Up and Page Down a minute, Home and End to either end.
- `chapters` cut the line where each begins, `segments` where an intro, a recap, ads, a preview or the credits begin and end. `pointing` says what a mouse points at, to show the time and what that part is called.
- No part gets shorter than `--space-nest`. One that would be joins what stands beside it, so the line never lies about the time. A chapter gives way before the end of an intro does. With more than 40 chapters only the segments cut it.
- Pointed at or held, the line gets clearer, as an icon does.
- `disabled` still says where it is, for when someone else has the controls.
