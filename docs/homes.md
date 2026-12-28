# Homes: asking someone in, handing one over, and leaving managed profiles behind

How someone with an account gets into a home, how a home changes hands, how a managed profile becomes an account, and what each of them keeps. Signing in itself is in [sign-in.md](sign-in.md).

A home belongs to one account. In it are **managed** profiles, which have no password and are looked after by the owner, and **linked** ones, which are accounts of their own. Nobody is in two homes.

## Asking someone with an account to join

There are two ways in for someone who has an account.

- **They sign in on the owner's device** and are in at once.
- **The owner asks a friend.** The friend gets a note, sees who lives there and says yes or no on their own Coast. Nobody is added without their yes, and saying yes asks who is there first ([proof](sign-in.md)), because the home's picker opens their account from then on. They can set a PIN while saying yes.

Only friends can be asked, so that asking doesn't tell anyone who has an account. An invitation ends after seven days, up to ten can be open at a time, and the owner can take one back. After a no, that owner can ask them again seven days later. Admins and library-only accounts can't be in a home, which the owner is told at once.

Anything else in the way is told only to the person who was asked, and the invitation stays open while they sort it out:

- They are in another home. They leave that one first.
- They look after a home of their own. They give it to someone in it, or give everyone in it an account and take them out. Two homes are never merged.
- Their account asks for a second step.

A yes ends every other invitation they were sent or had sent. Handing a home over ends the ones its old owner had sent.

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

- What they could play through the home ends. Coast is theirs to track with, and playing from the server is an admin's to give. Their Jellyfin account stays, with every library closed and the limits they had, the age limit included, so an admin's yes opens libraries within those. If Jellyfin doesn't answer, nothing changes and the link still works.
- What the home owner had set stops counting: their PIN, the hours and what was switched off. The new interface stays if they had it.
- A profile an admin suspended cannot get an account.

## Library access for them

The person who gets the account is never asked about it and has no button for it. The home's owner decides when making the link: **Ask for library access**, off unless they turn it on. It asks for the libraries the profile has now, so it needs those and a Jellyfin account Coast made for the profile.

- Every admin who looks after people gets a note that says who asks and for whom, and answers under People, with those libraries or others. They can do that before the account exists: it is given the moment the person makes it. The owner hears the answer, not the person.
- An owner who is such an admin sees **Give library access** instead, and nobody is asked.
- Taking the link back takes the ask back too. A new link in place of one that still works keeps what was asked or answered, unless the switch is off.
- What is given stays within the limits they had, and the account stays a full one, not held to those libraries. If an admin later changes their access on their own page, an age limit makes it a library-only account, as it does for everyone.
- If an answer can't be carried out when the account is made, the account is there all the same and the ask is open again.

## Pictures

Everyone has a picture. New accounts and profiles get one from Coast's packs, and at each start so does anyone who has none. It can be replaced, not taken away.

## Going back to an older version

Migration 0128 only adds a column and an index, and 0136 only a table. An older version runs on them and knows nothing of open offers and invitations, which then simply end.
