# Homes: asking someone in, handing one over, and leaving managed profiles behind

How someone with an account gets into a home, how a home changes hands, how a managed profile becomes an account, and what each of them keeps. Signing in itself is in [sign-in.md](sign-in.md).

Whoever an admin allows **Home profiles** turns it on for themselves, in the new interface under **Settings → Profile → Who’s watching**. **Your home** stands under it from then on.

A home belongs to one account. In it are **managed** profiles, which have no password and are looked after by the owner, and **linked** ones, which are accounts of their own. Nobody is in two homes.

## Asking someone with an account to join

There are two ways in for someone who has an account.

- **They sign in on the owner's device** and are in at once.
- **The owner asks a friend.** The friend gets a note, sees who lives there and says yes or no on their own Coast. Nobody is added without their yes, and saying yes asks who is there first ([proof](sign-in.md)), because the home's picker opens their account from then on. They can set a PIN while saying yes. An admin has to.

Only friends can be asked, so that asking doesn't tell anyone who has an account. An invitation ends after seven days, up to ten can be open at a time, and the owner can take one back. After a no, that owner can ask them again seven days later. Library-only accounts and whoever owns the server can't be in someone else's home, which the owner is told at once.

Anything else in the way is told only to the person who was asked, and the invitation stays open while they sort it out:

- They are in another home. They leave that one first.
- They look after a home of their own. They give it to someone in it, or give everyone in it an account and take them out. Two homes are never merged.
- Their account asks for a second step.

A yes ends every other invitation they were sent or had sent. Handing a home over ends the ones its old owner had sent.

## Admins in someone else's home

An admin can be in a home, and is asked for a PIN by its picker, always:

- They can't join without one, whichever way they come in, and can't turn it off while they are in. They can change it.
- Someone in a home who becomes an admin gets a note to set one. Until they do, the home can't open their account.
- Whoever owns the server can have a home, and can't be in someone else's. The server can't be handed to someone who is in one.

