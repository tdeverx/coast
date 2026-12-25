# Profile

<!-- options: written by `bun run docs`, from the piece itself -->

Someone at the top of what is about them: their picture, their name and how they are. The name leads to the whole of their profile. The same one wherever that page stands.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `name` | `string` | required |  |
| `art` | `string` |  |  |
| `status` | `ComponentProps<typeof Avatar>['status']` |  | How they are, as a dot on the picture. |
| `pinned` | `boolean` |  | Kept at the top, as a pin on the other side of it. |
| `line` | `string` | `status?.label` | Under the name. How they are, unless there is something better to say, like when they were last here. |
| `href` | `string` |  | Where their whole profile is. |

<!-- /options -->

## Use

First in a page that is about one person, like a friend's in the side. It stands in the content of that page, so the page is the same in the side and beside the closed one. Say `named` on the `SidePage`, or the side puts a title over it that says the same again.

```svelte
<Stack>
  <Profile name="Mira" {art} {status} href="#profile-mira" />
  …
</Stack>
```

Hand it the same `name`, `art` and `status` as the person on a `Rail`, and the picture there goes over into this one. A row for a person in a list is a `Note`, and switching between people is a `Switcher`.
