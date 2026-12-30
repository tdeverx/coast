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

`static/manifest.webmanifest` says what the app is called and looks like, and holds nothing about anybody. The icons in `static/app` are drawn from Coast's mark by `bun scripts/app-icons.ts`.

## Without a connection

A page that is open stays as it is, says that Coast can't be reached, and says when it is back. When Coast is opened, or a page is loaded again, and there is no answer, a page says so in place of the browser's error, and goes on to where someone wanted to go as soon as Coast answers. The same goes for an update of the server behind a proxy that answers 502, 503 or 504 meanwhile.

Nothing else works without a connection. Titles, lists and history are not kept on the device, only [pictures](providers.md).

The service worker keeps that page, about 2 MB with the kit it is made of:

- `scripts/offline-files.ts` writes the files it needs to `/_app/offline.json` while Coast is built. The service worker compares that list each time Coast is opened, and takes a new one whole or not at all.
- It is asked for without cookies, so what is kept is what anybody gets. That is why `/offline` opens without a sign-in. It holds no names and no titles, and stays when someone signs out.
- It is kept under `/offline/`, with its files below it, because a browser fetches `/_app` past the service worker.
