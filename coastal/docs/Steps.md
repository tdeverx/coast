# Steps

<!-- options: written by `bun run docs`, from the piece itself -->

The steps something takes until it is there, on one line down: who did what and when. The line is filled as far as it is.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `steps` | `Step[]` | required |  |
| `at` | `number` | required | How far it is, in steps: 2.5 is halfway from the third to the fourth. |
| `label` | `string` | required | What a screen reader calls them together. |

<!-- /options -->

## Use

For something that takes a while and that someone waits for, like a request. In a [Side](Side.md) or on a page, one panel wide. What comes next is quiet, and where it is stands in the size of a title.

```svelte
<Steps label="How far it is" at={2.6} steps={[
  { name: 'You asked', line: 'Today at 14:02', icon: 'send' },
  { name: 'Morgan said yes', line: 'Today at 14:20', icon: 'check' },
  { name: 'On its way', line: '60%, about 20 minutes', icon: 'download' },
  { name: 'Ready to watch', icon: 'play' },
]} />
```

How far along one thing is, without steps, is a [Ring](Ring.md).
