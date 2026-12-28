# Shimmer

<!-- options: written by `bun run docs`, from the piece itself -->

A soft light that passes through text and icons. Inside a control it follows that control by itself: under a pointer, while it is on, while it is busy. Round a whole block it is one light for the block. Only the light moves, never the words, and the glass never sees it.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `on` | `boolean` |  | Shines or not, whatever it stands in. Leave it out to follow the control. |
| `colour` | `string` |  | The colour of the light, like one taken from a picture. Without it, the ink's own. |
| `children` | `Snippet` | required | Text and icons, or empty shapes that wait for something. They are drawn twice, so nothing that can be pressed. |

<!-- /options -->

## Use

In a control, round what it says. It shines under a pointer, while the control is on (`aria-pressed`) and while it is busy (`aria-busy`). Put text and icon in one `Stack`, so one light passes through both.

```svelte
<Surface material="glass" shape="round" onclick={play}>
  <Shimmer><Stack across gap="nest"><Icon name="play" /><Text>Play</Text></Stack></Shimmer>
</Surface>
```

While something loads, round the whole block. That is one light and one cost, however much is in it. Empty shapes shine too.

```svelte
<Shimmer on><Stack across><Media name="" /><Media name="" /></Stack></Shimmer>
```

In the colour of a picture: `<Shimmer on colour={accent}>`.

- What is inside is drawn a second time, hidden from screen readers. Text, icons and empty shapes only, never a button or glass.
- Where the light passes there is 20 points more ink: 80% becomes whole, and busy goes from 40% to 60%. On its own, outside a control, the ink steps back to 80% first.
- The words under the light never move, only the light does, so the two cannot come apart while the page is busy.
- It is placed once, as it lights up. A press or the pointer leaving never moves it: it goes on from where it is, or fades there.
- One sweep takes two seconds, with 30 steps a second. Only a light that wants to shine watches for its place on screen.
- What loads still says so itself, with `aria-busy`. With reduced motion there is no light at all.
- Glass over a shimmer shows the ink without the light.
