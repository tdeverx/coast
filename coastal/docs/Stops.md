# Stops

<!-- options: written by `bun run docs`, from the piece itself -->

A page as one line from what was to what is to come, with everything on it as a `Stop`. It opens at the one you are at, and goes back there. The line is lit up to that one.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | For a screen reader. |
| `at` | `string` | required | The `id` of the `Stop` you are at. The page opens there, and glides along when it is another one. |
| `away` | `'up' \| 'down'` | `$bindable()` | Which way that is once it is out of sight, for a button that leads back. |
| `look` | `number` | `$bindable()` | What is on the screen, by the `from` and `to` of each `Stop`, for the bar at the foot, see `Controls`. |
| `rails` | `StopLine[]` |  | Several stories in place of one, each with a line of its own down the side, in its colour. The first is the main one. Which is whose is said by the `rail` of each `Stop`, and where one runs into another by its `meets`. |
| `children` | `Snippet` | required | Each one a `Stop`. |

<!-- /options -->

## Use

For a long story with a place in it: what was, where someone is, and what is still to come, all on one line down the page. Each thing on it is a [Stop](Stop.md).

```svelte
<Stops label="Marvel, from start to end" at={next.id} bind:away>
  <Stop id="one" says="2008" passed by="top">…</Stop>
  <Stop id={next.id} full><Hero place="across" titles={[next]} /></Stop>
  <Stop id="two" says="2027">…</Stop>
</Stops>
```

It opens at `at`, and glides along when that is another one. `away` says which way it is once it is out of sight: show a button then, and call `back()` with it.

With a `from` and a `to` on each `Stop`, `look` says what is on the screen, and `go(to)` brings a place there: call it with every change while someone drags, and with nothing once they let go. A [bar at the foot](Controls.md) at the foot does that.

With `rails` there are several stories in place of one, each with its own line down the side. Say with `rail` whose each `Stop` is, and with `meets` which others run into it there. Lines that are never there at the same time share a place.

```svelte
<Stops label="Marvel" at={next.id} rails={[{ id: 'main', colour: 'var(--ink)' }, { id: 'xmen', colour: hue }]}>
  <Stop id="a" rail="xmen">…</Stop>
  <Stop id="b" rail="main" meets={['xmen']}>…</Stop>
</Stops>
```

For news that comes in at the end, use a [Timeline](Timeline.md).
