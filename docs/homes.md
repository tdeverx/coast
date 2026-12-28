# Homes: handing one over, and leaving managed profiles behind

How a home changes hands, how a managed profile becomes an account, and what each of them keeps. Signing in itself is in [sign-in.md](sign-in.md).

A home belongs to one account. In it are **managed** profiles, which have no password and are looked after by the owner, and **linked** ones, which are accounts of their own. Nobody is in two homes.

## Giving a home to someone else

The owner offers it on the page of someone in the home who has an account. That person gets a note and says yes or no. The offer ends after seven days, only one can be open at a time, and the owner can take it back. Offering and saying yes both ask who is there first ([proof](sign-in.md)); taking back and saying no do not, because nothing changes.

With a yes, in one database transaction:

- Everyone in the home moves to the new owner. A link that was handed out for a profile stops working.
- The old owner stays as a linked profile. Admins, and anyone with a second step, leave the home instead, because opening them from a picker would be a way around that. Their account stays as it was.
- Managed profiles keep the libraries the new owner can share through their own Jellyfin connection to the same server. Both see before they agree how many each profile keeps.
- Devices the home was shared on have to sign in again: they were let in on the old owner's account.

The new owner must be allowed home profiles by an admin. Jellyfin is told after the transaction. If it is silent then, the answer names the profiles, and saving them again tells it once more. Until then Coast already keeps to the new limits.

## A managed profile gets an account

The owner makes a link on the profile's page. It works once, for 24 hours, and opens `/home-profiles/claim`, where the person chooses a username, a password and, if they like, an address and a PIN. They stay in the home as a linked profile, with their history, lists and picture.

- They keep watching what they could, with the same Jellyfin user, libraries and age limit, now as the account's own access, which an admin can change. If that can't be carried over they start without libraries, and the page says so. If Jellyfin doesn't answer, nothing changes and the link still works.
- What the home owner had set stops counting: their PIN, the hours and what was switched off. The new interface stays if they had it.
- A profile an admin suspended cannot get an account.

## Asking for more

The last step of the page, and the person's own profile page after it, has **Ask for access**. Admins get a note that opens the person's page, where they say yes or no as with any other ask. It asks for all libraries, so it is only there for someone who came from a managed profile and doesn't have them all. One ask is open at a time.

## Pictures

Everyone has a picture. New accounts and profiles get one from Coast's packs, and at each start so does anyone who has none. It can be replaced, not taken away.

## Going back to an older version

Migration 0128 only adds a column and an index. An older version runs on it and knows nothing of open offers, which then simply end.