A PIN opens Coast, not Backstage. Coast treats an admin who came in that way as a member, on every page and in every answer of the server, until they confirm who they are ([sign-in](sign-in.md#confirm-its-you)). That goes for the owner of a home who opens their own profile with a PIN too. It ends when a profile is chosen again.

## Giving a home to someone else

The owner offers it on the page of someone in the home who has an account. That person gets a note and says yes or no. The offer ends after seven days, only one can be open at a time, and the owner can take it back. Offering and saying yes both ask who is there first ([proof](sign-in.md)); taking back and saying no do not, because nothing changes.

With a yes, in one database transaction:

- Everyone in the home moves to the new owner. A link that was handed out for a profile stops working.
- The old owner stays as a linked profile. Whoever owns the server, an admin without a PIN and anyone with a second step leave the home instead, because opening them from a picker would be a way around that. Both see it before they agree. Their account stays as it was.
- Managed profiles keep the libraries the new owner can share through their own Jellyfin connection to the same server. Both see before they agree how many each profile keeps.
- Devices the home was shared on have to sign in again: they were let in on the old owner's account.

The new owner must be allowed home profiles by an admin. Jellyfin is told after the transaction. If it is silent then, the answer names the profiles, and saving them again tells it once more. Until then Coast already keeps to the new limits.

## What a managed profile sees in new Coast

A managed profile uses the interface of the owner of its home. In new Coast it has For You with its progress, Movies, Shows, search, the page of each title, Your requests and its own settings. It can play and ask for titles.

The owner decides what else it has, with a switch each under **They can use** on the profile's page:

| Switch | What it opens | At first |
| --- | --- | --- |
| Later and likes | Keeping a title for later, what is said about those on For You, and liking | On |
| Ratings | Giving stars | On |
| Lists | Making lists, changing them and putting titles on them | On |
| Trailers | Trailers on cards, at the top of a page and on a title's page | On |
| Taste | Saying what they love and hate, "Not interested" and "Why this one" | On |
| Friends at home | Being friends with the people of its home, and seeing what they are on | On |
| Discover | Discover for movies and shows | Off |
| Music | Songs, albums and artists of its library, with their pages, queues and lyrics | Off |
| Reading | Books, comics and audiobooks of its library, and reading and hearing them | Off |

**Music** and **Reading** can only be switched on by an owner who has them themselves, and what the owner loses later the profile loses too. **The age limit doesn't hold songs, books or comics back**, and the switch says so. Neither do "Hide without an age" and the tags in Coast. Each opens every library of its kind that the owner sees in Jellyfin, on the server the profile's movies and shows come from, so the profile needs at least one library of those. A library Jellyfin calls mixed stays closed. Nothing outside the library is found or asked for. When allowed or blocked tags are set, Jellyfin holds the profile's account to those for songs and books as well.

A profile reads a book in Coast without getting downloads in Jellyfin: when its account can't download, Coast fetches the file with the server's key, right after checking that the profile may read it. Without such a key the profile's account needs **Downloads**.

Switching one off closes it and keeps what is in it, so it is there again when it is switched back on. Marking as watched, history, the collection, people, genres, comments, parties, sending titles and reporting a problem need an account.

**Friends at home** is only for the home: its owner, the linked accounts in it and the other managed profiles. One of them asks and the other accepts, in Friends. Nobody outside the home finds a managed profile, and it finds nobody outside. The owner sees it by the name it has at home, in their friends in the sidebar, which leads to its page. There is no party or comparison with it. It needs the owner to have friends switched on themselves. A profile sees that a friend is on something only when it may see that title. When it gets an account, they stay friends as any two accounts are.

Every managed profile has **a page of its own** in new Coast, at `/profile/{username}`, with the same layout as anyone's. It is for the profile itself, the owner of its home, and its friends at home. For everyone else, admins included, there is no such page.

- The page is read as the profile itself sees it, and then only has what the reader may see too. So its age limit, tags and libraries hold for whoever looks, and a sibling with stricter limits sees less.
- With Later switched off it has nothing that was liked or kept for later, with Ratings off no stars count or show, and its lists are only for the profile itself, with Lists on.
- It has no comments, reviews, history, comparison or parties. Another managed profile doesn't see the Progress row, since its parts can't be held to a second set of limits.
- The profile chooses the top of the page itself, from what it may see. Its name and picture are set where they always were.
- Outside the hours its home gave it Coast can't tell what it may see, so the page is closed until they begin again.
- A profile opens no page of an account, not even that of the owner.

The server holds every page and address to the limits of the profile, so a link leads no further than the interface does:

- In the library it sees what its home shares with it: the chosen libraries, up to its age limit, and the allowed or blocked tags.
- Outside the library a title is there only when its rating is known and within the age limit. One without a rating is there only when the profile doesn't hide unrated titles, and one Coast couldn't look up never is. Tags aren't known outside the library, so a profile with allowed or blocked tags finds and asks for nothing there.
- This counts everywhere, also in Discover, in Later and in lists. A list doesn't say that something in it is out of sight, and keeps it.
- Taste counts only what the profile may see: no genre, theme, studio or person is offered because of another title, and no reason names one. What the number of a match adds up from isn't told at all while something it was learned from is out of sight. What was rated or turned down before the limit changed is kept and says nothing until it is in sight again. Taste needs recommendations to be on for the owner of the home too.
- Any other title answers as if it didn't exist. A page or address that isn't open to managed profiles leads back to the library.

What it asks for waits for the owner of the home, see [Requests](behaviour.md#what-a-home-profile-asks-for). A home whose owner uses classic Coast keeps what it had: the library, and requests without this step.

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

Migration 0128 only adds a column and an index, and 0136 only a table. Migration 0151 only adds two columns and functions, and has `social_visible` count friends at home, but an older version doesn't know that a profile's request waits for the owner of its home, so answer those before going back. Migration 0156 only adds a column. An older version doesn't open admins from someone else's home, and doesn't ask for more than a PIN before Backstage when an admin opens their own profile. An older version runs on all of them and knows nothing of open offers and invitations, which then simply end.
