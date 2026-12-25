# Fold

<!-- options: written by `bun run docs`, from the piece itself -->

A round button of glass that holds more than it shows. Pressed, what it holds splits off below it, and flows back in on the way out. A press anywhere else, Escape and going on somewhere else close it.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `icon` | `IconName` | required |  |
| `label` | `string` | required | What it holds, for a screen reader and as its hint. |
| `open` | `boolean` | `$bindable(false)` |  |
| `children` | `Snippet<[leave: () => void]>` | required | What it holds, like a `Stack` of `Cell`s. Hears how to close it. |

<!-- /options -->

## Use

The ways to every page, on the left of the strip along the top.

```svelte
<Dock at="top">
  {#snippet start()}
    <Fold icon="menu" label="Pages">
      {#snippet children(leave)}<Stack gap="tight"><Cell icon="film" label="Watch" onclick={() => { leave(); go('watch'); }} />…</Stack>{/snippet}
    </Fold>
  {/snippet}
</Dock>
```

What it holds splits off below the button and flows back in the way everything in a [Group](Group.md) does, far enough under it to be free of a [Search](Search.md) on the same strip. Call `leave` once someone picked something.

It is for a few lasting places. What you can do with one thing goes in a [Menu](Menu.md).
