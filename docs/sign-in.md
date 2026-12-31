# Signing in and security

Coast has its own accounts. There is no sign-in through Google, Jellyfin or another service, except through a Discord account that was linked first.

## Ways in

- **Password**, with a username or the account's confirmed address.
- **Email**: a six-digit code and a link, sent to the confirmed address. The code only works in the browser that asked for it. The link works in any browser, once, and only after a press, because mail programs open links by themselves. The answer is the same, and just as quick, whether there is an account or not.
- **Passkey**: needs `https` (or `localhost`) and a name, not a bare IP address. A passkey belongs to the host name it was made on. Changing the address people open Coast at makes existing passkeys unusable, so keep another way in.
- **Another device**: the new device shows a code, as a picture to scan and as eight letters to type. Whoever is signed in on their phone scans it, or types it in Settings, Security, Devices. They see what the new device calls itself, its address and the code, confirm it's them as below, and it is in. The code lasts three minutes, works once, and opens nothing by itself: the new device also holds a token that is never shown. It stands behind the `#` of the link, so no server's log has it. No second step is asked, because the device that lets it in passed one. Confirming it's you there doesn't count on the new device: that has to do it itself before it changes how someone gets in, or opens Backstage. If the device that let it in is signed out before the new one went in, for example by a new password, the code is over. It counts as a strange sign-in like any other.

  Letting a device in that somebody else sent a code of gives them the account. So the page says to only do it with the device in front of you, and a scanned code alone never does it. An iPhone's camera opens the link in the browser and not in the installed Coast, which has a sign-in of its own; the typed code works there. It is in the new interface only.
- **Discord**: only for whoever linked their Discord account and turned on **Sign in with Discord** there, which asks to confirm it's you. It never makes an account. A Discord account that isn't linked, or whose switch is off, opens nothing. The button only shows once somebody here turned it on, and only in the new interface. See [Discord](discord.md).

An account needs at least one way in. The last one cannot be turned off.

A **second step** is only asked after a password: a code from an authenticator app, or by email. A passkey, an emailed code or Discord is enough by itself. The first second step brings ten recovery codes, which are shown once and work once each. The classic interface asks for the second step too. Places that take a password but have no room for a second step refuse such an account.

If someone loses everything, an admin who may change that account turns its second step off in Backstage, under People on that person’s page (`DELETE /api/v1/admin/users/{id}/second-step`), after checking who is asking some other way. Nobody else can clear the owner's.

## Confirm it's you

Changing a password, an address, a way in or the second step, or letting another device in, first asks who is there: password, passkey or emailed code. It is not asked again for ten minutes, in that browser, for that person. Signing in counts, a PIN does not: choosing a profile with one ends an earlier answer.

Backstage asks the same once of an admin whose profile was opened with a PIN. Until then the server takes them for a member (`sessions.admin_locked`), so nothing an admin may do is open to them, by address or by API. Afterwards it stays open until a profile is chosen again. Classic Coast asks for the password under Account in its settings.

When a home's browser has someone else's profile open, the owner's answer does not count for them. Profiles in a home without an account of their own have no security settings.

A new password signs out every other browser and revokes the account's API tokens.

## Devices and strange sign-ins

Each browser gets a random name in the `coast_device` cookie. It says nothing about the person, and stays after Log out so that the sign-in page can show who was there before. Coast keeps what the browser calls itself and its address with each sign-in. It has no location database, so it shows an address and not a place.

The first sign-in from a browser an account was never in is **strange**: the person gets a note in Coast, and a letter if they left those on. **That was me** ends it. **Not me** signs that browser out at once. If it came in with the password, someone else knows the password, so until it is changed it only works in browsers that were theirs before. A strange browser cannot answer about itself or about another strange one.

Sign-ins from before this version keep working. Coast names their browser the next time a page is opened there, and tells nobody.

## Letters

An admin sets up the mail server through `/api/v1/admin/mail`. Coast sends a test letter first and keeps the settings only if the server takes it. If not, the admin sees why, with what the mail server said. iCloud and Gmail want an app password, and a sender address that exists there. One on your own domain has to be made in the iCloud settings first. The password is stored encrypted and never leaves Coast. `ORIGIN` must be set, because letters carry links to it. Without a mail server everything that needs one is left out.

There are seven: an invite, a code to sign in, **Confirm it’s you** (the second step, and before changing how you get in), **Is this your address?**, a new sign-in, **Your account changed** (the password, the address, or a second step an admin turned off) and the test. `letters.ts` in `src/lib/server/mail` has what they say and `letter.ts` how they look: one card for all, light by default and dark where the mail app asks for it. Mail apps know none of Coastal’s tokens, so the values stand in `letter.ts` and a test compares them with the kit.

Coast does not track letters, and they load nothing from anywhere. The pictures travel inside them. An invite also carries the picture of whoever sends it, made small, and goes without one when it can’t be had within four seconds.

## What is kept

| Table | What |
| --- | --- |
| `account_security` | Confirmed address, switches, and the authenticator secret (encrypted). An account without a row has the defaults. |
| `passkeys` | Public key, host, counter and a name. |
| `recovery_codes`, `sign_in_challenges` | Codes as keyed hashes; tokens and links as hashes. Open questions end after 3 to 30 minutes and take five wrong answers. |
| `user_devices`, `sessions` | Which browser, how it came in, and from which address. |

An account without a password holds the hash of a random one that nobody knows, and `account_security.has_password` is false. `users.password_hash` stays the sign of an account of its own.

Limits on attempts are kept in memory and start over with the server.

## Going back to an older version

Migration 0126 only adds tables and columns, so an older version runs on it. It knows passwords only: **second steps are not asked there**, "not me" does not hold a known password back, and people without a password cannot get in until an admin sets one.

## Which way in a browser gets

The classic way in and the new one share their addresses (`/login`, `/setup`, `/invite`, `/register`, `/onboarding`). The new one answers. `/classic` leads to the classic one for a single page: a cookie, `coast_ui=once`, goes with it and is taken away as that page is served, so loading it again brings the new way in back. It is a hint for the router and opens nothing. Links from before, `/next/invite#invite=…`, still work.

- Every account has the new interface. Nobody has to let them into it.
- With home profiles, signing in ends on "Who's watching". Choosing someone still needs their PIN. Only the owner's own PIN is not asked right after they signed in (`sessions.home_fresh`), and that is over once anyone is chosen.
- `/login?as=<username>` lets someone else sign in while someone still is. Whoever was in is out once the other one is in, and not before.
- An account that is made still has to connect what the server asks for before it opens Coast, as before.
