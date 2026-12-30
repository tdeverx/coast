# Which clues belong in a Coast match?

Start with a person and a decision. A viewer might open a film for a beloved performer's cameo, love its soundtrack, dislike the plot and never rewatch it. These are compatible observations. Feeding them all in as four votes for enjoying the film would destroy that information.

This catalogue covers films, shows, books, comics, games and music. The examples describe invented histories. They are test cases for general relationships, never rules about a particular artist, studio, genre or group of people.

## Where to look

| Connections | What the evidence covers |
| --- | --- |
| [001–018](#1-what-the-person-actually-said) | [Ratings and stated preferences](../../taste-match.md), [direction tests](../2026-12-30-taste-results/directions.md) and [weak refusals](../../../src/lib/social/taste-v2.ts) |
| [019–040](#2-meaning-themes-and-combinations) | [Known subject mappings](../../../src/lib/social/taste-topics.ts), [learned exceptions](../2026-12-30-taste-results/combinations.md) and the [similar titles experiment](https://github.com/tdeverx/coast/pull/166) |
| [041–064](#3-makers-collaborators-and-performers) | [The same team together and apart, and the role of a liked or loved actor](joint.md) |
| [065–088](#4-collections-adaptations-and-changes-over-time) | [Past entries, changed credits, audience movement and the next choice](design.md) |
| [089–120](#5-choosing-catching-up-stopping-and-returning) | [Individual and widespread delays](../2026-12-30-taste-backlogs), [drops and pauses](joint.md) and [release opportunities](../../../src/lib/recommendations/watch-habits.server.ts) |
| [121–136](#6-what-can-transfer-across-media) | [When a new medium can borrow a subject](../2026-12-30-taste-results/transfer.md) |
| [137–160](#7-reading-playing-and-listening-on-their-own-terms) | [Features by medium](../../../src/lib/social/taste-v2.ts) and [supported combinations](../../../src/lib/social/taste-feedback.ts) |
| [161–180](#8-friends-audience-and-confidence) | [Friendship and prior agreement](../2026-12-30-taste-results/friends.md) and [audience corrections](../../../src/lib/social/taste-selected-audience.ts) |
| [181–192](#9-decisions-that-deserve-separate-measurements) | [Different outcomes](../2026-12-30-taste-outcomes), [actual rows](../2026-12-30-taste-results/rows.md) and [missed favourites](../2026-12-30-taste-results/screen-risk.csv) |

## How to read the catalogue

- **Used** means a route in this branch uses the named evidence. The scope matters. An exclusion can change the row without changing the rating model.
- **Trial** means a comparison has been run on fictional data, sometimes as part of a group of related inputs. It includes experiments that lost. The examples illustrate the relationships tested. A trial alone cannot activate an input.
- **Candidate** means an identifiable comparison worth testing with existing records if enough examples exist. It has no new effect on a card.
- **Needs data** means the link requires a reliable field, permission, historical snapshot or event sequence that the current training inputs cannot guarantee. Absence is unknown.
- **Guard** identifies a boundary on interpretation or use. These are criteria for any future fit. A guard in this document does not claim every existing data source already enforces it.

The **question** column separates predicted enjoyment, a possible favourite, an explicit negative, initial interest, continuation, deliberate return, certainty, and which titles can be suggested. They are internal questions for evaluation. There is one visible match. A high match does not state a calibrated probability.

The most useful comparison is often **what happens when one thing changes and the others stay similar**. Compare a pair with each person working separately, a stopped show with other shows active that month, and a sequel with its predecessors before allocating credit. Count independent families. Save the counterexamples as carefully as the hits. Don't infer a reason, a sensitive personal attribute or someone's life circumstances from a correlation.

## 1. What the person actually said

| ID | Connection to check | Question | Evidence that limits it | State |
| --- | --- | --- | --- | --- |
| 001 | High stars for a title and the traits it shares with others | Enjoy | One endorsement belongs to that work first. Traits need other examples. | Used |
| 002 | A strong low rating and a recurring feature | Dislike | Several independent low ratings matter more than one disappointing sequel. | Used |
| 003 | A rating near the middle of the scale | Certainty | Repeated middling ratings can signal indifference. No rating has a different meaning. | Used |
| 004 | A like or love added to an already high match | Enjoy | Preserve the stronger existing prediction. A positive statement can run out of room. | Used |
| 005 | A dislike or hate added to an already low match | Dislike | The edit must never raise the score, including with overlapping exceptions. | Used |
| 006 | A love versus a like for the same trait | Favourite | Confirmation strengthens the prior. Repeated contrary ratings limit the learned effect. | Used |
| 007 | A genre someone hates paired with a studio they repeatedly love | Enjoy | Count the studio's work inside that genre. Look at other makers there too. | Used |
| 008 | A broad like paired with a disliked director | Dislike | An exception can cancel the wide preference. It cannot reverse the sign of the original edit. | Used |
| 009 | A strong dislike versus a hard exclusion | Suggest | A hate can suppress suggestions. Keep search and library access independent. | Used |
| 010 | “Not interested” followed by similar titles | Dislike | The rejected work is excluded. Learn one weak label for its canonical work. | Used |
| 011 | A refusal on a work already rated or explicitly favourited | Enjoy | Trust the direct opinion over the weak training label. | Used |
| 012 | Refusal undone or a statement removed | Certainty | Withdraw the evidence and invalidate the affected person's result. | Used |
| 013 | “Still true?” after contradictory experiences with different makers | Certainty | Do not rewrite a declared opinion silently. | Used |
| 014 | Ratings that repeat what a statement already explained | Enjoy | Estimate what was left unexplained. Avoid paying twice for one preference. | Used |
| 015 | A favourite mark without a star rating | Favourite | It supplies positive personal evidence. It does not create a five-star rating. | Used |
| 016 | How often the viewer uses each part of the scale | Certainty | Learn the scale from prior predictions. Someone who mostly rates favourites is a selected sample. | Used |
| 017 | A once-loved title deliberately rated lower after revisiting it | Enjoy | Distinguish a genuine new opinion from an import correcting a date or scale. | Needs data |
| 018 | A high-confidence recommendation followed by a strong dislike | Dislike | Check similar past surprises before generalising. Correct for which titles were actually shown. | Needs data |

## 2. Meaning, themes and combinations

| ID | Connection to check | Question | Evidence that limits it | State |
| --- | --- | --- | --- | --- |
| 019 | Spelling differences such as Sci-Fi and Science Fiction | Enjoy | Match a known alias to the same topic. Similar spelling alone is insufficient. | Used |
| 020 | A catalogue's subject versus another provider's theme | Enjoy | Use known mappings for statements. Deduplicate repeated names on one title. | Used |
| 021 | A compound label such as romantic comedy | Enjoy | It can supply both parent subjects. Keep their individual effects testable. | Used |
| 022 | A niche label that has no curated alias | Enjoy | A repeated exact tag can teach a combination without a hard-coded rule for it. | Used |
| 023 | Romance generally avoided, queer romance loved | Favourite | Test the intersection against other romances and other stories with the theme. Never infer anyone's identity. | Used |
| 024 | Anime rarely liked except one animation studio | Favourite | Repeated independent families can identify the exception. A run of sequels is weak evidence. | Used |
| 025 | A favourite genre that works only with a particular performer | Enjoy | Use stable cast IDs. One hit with a long credit list is insufficient. | Used |
| 026 | Two modest subjects that work especially well together | Favourite | Demand evidence inside the pair and outside it. Test chance coincidences across the groups searched. | Used |
| 027 | Two labels always attached to the same works | Certainty | They cannot identify which feature mattered. Do not multiply the confidence. | Guard |
| 028 | Hopeful survival versus bleak survival | Enjoy | Compare mood within the same subject. A setting rarely identifies tone. | Trial |
| 029 | A viewer loves time loops but is neutral on other time travel | Enjoy | Preserve the specific motif as well as the broad topic when the provider distinguishes it. | Candidate |
| 030 | Horror with atmosphere versus horror with graphic violence | Dislike | Compare similar horror stories. A certification alone cannot establish the type of fear. | Candidate |
| 031 | Speculative fiction with political conflict versus space exploration | Enjoy | Look for separate histories with each topic and both together. | Candidate |
| 032 | A romance as the central plot versus a side story | Enjoy | Keyword presence does not measure prominence. | Needs data |
| 033 | A mystery with a fair solution versus an ambiguous ending | Enjoy | Require reliable spoiler-safe structural metadata. Never reveal the ending in a reason. | Needs data |
| 034 | The same subject in a documentary and a fictional drama | Start | Curiosity about the subject may travel even if the preferred storytelling mode changes. | Candidate |
| 035 | A single theme with different levels of humour | Enjoy | Test the combination of theme and tone against the viewer's wider comedy record. | Candidate |
| 036 | Similar synopses with a different creative team | Enjoy | Use only verified text for the current work. Shared plot alone cannot settle the match. | Used |
| 037 | Several independent rated seeds point to a similar title | Enjoy | Compare against random neighbours. The uncertainty in the result includes no change. | Trial |
| 038 | A shared tag that appears almost everywhere | Certainty | Check prevalence in the accessible catalogue. Frequent exposure alone tells little. | Used |
| 039 | Separate provider IDs for one work | Certainty | Resolve the canonical work first. Two imports of one rating are one opinion. | Used |
| 040 | A similar-sounding word, person or title | Certainty | No fuzzy merge. A song, a game and a film can share a name and little else. | Guard |

## 3. Makers, collaborators and performers

| ID | Connection to check | Question | Evidence that limits it | State |
| --- | --- | --- | --- | --- |
| 041 | A recurring director who succeeds across genres | Enjoy | Compare the same director with the genre's other directors. | Used |
| 042 | The exact same show creators across unrelated stories | Enjoy | Compare independent series with verified lead credits. Separate reboots and spin-offs. | Used |
| 043 | A writer and director together outperform either working alone | Favourite | Compare both, each alone and neither. A pair that never works apart supports only a joint inference. | Trial |
| 044 | Two co-writers versus a single credited author | Enjoy | Multiple credited writers do not guarantee they collaborated on the same episode or draft. | Needs data |
| 045 | A creator directing versus only producing | Enjoy | A production credit cannot stand in for authorship. Verify the role on each work. | Candidate |
| 046 | A writer working with a particular performer | Enjoy | Check the writer alone, the actor alone and another actor in a similar part. | Candidate |
| 047 | Director and cinematographer together | Enjoy | Compare their work with other collaborators before assigning a visual preference. | Candidate |
| 048 | Composer and director as a pair | Enjoy | A favourite soundtrack or streaming the album is separate evidence. | Candidate |
| 049 | Director and editor as a pair | Enjoy | Need reliable editing roles and independent films with each person. | Needs data |
| 050 | A recurring ensemble outside one franchise | Favourite | A sequel with the same cast is weak evidence about the group outside that story. | Candidate |
| 051 | A loved actor draws attention in a genre usually avoided | Start | Measure the choice to try it separately from liking the whole work. | Trial |
| 052 | Liking a performer primarily in a lead role | Start | Billing rank alone is an unreliable measure of screen time. | Trial |
| 053 | Loving a performer enough to seek out a cameo | Start | A small role may attract interest without lifting the rating. Need reliable role size and an explicit preference. | Trial |
| 054 | A guest appearance confined to one episode | Start | Credit only the episode that featured them. Avoid disclosing future appearances. | Needs data |
| 055 | Voice work versus live action for the same performer | Enjoy | Require a verified role and language track. An available dub may never have been heard. | Needs data |
| 056 | Actor as hero, villain or comic support | Enjoy | Plot tags belong to the story. Require character-level evidence for the role. | Needs data |
| 057 | A performer directing or writing their own work | Enjoy | Distinguish work in each role and never multiply one film into several rating votes. | Candidate |
| 058 | The same actor paired repeatedly with one co-star | Enjoy | Distinguish an ensemble preference from following one actor who happens to recur. | Candidate |
| 059 | A studio that succeeds across several different teams | Enjoy | Hold out a whole family. A distributor's name need not identify the production team. | Used |
| 060 | A network versus the studio it regularly commissions | Certainty | Split their effect only when there are examples made or commissioned elsewhere. | Candidate |
| 061 | A studio after a leadership or ownership change | Certainty | Prefer observed changes in credits and results. A corporate event cannot establish taste. | Needs data |
| 062 | A long-running creator's early and late periods | Enjoy | Learn a change from a sequence of ratings with overlap. Release decade alone is a poor substitute. | Candidate |
| 063 | A famous name with many uncredited appearances | Certainty | Record unknown coverage. Missing from a short cast list does not prove absence. | Guard |
| 064 | Different people with identical names | Certainty | Join across sources only with a verified mapping. Never invent a collaboration from names. | Guard |

## 4. Collections, adaptations and changes over time

| ID | Connection to check | Question | Evidence that limits it | State |
| --- | --- | --- | --- | --- |
| 065 | High ratings for the first two entries in a collection | Start | Strong evidence for this world. One family alone cannot establish a general theme. | Trial |
| 066 | A poor sequel after a favourite | Enjoy | Retain the low rating for the entry and the earlier enthusiasm for the series. Check more instalments when available. | Trial |
| 067 | A sequel with a new writer, director or studio | Certainty | Compare other work by both teams. A change is context, never proof of blame. | Trial |
| 068 | A later entry with the original team back | Start | Compare recoveries after a return with changes that did not reverse. | Trial |
| 069 | Successive ratings decline with the same team | Continue | Fatigue with the franchise can coexist with loving the genre elsewhere. | Candidate |
| 070 | Spin-off follows a character the viewer particularly liked | Start | Need evidence about the character, independent of attachment to the main series. | Needs data |
| 071 | An anthology changes story and cast each season | Enjoy | Separate seasonal response from the series umbrella when the credits support it. | Candidate |
| 072 | A remake against an earlier version | Enjoy | Compare the shared premise with each treatment. The same title is insufficient. | Needs data |
| 073 | Familiar world with different tone or audience | Enjoy | Test the new combination against the franchise's previous high rating. | Candidate |
| 074 | A book the viewer loved adapted for the screen | Start | Require a verified source relationship. Test individual transfer across earlier adaptations. | Trial |
| 075 | A show leading the viewer to the source novel or comic | Start | Direction matters. Liking adaptations may not predict reading the source. | Candidate |
| 076 | A favourite story moved to a game | Start | Interest in the world can survive a change of medium even when the game mechanics do not suit. | Needs data |
| 077 | A franchise storyline versus an unrelated story with the same theme | Enjoy | Test the theme on withheld families. Avoid treating five instalments as five independent hits. | Used |
| 078 | Rewatching earlier entries but skipping recent entries | Return | Check that the newer entries were released and accessible. | Candidate |
| 079 | A showrunner leaves between seasons | Continue | Need effective dates and episode coverage. Series-level credits cannot locate a departure. | Needs data |
| 080 | A writer or director changes before a drop, pause or delay | Enjoy | Use the last reached episodes and who actually worked on them. Later credits cannot explain an earlier decision. | Trial |
| 081 | A lead leaves before a viewer stops | Enjoy | Separate the actor from the character when the mapping supports it. | Trial |
| 082 | A production studio changes part way through | Enjoy | Verify the production change. A change of streaming service can mean loss of access. | Trial |
| 083 | A personal rating drops concurrently with public reception | Certainty | Time-align like-for-like votes with enough prior reviews. Discount the inference about broader taste. | Trial |
| 084 | A viewer keeps loving work after a popular backlash | Favourite | Learn their previous disagreement. The crowd can be wrong for this person. | Candidate |
| 085 | Older seasons have more votes than a newly released episode | Certainty | Compare equivalent release ages and account for vote count, source and scale. | Needs data |
| 086 | A public score dip shared by all episodes released that day | Certainty | Allow for source revisions and common events before concluding a specific episode changed. | Needs data |
| 087 | A stable team and audience alongside a repeated personal decline | Continue | Rule out access and a wider interruption. A single exit remains ambiguous. | Candidate |
| 088 | A viewer who stops at a natural ending | Continue | Check if the next season was a new arc or optional special. | Needs data |

## 5. Choosing, catching up, stopping and returning

| ID | Connection to check | Question | Evidence that limits it | State |
| --- | --- | --- | --- | --- |
| 089 | A verified first watch or play | Start | Evidence of choice. Enjoyment still needs corroboration. | Used |
| 090 | An explicit drop after starting | Continue | A stronger decision than a delay. Respect a high rating that says the person enjoyed part of it. | Used |
| 091 | A pause with the intention to resume | Continue | Do not count paused episodes as an overdue backlog. | Used |
| 092 | A series slipping behind after reliable weekly viewing | Continue | Compare the delay with the person's usual cadence and eligible episode dates. | Used |
| 093 | How many other active shows fell behind in that same window | Certainty | Exclude the target family. A widespread slowdown weakens a title-specific inference. | Trial |
| 094 | One show slips while other ongoing shows stay current | Continue | Require enough genuinely comparable shows and exclude pauses. | Trial |
| 095 | All shows are current except a run of longer episodes | Start | Check whether short shows stayed current too. An extra hour is a different commitment. | Candidate |
| 096 | Tracking goes silent for several series together | Certainty | A gap in observation must never become a wave of negative votes. | Trial |
| 097 | A series goes on hiatus while others release new episodes | Certainty | Without an opportunity to watch, there is no new delay. | Used |
| 098 | A new season arrives in a single batch | Certainty | Count one opportunity for that series in a cross-series comparison. Avoid multiplying a backlog by release size. | Candidate |
| 099 | An episode becomes available locally after its air date | Certainty | A known later availability time can move the start of the delay. Unknown access remains uncertain. | Used |
| 100 | A viewer pauses many series but continues watching movies | Start | A change in time commitment can be specific to a format. Avoid inventing a personal cause. | Candidate |
| 101 | A broad slowdown followed by a catch-up across the same shows | Return | Use later catch-up only as an outcome for testing the earlier interpretation. | Candidate |
| 102 | An isolated pause followed by a return exactly when a performer returns | Return | Verify both dates. A promotion or release gap could also explain the return. | Needs data |
| 103 | A drop paired with a low rating and several prior missed episodes | Dislike | Treat these as related observations of one decision. Avoid three independent penalties. | Candidate |
| 104 | Finishing despite a poor rating | Enjoy | Completion and dislike can coexist. Respect the direct opinion. | Used |
| 105 | A highly rated show left unfinished | Continue | Distinguish enjoying the early part from willingness to continue. | Used |
| 106 | Starting the next episode immediately | Continue | Autoplay can imitate intent. Prompt starts alone are weak. | Candidate |
| 107 | Several voluntary multi-episode sessions | Start | Repeated sessions support interest. One imported batch is unreliable. | Used |
| 108 | Returning to a whole series versus replaying one scene | Return | A single episode is too little evidence to declare a series a comfort favourite. | Used |
| 109 | Revisiting a three-star favourite over years | Return | A routine choice can matter even if the rating is unchanged. | Used |
| 110 | A rewatch prompted by an upcoming instalment | Start | A run through a collection may be preparation. The anticipation is specific to the collection. | Candidate |
| 111 | A watchlist entry that stays unplayed | Start | Queuing shows intent. A long wait does not establish dislike. | Guard |
| 112 | Finishing a limited series versus keeping up with an open-ended one | Continue | Compare similar demands and release schedules before assigning a length preference. | Candidate |
| 113 | A favourite repeatedly chosen despite many alternatives | Return | Require reliable opportunity counts. One default item in a small library is weak evidence. | Candidate |
| 114 | A repeated drop near changes in several unrelated series | Continue | Require separate shows, consistent timing and evidence that the person was still watching elsewhere. | Needs data |
| 115 | Playback interrupted by errors, buffering or unavailable subtitles | Certainty | A technical failure is an observation problem. Avoid collecting detailed device activity to interpret it. | Needs data |
| 116 | A group session versus a self-selected solo watch | Start | Attendance alone cannot identify who selected the title or enjoyed it. | Candidate |
| 117 | Returning days later versus resuming after an accidental stop | Return | Use trustworthy session boundaries and completed prior plays. | Candidate |
| 118 | A dated play versus a mass import marked on release day | Certainty | Exclude unknown play times from pace and binge evidence. | Used |
| 119 | Someone starts many shows but finishes few | Continue | Compare with their own completion pattern across similar commitments. | Candidate |
| 120 | They are quieter than usual across every medium | Certainty | At most reduce confidence in inactivity. Do not label their circumstances or infer events in their life. | Guard |

## 6. What can transfer across media

| ID | Connection to check | Question | Evidence that limits it | State |
| --- | --- | --- | --- | --- |
| 121 | A stated love of science fiction reaches films, shows, games and books | Enjoy | Match exact, curated subject aliases. A medium with direct evidence can learn its own strength. | Used |
| 122 | An unusually frequent favourite subject in two media and an empty third | Enjoy | Require independent rated families in both. A conflicting source can veto borrowing. | Used |
| 123 | Borrow every above-average topic across formats | Enjoy | Even when book rows improve on average, a selective rater can lose a lot. | Trial |
| 124 | Import a disliked film topic into a completely new reading history | Dislike | Signed cross-media borrowing can suppress genuine favourites. Do not assume aversion travels. | Trial |
| 125 | A viewer who consistently likes time loops across films and games | Start | Check the person's history of this motif across media. Keep format-specific evidence separate. | Candidate |
| 126 | A viewer loves space on screen yet avoids it in books | Certainty | Direct reading evidence takes priority. Contradictions are valuable. | Candidate |
| 127 | Action as a story genre versus action as a game mechanic | Certainty | Match concept and role as well as text. Input style and story subject are different. | Guard |
| 128 | A book and its audiobook | Enjoy | Resolve the underlying work and distinguish narrator or production preferences. Do not count two editions twice. | Candidate |
| 129 | A film score and listening to its soundtrack | Start | Interest in the music need not establish an opinion about the film. | Needs data |
| 130 | An artist appears in both a film and its soundtrack | Start | Match a verified identity and role across providers. A shared display name is weak evidence. | Needs data |
| 131 | An author who writes an adaptation of their own source | Enjoy | Compare their adaptations with other adaptations. Respect distinct writing and directing roles. | Needs data |
| 132 | A comic's illustrator also designs a game's world | Start | Verify participation and role. A licence for the brand is insufficient. | Needs data |
| 133 | A novel, game and show inspired by the same historical event | Enjoy | Match the event explicitly. The preferred mode or perspective may differ. | Candidate |
| 134 | A story type common in only one provider's vocabulary | Certainty | Missing annotations in another source cannot teach a dislike. | Guard |
| 135 | A book subject names a location, period or real person | Certainty | Verify whether it describes a subject, setting, creator or language before linking. | Guard |
| 136 | Translated titles and pseudonyms | Certainty | Prefer stable IDs or reviewed authority mappings. Spelling variations cannot merge two people. | Guard |

## 7. Reading, playing and listening on their own terms

| ID | Connection to check | Question | Evidence that limits it | State |
| --- | --- | --- | --- | --- |
| 137 | A favourite author across different series | Enjoy | Use independent books. Ownership of a boxed set is weak evidence. | Used |
| 138 | An author in one genre versus their books in another | Enjoy | Test the intersection with the subject first. | Used |
| 139 | A narrator who makes otherwise unfamiliar books attractive | Start | Verify the specific recording listened to. A different edition can have another narrator. | Needs data |
| 140 | Translation by a particular translator | Enjoy | Need edition-specific credits and independent works. Separate source author and translated prose. | Needs data |
| 141 | Abridged, unabridged and full-cast recordings | Continue | Resolve the version and compare listening choices within similar material. | Needs data |
| 142 | A reader finishes novellas but repeatedly leaves long series unfinished | Continue | Normalise for length, time available and ongoing series. Page counts differ by edition. | Candidate |
| 143 | A comic writer with a particular illustrator | Favourite | Compare independent runs and the same creators with other collaborators. | Candidate |
| 144 | A creative switch within a comic's run | Continue | Require issue-level credits and the actual stopping point. | Needs data |
| 145 | Reading volumes versus their collected edition | Certainty | Resolve overlapping issues before counting independent starts and ratings. | Needs data |
| 146 | A familiar game mechanic in an unusual setting | Enjoy | Test the mechanic separately from the genre or licensed story. | Used |
| 147 | A kind of gameplay only enjoyed from a particular perspective | Enjoy | Compare other games with that mechanic and each perspective. A camera option may be optional. | Candidate |
| 148 | A favourite developer making a game in a new genre | Enjoy | A publisher can represent very different studios. Preserve the credited role. | Used |
| 149 | Solo versus co-operative play | Start | A game can support both. Capability fails to identify which mode someone used. | Needs data |
| 150 | Story mode completed but optional challenges ignored | Continue | Achievement completion may measure challenge seeking. Avoid treating it as satisfaction. | Needs data |
| 151 | Long playtime in a game designed for short sessions | Return | Compare with genre and session structure. Idle time or a running launcher can inflate totals. | Candidate |
| 152 | A return after a patch or expansion | Return | Separate new content, renewed access and improvements to the base game. | Needs data |
| 153 | An expansion or remaster of a favourite game | Start | Do not count ownership of several editions as independent enthusiasm for the genre. | Candidate |
| 154 | A favourite artist versus their collaborations | Enjoy | Credit a collaboration specifically when other work by the partners is available. | Candidate |
| 155 | The same songwriter or producer behind unrelated artists | Enjoy | Require a reliable role. A cover and the original share composition credits. | Candidate |
| 156 | A favourite track inside an otherwise poorly rated album | Favourite | Keep the track opinion separate from a whole-album preference. | Candidate |
| 157 | Returning to full albums versus repeating a few tracks | Return | A playlist or shuffle may repeatedly expose the same recording. | Candidate |
| 158 | Live, studio, remix and acoustic versions | Start | Resolve recording and composition before assigning credit to the artist or arrangement. | Needs data |
| 159 | An artist's change of style between releases | Enjoy | Compare how the listener responded to that style elsewhere. | Candidate |
| 160 | A song heard passively versus deliberately replayed | Return | A play event alone is ambiguous. Do not infer listening circumstances without a reliable event. | Needs data |

## 8. Friends, audience and confidence

| ID | Connection to check | Question | Evidence that limits it | State |
| --- | --- | --- | --- | --- |
| 161 | A friend with consistent past agreement loves a low-scored title | Favourite | Require visible prior predictions that actually helped. Keep this separate from the private profile. | Trial |
| 162 | The same friend hates a predicted hit | Dislike | Verify agreement on low ratings too. A false warning can hide a favourite. | Trial |
| 163 | A friend is reliable only for certain genres | Enjoy | Test the local record separately. A well-supported local disagreement can veto broad similarity. | Trial |
| 164 | A friend watches something without rating it | Start | Watching is weak evidence of enjoyment. Separate watch and rating histories. | Candidate |
| 165 | A high overall agreement driven by shared popular favourites | Certainty | Compare against a constant peer and the viewer's own prediction. Shared neutrality adds little. | Candidate |
| 166 | A consistently opposite friend | Certainty | Ignore a bad predictor. Never automatically invert a person's taste. | Trial |
| 167 | Several friends recommend the same thing | Start | One shared viewing or conversation can explain the cluster. Correlated people are not independent samples. | Candidate |
| 168 | Friends whose preferences diverged recently | Certainty | Compare earlier and later periods using only information available before each forecast. | Candidate |
| 169 | A large public audience dislikes a title the viewer might like | Dislike | Use the existing personal agreement check and sufficient vote support before a correction. | Used |
| 170 | A new release with a small number of extreme votes | Certainty | Shrink toward neutral and avoid treating a small crowd as consensus. | Used |
| 171 | A title that sharply divides audiences | Certainty | A mean cannot reveal polarisation. Require a distribution with adequate sample size. | Needs data |
| 172 | Critics and viewers routinely disagree in a particular category | Enjoy | Need consistent, licensed, dated sources and evidence about which helps this viewer. | Needs data |
| 173 | The viewer loves overlooked work with a particular creative team | Favourite | Check the closest liked independent comparisons before imposing a broad penalty. | Used |
| 174 | Multiple features supplied by one provider import | Certainty | Count the independent observations behind the fields. | Guard |
| 175 | A favourite with very few examples | Certainty | Keep the signal strong when appropriate but qualify its support. Preserve the possibility of no score. | Used |
| 176 | Missing, old or contradictory metadata | Certainty | Avoid learning a new negative from a removed provider, partial import or bad match. | Guard |
| 177 | A friend withdraws consent or a relationship ends | Certainty | Recheck visibility before use. Remove contributions immediately, including derived rankings and reasons. | Guard |
| 178 | Members of the same household | Certainty | Shared access is not consent to train another person's model. Preserve managed profile limits. | Guard |
| 179 | A profile made private or a feature turned off | Certainty | Recheck the source as well as the target before borrowing evidence. | Guard |
| 180 | Comments, messages and private conversations about a title | Certainty | Do not mine private text, infer personal traits or use unearned spoilers to explain a match. | Guard |

## 9. Decisions that deserve separate measurements

| ID | Connection to check | Question | Evidence that limits it | State |
| --- | --- | --- | --- | --- |
| 181 | Whether a recommendation earns a first start | Start | Need an eligible exposure and time to act. A missing start alone has no negative meaning. | Trial |
| 182 | Whether a viewer would rate it four stars or more | Enjoy | Check missed likes separately from overall ordering. A large pool of easy pairs can mask failures. | Trial |
| 183 | Whether it could be a five-star favourite | Favourite | Track fives below 50 and at 80, plus the first twenty actual placements. | Trial |
| 184 | Whether it risks an active dislike | Dislike | A score threshold for avoiding one-star experiences need not maximise ordered pairs. | Trial |
| 185 | Whether someone continues after trying it | Continue | Only assess people with a next episode or chapter they could actually reach. | Trial |
| 186 | Whether someone deliberately chooses it again | Return | Check who had time to return. A recently released title has fewer opportunities. | Trial |
| 187 | A surprising title reaches someone outside their usual genre | Suggest | Check personal lift and favourites in the actual row. High raw scores alone are insufficient. | Candidate |
| 188 | Several predicted favourites from one franchise dominate a row | Suggest | Measure the value of another entry against the best unseen alternative. | Candidate |
| 189 | A lower match with little evidence versus a well-supported dislike | Certainty | Track them separately. Avoid blanket optimism that can crowd out better recommendations. | Trial |
| 190 | Predictions with very similar numbers and different confidence | Suggest | Check the effect of confidence after comparing candidates within a pool. | Used |
| 191 | A title chosen because it was easy to access | Start | Record availability as an opportunity. Keep it separate from enjoyment. | Guard |
| 192 | A row a viewer would see even with someone else's profile | Suggest | Compare against the other viewers on the exact same titles. This catches popularity masquerading as taste. | Trial |
