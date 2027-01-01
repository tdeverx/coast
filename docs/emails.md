# Emails people choose

Letters about signing in are described in [Signing in and security](sign-in.md). Everything here is on top of those, and every one is off until someone turns it on in Settings, Notifications, **By email**. It takes a mail server, `ORIGIN`, and an address the person confirmed. On a server without them the choice isn't shown.

## What there is

| Email | When |
| --- | --- |
| Parties | A friend asks you to a planned party. 1 hour before one you said yes to, or your own |
| New friends | Someone wants to be friends |
| Recommendations | Once a day from 17:00, all together |
| Catching up | A friend who watches the same show is 2 episodes behind you. Once per friend and season |
| Your requests | Approved, ready or declined. Answers that come together are one email |
| Kept for later | Once a day from 17:00, when something on your list can be played. Not for what you requested yourself |
| Your access | An admin answered what you asked for, or it ends in 7 days and in 1 day |
| Your services | One of your accounts signed you out |
| Homes | Someone asks you to join a home or hands you theirs |
| From whoever runs it | An admin wrote to everyone and chose to send it by email too |
| Automations | A message from one of your automations, or an email one sends you |
| People wait for you | Admins, once a day from 8:00, when somebody new waits for an answer |
| Something is broken | Admins, after 1 hour, and once more when it works again |

Admins only hear of the areas the owner left open to them. Hours are the ones of the person's own time zone.

## The newsletter

Every Friday at 16:00, or on the 1st at 9:00 about the month before. It has what they watched, everything new they can play, what leaves soon, new episodes of their shows, what friends gave at least 4 stars, something for a free evening, and what comes. A part with nothing in it is left out, and without any news none is sent. Nothing in it leads elsewhere for the rest. Mail apps cut off what is longer than about 100 KB, so of a very full month the last titles are only counted.

**Leaving soon** has the titles an automation asks about before it lets them go. Coast removes nothing by itself. **Keep it** opens the question in Activity.

## How it works

A round once a minute reads what Coast keeps anyway and puts down in `email_sends` what each person is told, never the words. The email is written when it goes out, from what they may see at that moment. What was settled by then, or turned off, isn't sent. What happened before an email was turned on, or more than two days ago, is never told.

When the mail server is away, Coast tries again after 1, 5, 15, 60 and 360 minutes and then lets it go. An address the server refuses doesn't hold up the others. The rows stay for 100 days so the same thing is told once.

Pictures travel inside the email. Mail apps load nothing from Coast, so nobody can tell whether an email was opened. Links only open a page, they never change anything. The way out that mail apps show beside the sender leads to the settings too.

An admin writes to everyone in Backstage, Server, **Write to everyone**, or with `POST /api/v1/notifications/broadcast` and `email: true` and up to nine titles in `picks`.

Not tried yet: a real mail app. The emails were looked at in Chromium.
