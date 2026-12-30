# Crowd

<!-- options: written by `bun run docs`, from the piece itself -->

Everyone in something together, as circles that gather in the middle and make room for each other: big for a few, smaller for many. Whoever comes grows in between the others, and whoever goes leaves their place to them.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `people` | `One[]` | required | Who they are, each with a name of their own. |
| `label` | `string` | required | What a screen reader calls them together. |

<!-- /options -->

# Crowd

## Use

Everyone in a party, a club or a room, where who is there matters more than anything else on the page. In a line of text or a row, use [Heads](Heads.md).

```svelte
<Crowd label="In Night Ferry" people={[{ name: 'Morgan', art }, { name: 'June', art, near: 0.92, line: 'Host', open }]} />
```

It is as wide as there is room, and higher once there are more than six. Three are big, twelve are small, so all of them fit without scrolling. What stands under someone keeps clear of the others too, so a face never lies over a name, and a name too long for that is cut off.

`near` makes someone bigger or smaller than you, like how alike your taste is. Leave it out for yourself. `line` is one word under the name, for the one or two it says something about. `sign` is an emoji on their picture, like what they just felt. Another one comes into focus in its place.

With `open` someone can be pressed, and a mouse can take them along between the others. A finger scrolls.

When they are first shown they already lie still. Hand over another list and whoever is new grows in, whoever is gone shrinks away, and the others make room. Then nothing moves any more, so it costs nothing while it just stands there.
