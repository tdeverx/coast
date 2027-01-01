# Discord

People can link their Discord account and have what they are on in Coast stand on their Discord profile. They can also sign in with it, once it is linked. Coast itself sends the status, so Discord doesn't have to be open anywhere.

None of this was tried with a real Discord account yet. The tests use a pretend one.

## Setting it up

Every Coast needs a Discord app of its own. It is free and takes one admin a few minutes.

1. Open the [Discord Developer Portal](https://discord.com/developers/applications) and choose **New Application**. Its name shows where people allow it, so `Coast` is a good one.
2. Open **Discord Social SDK**, **Getting Started**, and fill in the short form. This step is required: without it nobody can connect.
3. Open **OAuth2**. Under **Redirects** add the address Coast shows, which is `https://<your-coast-host>/connections/discord/callback`. It has to be the address people open Coast at.
4. Copy the **Client ID** and the **Client Secret** from the same page into Coast: Backstage, Library, Discord. Coast asks Discord whether they work before it keeps them.

**It comes back without connecting.** Discord refused, and Coast says why under **Connect Discord**. When it says the server's app can't show statuses yet, the form in step 2 is missing. If it is filled in, move the app to a team at Discord: others found that an app owned by one person can be refused too.

Each person then opens Settings, Your accounts, Discord, and connects their own.

## What shows

| On | Discord says |
| --- | --- |
| A movie | Watching *title*, the year, the time and its picture |
| An episode | Watching *show*, and the season, the episode and its title, like S1 E2 “Half Loop” |
| Music | Listening to *artist*, and the song. No cover, because those are only on your own server |
| A book or comic | Playing Coast, "Reading *title*" and who made it. Discord has no word for reading |

Games and audiobooks don't go there. Neither does what somebody watches through a share link. A paused video says Paused for up to ten minutes. Check-ins count, and so does what plays in Jellyfin or Trakt while those are read live.

Everything is off until **Show what you're on** is on. Movies and shows, music, and books and comics each have a switch. What someone hides in Coast is hidden there too: Invisible, activity that is private, a category that is private, or a server without live presence. When only the progress is private, the status goes without the time.

**Discord decides who sees it.** Coast's choice of friends or everyone doesn't count there, only Discord's own activity settings do.

**Ask to join** is on the status while the person's own status in Coast is Open and they play a video. It opens their Discord profile, where others can write to them, and they invite whoever they like in Coast. The button lets nobody in by itself, and the address of your Coast isn't in it. People can turn it off.

**Coast on GitHub** is always there, and opens Coast’s page on GitHub. It says nothing about your server.

The picture of a movie or show is its background art from TMDB as a square, with its logo low on it. From the top of the logo to the bottom edge the art gets gradually darker and softer. Coast draws that one and uploads it to Discord, which keeps it for a while, so this server's address isn't in it. Where the logo is too dark to read, a brighter one from TMDB takes its place, or the same one in white. Without a logo, with one that would only be a white shape, or when Discord doesn't take the upload, the art stands there alone. Without art it is the poster.

Pictures only come from TMDB, Open Library and Comic Vine. A picture that only your server has is left out, so its address doesn't go to Discord.

## Signing in

Turning on **Sign in with Discord** asks to confirm it's you. After that the sign-in page has a Discord button. It never makes an account and never links one by itself. Linking again always starts with it off. One Discord account is linked to one person at most. Disabled accounts and memberships that ran out don't get in, and a managed profile can't link anything.

Linking and signing in only work in the browser that started them, once, within ten minutes.

## Stopping

- **Disconnect** takes the status down, takes the permission back at Discord and deletes the link.
- Taking Coast off at Discord, under Authorised Apps, unlinks it here with the next status.
- Pausing Discord in Backstage takes everyone's status down and keeps the links. Disconnecting it there does the same as Disconnect for everyone.

## What is kept

The app's secret and each person's keys are encrypted in the database (`provider_instances`, `provider_connections`). The key to them is `secrets/credentials.key` in the data directory. `discord_statuses` has what stands on each profile now, with its token encrypted too. Coast never reads friends or messages, although the permission Discord asks for also covers the friends list.

## How it works, and what may break

`status.server.ts` looks every ten seconds at who is on what, and only sends what changed. A status is said again after fourteen minutes, because Discord forgets it after twenty. When Discord has trouble or asks for a break, Coast waits up to an hour.

Linking and signing in use Discord's documented OAuth2 with PKCE. **The status doesn't**: it goes to `POST /users/@me/headless-sessions`, which Discord's own Social SDK uses and no guide of theirs describes. They can change or close it without a word. Then only the status stops. If Discord turns the button down, Coast sends the status without it.
