# Stops

<!-- options: written by `bun run docs`, from the piece itself -->

A page as one line from what was to what is to come, with everything on it as a `Stop`. It opens at the one you are at, and goes back there. The line is lit up to that one.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | For a screen reader. |
| `at` | `string` | required | The `id` of the `Stop` you are at. The page opens there, and glides along when it is another one. |
| `away` | `'up' \| 'down'` | `$bindable()` | Which way that is once it is out of sight, for a button that leads back. |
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

For news that comes in at the end, use a [Timeline](Timeline.md).
