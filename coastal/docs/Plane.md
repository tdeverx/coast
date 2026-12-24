# Plane

<!-- options: written by `bun run docs`, from the piece itself -->

A clear sheet the size of whatever it is in. It draws nothing. Glass and blur can only tell that something is above them, or under them, when it stands on a material. So plain content over a glass or a blur stands on one of these. Without it the blur below would show it a second time.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `past` | `boolean` | `false` | Goes on past the screen as far as every strip of blur does, so the blur has something real to blur at the edge. |
| `children` | `Snippet` | required |  |

<!-- /options -->

## Use

`Stage`, `Side` and a shaded `Dock` bring their own. Only needed when plain text or a picture goes straight over a glass or a blur without a surface of its own.

```svelte
<Plane><Text>Stays sharp</Text></Plane>
```

It fills the box it is in, so give that box a place first. One that covers the screen takes `past`, so the blurs over it are not cut off at the edge. A large one costs as much memory as the screen, so do not stack them.
