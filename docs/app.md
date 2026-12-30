# Coast as an app on a device

Coast can stand between the other apps of a phone, a tablet or a computer, with an icon and a window of its own. It is the same Coast: nothing is installed but the way in, and it is as new as the server it comes from. It needs an address with HTTPS.

## Putting it there

Settings, About, Install Coast. The line is there only where it leads somewhere:

| Where | How |
| --- | --- |
| Chrome, Edge and Samsung Internet | The browser asks, right from that line |
| iPhone and iPad | Coast shows the steps: Share, Add to Home Screen, and Open as Web App stays on. No page may ask for it there |
| Safari on a Mac | Coast shows the steps: File, Add to Dock |
| Firefox | No line. On Android its own menu can do it |

On an iPhone, an iPad and in the Dock the app keeps its own sign-in, apart from the browser it was added from.

There the new interface goes on under the clock and keeps what is pressed clear of it. Classic has no room for that, so it gets a black bar above it: `hooks.server.ts` leaves out the line in `app.html` that asks for the other.

`static/manifest.webmanifest` says what the app is called and looks like, and holds nothing about anybody. The icons in `static/app` are drawn from Coast's mark by `bun scripts/app-icons.ts`.

## Without a connection

A page that is open stays as it is, says that Coast can't be reached, and says when it is back. When Coast is opened, or a page is loaded again, and there is no answer, a page says so in place of the browser's error, and goes on to where someone wanted to go as soon as Coast answers. The same goes for an update of the server behind a proxy that answers 502, 503 or 504 meanwhile.

Nothing else works without a connection. Titles, lists and history are not kept on the device, only [pictures](providers.md).

The service worker keeps that page, about 2 MB with the kit it is made of:

- `scripts/offline-files.ts` writes the files it needs to `/_app/offline.json` while Coast is built. The service worker compares that list each time Coast is opened, and takes a new one whole or not at all.
- It is asked for without cookies, so what is kept is what anybody gets. That is why `/offline` opens without a sign-in. It holds no names and no titles, and stays when someone signs out.
- It is kept under `/offline/`, with its files below it, because a browser fetches `/_app` past the service worker.

## Notifications while Coast is closed

Settings, Notifications, When Coast is closed. One switch for each device, asked for by that press and never by itself. On an iPhone or iPad it is there once Coast is installed, because the browser there does it for nothing else. It isn't there where the browser can't, or where `ORIGIN` is no `https` address.

What is said, how often and to whom follows the same rules as the pill: what someone turned down or off stays away, Busy holds back all but what is about right now, and Backstage only speaks of what needs an admin. It is said while nobody has Coast in view. A page in view asks what is new once a minute, so a device hears at the earliest about a minute after the last one was closed or put behind something else. Hearing it doesn't count as using Coast: a device nobody opens is signed out when its time is up. What is older than 12 hours isn't told any more, and opening Coast clears what still stands there.

What leaves the server:

- A browser is woken by the service of whoever made it: Google, Mozilla, Apple or Microsoft. Coast sends to those hosts and no other, and follows no redirect.
- They get the address the browser made for itself, the time, whether it is urgent, and the address of this Coast (`ORIGIN`), which signs what it sends.
- The message is sealed for that browser (RFC 8291) and holds only ids of notices. All messages are equally long. The service worker asks Coast for the words, as whoever is signed in there. When nobody is, or Coast doesn't answer within ten seconds, it only says "Something new in Coast".

It belongs to the sign-in it was turned on in, and ends with it. In a home it only speaks to the profile that is open, and to nobody while the profiles are shown. Signing in again in the same browser goes on with what that person chose there.

`src/lib/server/push` holds it: `crypto.server.ts` seals and signs, `send.server.ts` knows the services and keeps the server's pair of keys in `system_settings` with the private half encrypted, `round.server.ts` looks every ten seconds for what is new, and `index.server.ts` is what `/api/v1/notifications/push` answers with. A browser that doesn't take it is tried again later and later and let go after the eighth time, or at once when its service says it is gone.
