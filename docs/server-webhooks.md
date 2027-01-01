# News of the server in another app

An administrator who gets into the services can add up to ten webhooks in Backstage, under Messages. Each sends chosen news of the server to one address. There are none until someone adds one. They have nothing to do with the [webhooks of the public API](public-api.md#webhooks), which tell an app about the account of one person.

## What it tells

| News | When | What it says |
| --- | --- | --- |
| New movies and shows | Nothing new came for ten minutes, or for an hour at the most | Titles and how many episodes, from every library on the server, also one that only some people see |
| New requests | A request waits for an answer for a minute | The titles |
| What needs an admin | A job or a service failed, a backup didn’t work, someone asks for more access | What went wrong |

Nothing says who somebody is, what they watch, rate or write, or for whom something failed. What was there before the webhook was added, or happens while it is paused, is never sent.

## Where it can go

| Kind | Address | Key |
| --- | --- | --- |
| Discord | The webhook’s address from the channel’s settings | None, it is part of the address |
| ntfy | The address of the topic, `https://ntfy.example/coast` | Access token, if the topic needs one |
| Gotify | The address of the server | The app’s token |
| Home Assistant | `https://home.example/api/webhook/<id>` | None, the id is the secret |
| Something else | Any address that takes a `POST` with JSON | Optional, signs each message |

Home Assistant answers the same whether or not an automation has that id, so look there for the test. A webhook trigger there only takes messages from its own network unless `local_only` is off.

Home Assistant and “Something else” get this:

```json
{ "id": "…", "kind": "arrivals", "title": "2 new on the server", "message": "Harbour Lights (2021)\nKeepers, 3 episodes", "lines": ["Harbour Lights (2021)", "Keepers, 3 episodes"], "url": "https://coast.example/library", "at": "2026-12-28T10:00:00.000Z" }
```

`kind` is `arrivals`, `requests`, `trouble`, `automation` or `test`. An automation with “Send to a webhook” sends to every webhook of that kind that is on, whatever news it gets otherwise. The `id` stays the same when a message is sent again. With a key, `x-coast-timestamp` holds the time in seconds and `x-coast-signature` holds `sha256=` and the HMAC-SHA256 of `<timestamp>.<body>`.

## What keeps it safe

- The address and the key are encrypted like other credentials and never shown again. Only the host is.
- It is kept only after a test got through. A key is never sent to another server than the one it was typed for.
- `https://` is required. “On your own network” allows `http://` and private addresses. Coast itself, link-local addresses and redirects are always refused, and the address is looked up and checked at each send.
- Besides the usual ports of each kind, only those under “What may be connected” are open. A list of allowed servers counts here too, except for Discord.
- What the other side answers is never shown, only what kind of failure it was.

## When it doesn’t get there

Coast tries again after 1, 5, 15, 60 and 360 minutes, or later if the other side asks for it, and the order stays. After that, or at once when the address or the key is wrong, the message is let go and every administrator gets a note. The note goes away once a message gets through. What was sent is kept for seven days, so nothing is said twice.
