# What a Coast taste match should mean

A viewer opens the card for a film they have never seen. Coast should answer **“Knowing what I enjoy, how good a match is this for me?”** It should be able to give a useful answer on a server with one user, using that person’s entire history, ratings and interactions plus descriptive information about the film. The same goal applies to shows. Validate those two first, then assess the other media on their own terms.

This is the product target for comparing methods. The [research record](audits/2026-11-23-taste-measurement/README.md) tracks what currently meets it, where it falls short, and which trade-offs we would accept.

Coast fits a personal model for each enabled medium in the Taste profiles job. Cards, the item dialog and the admin inspector share the same dynamic score. The profile Taste tab shows the preferences behind it. Friend comparisons fit the same kinds of affinities using only the history and ratings each person shares. Recommendation rows use the card’s learned match and confidence from the same publication. Provider suggestions, genre, author and series overlap, and tie-breaks still affect row order. What the viewer says also decides which genres have a row and which titles are left out. [Held-out evaluation](audits/2026-11-23-taste-v2/README.md) · [Friend comparisons](audits/2026-11-23-taste-v2/social.md) · [For You score distribution](audits/2026-11-23-taste-raw-start/browse-dispersion.md)

The new interface says why in About, at the foot of a title's page: `whySays` in `src/next/taste/words.ts` writes a sentence for up to three reasons on the side of the number and two against it, from the same `reasons` as the page behind the match. A match of 50% or more begins with what speaks for it, a lower one with what speaks against it. Each sentence gives the evidence: how many titles with it someone watched, read or played, how many of those to the end, what they gave them on average next to what they usually give, and the title they gave the most. An exception to something they said is named as one. Tags without a name of their own add up to "Other themes", which counts in the number and is only spoken of when there is nothing else.

The page of a studio, a network, a genre, a theme or someone says the same about its subject: `profile/taste/for?trait=` answers what the viewer said and what they gave everything that has it, and only to that viewer.

The movie and show scorer retains the calibrated personal estimate unless the viewer's other rated works support an adjustment. It compares verified creative teams, tests personal agreement with sufficiently supported TMDB ratings, and checks combinations of company, people, credits and story. For the last two rules the closest liked comparison limits the penalty. A comparison can cool a match towards 50 and never takes it below, so a title only counts as a dislike when the person's own fit says so. A tie keeps the personal estimate. An unseen title uses the full profile. A known title uses a model trained with its family held out, so its own rating cannot supply its prediction. [Creative teams](audits/2026-11-23-taste-raw-start/README.md) · [Personalised reception](audits/2026-11-23-taste-raw-start/positive-evidence.md) · [Similarity cap](audits/2026-11-23-taste-raw-start/margin.md) · [Highly rated titles](audits/2026-11-23-taste-raw-start/favourite-tail.md)

## Movies and shows: what a title is made of

The match of a movie or a show compares what titles are made of: genres, tags, cast, directors, writers, composers, studios and networks, series, year and audience score. Most of all it looks at how those go together. `taste-details.ts` does the comparing. `taste-details.server.ts` turns Coast's own details into what it reads, and someone's history into opinions.

- **Nothing is stored about single titles.** `assets/taste-details.bin` holds a list of words, what each word means next to the others, and how much each kind of detail tends to matter. There are no titles, no ids, no people and no ratings in it. A title nobody has ever heard of is compared the same way as a famous one.
- **Words, not labels.** A tag is read word by word, and words that turn up on the same kind of title lie close together. So "gay", "queer" and "lgbt" count as nearly the same, and so do "heist" and "robbery". A word it doesn't know still counts as a tag.
- **The same themes as everywhere else.** A tag also counts as the theme the [shared vocabulary](../src/lib/topics/words.ts) puts it under, and as the wider one above that. So a title tagged "trans woman" can join a combination with Queer. Both stay known by their own name too.
- **Tags from someone's own server.** Movies and shows bring their Jellyfin tags along, kept per server in `work_features`. `own-tags.ts` leaves out tags that only run a library: quality, source, who asked for it or may see it. A tag the title already has from TMDB counts once, by name or by theme. Own tags come first, and one that nobody else uses still counts as itself, so its ratings decide what it means. Tags also put a title on the pages of the themes they belong to. They never change who can see what. In reasons, a tag no theme has is only called "Other themes".
- **Together.** For every title someone rated, it works out what the two have in common: the same people, the same pair of genres, the same ideas in the same genres. Titles that share more at once count for more.
- **What goes in.** Everything someone rated, at full weight. An answer about a title counts half and a refusal a fifth, as in the personal fit. A publication keeps these opinions in `user_taste_match_models.evidence`. Movies are judged by movies and shows by shows, once there are fifteen opinions about that kind. Below that, up to 80 opinions about the other kind help out. They count for three tenths at first and fade to nothing at fifteen. The other kind's opinions that favour or reject a genre or tag are left out once more of someone's own go against that than along with it. A single own opinion is enough when it is the only one about that genre or tag. As many of both leave the help in. Only a kind that still gets this help is worked out again when the other one changes.
- **What comes out.** The stars this person would probably give, on the same scale as the match: 3 is 50, 4 is 80, 5 is 100. With fewer than five opinions the personal fit keeps the rest of the say.
- **A like never counts against something similar.** Four stars or more are read as at least what was to be expected of that person for that title.
- **Under 50 needs both.** A match goes below the middle only when the personal fit says so too and the details are clearly below it. Hiding something the viewer would like is the worse mistake.
- **Their own words stay on top.** A statement moves this match by as many points as it moves the personal one. A combination they proved to love keeps its match.
- **A title they watched or rated** is judged as if they had never said anything about it or its family. One they only answered about is judged without that answer. What they think of its family still counts there, as it does in the personal fit.

The personal fit still decides whether there is a match at all, how sure it is, and which reasons are shown. The difference between the two is its own line, "How its details go together".

`COAST_TASTE=personal` in the server's environment and a restart bring back the personal fit alone. Every match is worked out again once, either way. If the file is missing or damaged Coast logs it and does the same.

## The number on the card

- Show one personal match percentage. Around 50 means the evidence for and against enjoyment balances. Higher and lower scores should both be attainable. Reserve the extremes for unusually consistent evidence. A title with too little evidence for a personal judgment can have no score.
- A high score should identify something the viewer is likely to enjoy, even when it comes from a genre they rarely choose. A weak title can share an actor, studio or broad genre with several favourites. We need evidence that distinguishes them before confidently separating their scores.
- Preserve the distinction between **strength of preference** and **confidence in the prediction**. A person can love a director after two films while Coast has little evidence for predicting the third. A card breakdown should make this distinction understandable.
- Use “match” for now. Calling 80% an 80% *chance of liking a title* would require showing that the viewer actually likes about eight out of ten comparable predictions across future observations. A 3½-star rating may mean “I enjoyed it”. Evaluate that outcome separately from awarding four stars or finding a favourite. The card, personal breakdown and a fresh background calculation should agree when they use the same inputs and scoring mode.

## What goes into the profile

| Evidence | What Coast should learn |
| --- | --- |
| The viewer’s own ratings | Apply the rating to features of that title. A strong opinion carries more influence than a middling one. Several independent titles provide more support than one. Keep the absolute meaning of the stars across the viewer’s lifetime. A rating’s age alone gives no reason to lower its value. |
| What the viewer actually said | Five stars explicitly endorses that title. A preference for its director, genre or studio is an inference. Describe it as such. A trait the viewer says they love or dislike is a lasting preference, see [What the viewer says](#what-the-viewer-says). A one-off request such as “a less violent film tonight” would be something else. |
| Viewing and deliberate choices | A verified watch shows the viewer chose the title. Repeated voluntary returns, revisiting a series or collection, a positive reaction and explicit drops can reveal stronger preferences. Learn separately how well each signal predicts enjoyment. A convincing return pattern can carry real weight for someone who never rates. |
| Conflicting actions | Preserve both sides. A person can rewatch a three-star title or pause something they love. An explicit drop plus a poor rating is strong counterevidence. A pause, an unfinished ongoing show, a watchlist entry or falling behind has a different meaning. |
| Title characteristics | Start with genres and meaningful tags. Use verified cast, writers, directors, show creators, studios, networks and franchise identity when the viewer’s history supports them. Treat decade, certificate, language and country as supporting context. Let real predictive evidence by medium determine influence and uncertainty. |
| Combinations and exceptions | Keep evidence scoped. If the viewer regularly chooses Ghibli and enjoys its films, an unfamiliar Ghibli title can be a strong match even if they rarely choose other anime. Apply the same reasoning to directors, studios, subgenres and other combinations. Check whether the viewer experienced each feature independently before claiming to know which one mattered. |
| Missing data | An absent credit, unknown certificate or unrecorded viewing opportunity is an unknown. A title can be absent from history because the viewer never encountered it. Record confidence accordingly. |

Count a canonical movie or show once as an opinion. Keep independently meaningful episode, season or rewatch evidence attached to that work. Imports that describe the same watch must not manufacture enthusiasm. Preserve the distinction between a date-of-release mark and a known viewing session when interpreting prompt viewing or binges.

The core profile must work with nobody else’s ratings and with provider audience scores absent. A provider average is a separate optional input to test for incremental value. Any social comparison is a separately identifiable feature with its own permissions. A small private server needs the same personal scoring contract as a larger one.

## A first match in another medium

Before someone has any history in a medium, `taste-transfer.ts` can supply a cautious positive estimate from their other enabled media. Count one rating per family and look for unusually frequent four-star or better ratings on the same topic in at least two media. A medium with negative net evidence vetoes that topic. Use exact labels and the existing subject vocabulary. No fuzzy matches, friend evidence or borrowed negative ratings.

The estimate cannot exceed 75, and confidence cannot exceed 50. Statements can still adjust it. It never replaces an established profile or fills a deliberately withheld fold. A new publication with local history retires the estimate. Changes to category access or home restrictions invalidate it before the next refresh. See the [comparison of three ways to share topics](audits/2026-12-30-taste-results/transfer.md).

## People and role size

A single private `person:<TMDB ID>` answer covers acting, directing and creating a show. A director who also appears in one scene gets the director's full share once. Coast resolves an older `by:<name>` only for an unambiguous screen maker, with no same-named book or music credit. A read leaves the saved key alone. The next edit replaces it, and undo removes the original. When two identities share that name, the saved answer says “Choose a person”. It stays on file and carries no weight until its owner chooses an identity.

Every credited part can teach a preference. When deciding what to recommend, the first three movie credits have a full share. Later shares fall as three divided by one-based billing rank. A series uses the share of its episodes. Unknown or tiny parts have a tenth of a share. Only a share over half can undo a broader preference or hide a title. Direct likes and loves can bring even a cameo into a row. Known credits share influence according to part size. Alongside a lead, all the small parts together have at most the influence of the largest small part. A preference inferred from cast overlap alone starts weaker, in proportion to independent stories divided by that count plus two.

The personal fit keeps repeated actors when a history matures. Match batches discard catalogue frequencies for unrelated performers. The People grid and search stream credits in batches of 300 titles. A bounded catalogue cache holds names, numeric IDs and portraits. Each request checks the viewer's current title limits before looking up names. Neither the directory nor the shared catalogue holds a viewer's answers.

## What the viewer says

Someone can say outright that they love, like, dislike or hate a genre, a theme, a studio or a person. Coast keeps these statements private in `taste_statements`. Changing, confirming or removing one makes that person's fit due for a refresh. The last permitted match remains available with a short update message while the new fit is pending. When scheduled refreshes are enabled, the edit requests a new publication. [Training and replay results](audits/2026-12-30-taste-training/README.md) use made-up viewers only.

Equivalent spellings such as SciFi, Sci-Fi and Science Fiction count once. When the viewer has saved different answers under those names, the latest one determines the score. Confirmation, exceptions and offers to suggest less refer to that same saved answer. Each original stays editable. Removing the newest one leaves an earlier answer in effect if there is one.

The [shared vocabulary](../src/lib/topics/words.ts) keeps a narrower subject such as Queer romance under its own name. Titles with it also appear on both wider pages. A topic with `searchAs`, such as Gay or Lesbian under Queer, has its own page, and search offers the wider one. A declaration about the narrower subject never becomes a preference for either wider one.

### Rows on a genre or theme page

`GET /api/v1/topics/rows` cuts a page into its narrower topics and its combinations: Queer has Queer horror, Queer romance, Gay and Lesbian. [The rules](../src/lib/recommendations/topic-rows.ts) hold for every topic, without a list for any one of them. A title counts only where its topic is certain. A row needs three titles, leaves out what nearly the whole page has, and goes when most of its titles already stand in a smaller row. Two themes never make a row without a genre. What the viewer likes comes first, then the fullest. A topic with `searchAs` has rows only on the page it is found in. Any other page shows the wider one, so Horror has Queer horror and no Gay horror.

In search, the wider topic answers to the full names of what is in it. "gay" finds Queer. "friend" does not, although "gay friend" is one of its names.

[Resolve joined provider genres](../src/lib/topics.ts) using the title’s own tags. An uncertain half cannot exclude a title, produce a score or raise a match alone. It contributes weakly alongside a confirmed preference. The learner only gets confirmed halves. An editor’s literal joined label remains intact.

The [frozen comparison](audits/2026-12-30-shared-topics/README.md) found lower accuracy on books when all the learner’s provider identifiers were replaced. Ordinary features therefore keep their original identifiers. Shared names apply to statements, explanations, navigation and confirmed splits. An unknown tag can still contribute under Other themes. The one change to the published score format queues an ordinary refresh. Browsing a topic does not queue another.

- With fewer than 12 direct ratings for the medium in a fit, `taste-said.ts` uses what the viewer said to adjust the match at read time. A like or love can only raise a learned match. A dislike or hate can only lower it.
- With no prediction yet, a repeated favourite combination can supply the starting score. It is learned from independent rated families, even when there are no statements. Otherwise a statement starts at 50. A positive statement alone can never be the reason for a match below 50.
- Several preferences can overlap. A partial exception gives up the corresponding share of its influence, including its place in the strongest-first order. When ratings and another statement both contradict a broad preference, the stricter limit applies. This keeps a new like from making the result worse through a change in the ordering of the other preferences.
- From 12 ratings, `taste-feedback.ts` learns a coefficient for each statement from that medium's ratings. The statement supplies an initial estimate. The model learns how much evidence is already in the prediction and uses the remaining difference before calibration. The answer also keeps a direct pull of its own, half of it at 12 ratings and then 6 divided by the number of ratings, so the twelfth rating never makes an answer count for much less overnight. Cards and rows apply this once. The viewer's words still supply reasons and control exclusions.
- **Exceptions.** An exception can cancel the effect of a broader statement. The ratings themselves can establish a favourite combination, even before the person says anything about it. Someone who hates a genre but rates three separate films from one studio highly can still get a strong match for a fourth.
- **Repeated combinations.** Within a subject, each family has one vote, its mean rating. A narrower group needs at least two families, all at four stars or above, with at least two outside it averaging under three. The chance of drawing only liked families without replacement, multiplied by the number of candidate groups tried within the subject, must be at most 5%. Confidence depends on the number of independent families. If all examples share the same maker or performer, require 4½ or higher in every family and learn only the combination. Two inseparable subject labels do not qualify. The strongest matching combination contributes once, with one neutral vote for uncertainty.
- **Hate** keeps titles out of what Coast suggests, unless an exception holds. They stay in the library and in search.
- Contradictory ratings across three makers or more can make Coast ask “Still true?”. Confirmation gives the statement more weight. Coast never changes their answer by itself.
- **Match reasons.** Cards, About and Match use the same signed contributions. The scorer retains identity and support for each credit. The displayed change from an answer is allocated using the increments in the same order as scoring, after rounding and limits. An answer that moved nothing remains editable in the list and cannot lead the explanation. A pending refresh keeps a provisional number labelled as updating until the new batch arrives.
- **A title answer** is private. The canonical work contributes only one opinion. Stars take priority over an answer. A title without stars supplies half a rating's weight at one, two, four or five stars for Hate, Dislike, Like or Love. No answer counts towards the viewer's rating total. A new title answer trains other titles while its own prediction leaves out that answer and keeps the same comparison history.
- **Pin** organises the shelf. It contributes no evidence, confidence, candidate filter or ranking change for the viewer or friends. Shared provider seeds ignore pins too. A watchlist entry keeps the date of the real action when the viewer pins or unpins it. The stored favourite, order, sharing and sync still use the existing tracking records.
- **Not interested** removes a title from suggestions immediately. Its canonical work contributes one weak two-star observation at one fifth weight in the next fit. A rating takes priority. Refusals never increase the rating count or appear as example ratings. Undo removes that evidence on refresh.
- With statements alone and no ratings there is a match for every title they touch. Without either there is none.
- **Managed profiles** have all of this when the owner of their home gives it to them, and only titles they may see count for what is offered, matched and said. See `docs/homes.md`.

Cards that Coast picked for someone say one short reason once the match is 60% or more. A title's page says the match and that reason for every kind of media with a match, and pressing the match opens the same page as Manage → Match. It lists what speaks for the title and against it, and each line can be corrected there.

## Cases every candidate should face

| Case | Success looks like |
| --- | --- |
| New viewer with no usable evidence | Withhold the personal percentage. Begin learning as the viewer tracks or rates titles. |
| Two five-star science-fiction films | Learn a strong positive opinion about the shared evidence and report its limited breadth. Test an unseen close match and a title sharing only the broad genre. Neither film alone establishes a preference for every actor or tag it contains. |
| Two five-star ratings plus a middling or low rating | A middling rating should temper the inference less than a one-star rating. Check which specific features the counterexample shares before lowering unrelated affinities. |
| A long unrated history | Recognise distinct choices and deliberate returns. Evaluate the profile against the same viewer’s hidden opinions with every training rating removed. Show the coverage and the limits of predictions about dislike. |
| A strong exception inside a weak category | Keep strongly supported exceptions visible. Evaluate related and unrelated titles alongside them. A scarcity of watches can suggest selective viewing. Direct negative opinions provide stronger evidence about dislike. |
| Well-matched metadata on a film the viewer disliked | Count the false high, inspect the closest positive and negative precedents, and record whether the available details actually distinguish them. Two titles that look identical to the model set a limit on what reweighting can achieve. |
| An inaccurate or incomplete catalogue entry | Correcting tags or credits should change the next score that uses the updated facts. Deleting all comparable title information should allow the scorer to withhold the match. |

## How to decide whether a change is worthwhile

1. **Hide the whole target.** Withhold its rating, watch, repeats, child history and endorsements. Rebuild the personal profile, score the target, then reveal its feedback. Also hold out whole franchises. For time-based checks, use only opinions already available at prediction time and keep rating batches together. Today’s metadata can limit historical accuracy.
2. **Test the conditions the product serves.** Run with ratings, without ratings and with just a few. Remove provider opinions and all other users. Compare movies and shows separately. Test a familiar niche, adjacent titles and the rest of the catalogue. One viewer is sufficient to test that viewer’s profile. Other independent single-viewer replays can test generality without sharing anyone’s ratings between profiles.
3. **Measure preference and error.** Count how often liked titles outrank weak ones, how often favourites outrank middling titles, and how many genuine favourites and known dislikes land in the green band. Also report score coverage, abstentions, the actual counts in each band, and evidence available for the low end. Show whether the number works on individual cards as well as in an ordered list.
4. **Record the trade-off.** For each candidate record the hypothesis, matched baseline, winners, losers, denominators, uncertainty and concrete examples. A broader spread is useful when it separates tastes more faithfully. A gain confined to one medium can justify a medium-specific experiment. Consistently removing real favourites to eliminate a few false highs needs an explicit product decision.
5. **Keep an untouched check.** Repeated comparisons on the same history help diagnose errors. Preserve a prediction made before the viewer supplies new feedback to test whether an improvement generalises. Where evidence is sparse, record the result as inconclusive.

The background job can spend time understanding the full history. Item scoring compares that saved personal profile with the item’s current features. Choosing when to run the comparison is an engineering decision. First establish that the comparison predicts personal enjoyment. The refresh job scores all eligible shortlist candidates in batches of 300, including older releases. It stores the match, confidence, return tie-break and whether the fit already includes statements. The card reads current metadata, so a metadata edit can change a card before the next refresh.


## From a match to a recommendation

Within a row, each medium ranks its positive, current matches against one another. A title earns the larger of its ordinary bonus and its percentile times 30 points, scaled by confidence in both cases. Ties share one percentile. A lone candidate keeps the ordinary bonus. Neutral, missing, stale and below-neutral scores get no percentile bonus. The number on the card stays the same. Provider positions, the subject of a row and what the viewer has asked to hide still matter.

## Optional synopsis matching

Operators can encode movie and show descriptions offline for the story-and-credit comparison. The ordinary scorer works with the catalogue metadata already available. The export includes only descriptions that need encoding, and a changed description immediately makes its old vector ineligible. The web process never downloads weights or makes an inference request. A scheduled taste refresh picks up updated examples from the viewer's history.

Use the server's normal database environment for the two Bun commands. The encoder runs separately with Python 3.11+, NumPy and ONNX Runtime. Supply the pinned `onnx/model_qint8_arm64.onnx` and `vocab.txt` files. It verifies both checksums before encoding. The reference repository also lists the byte-identical signed int8 AVX512 files. Keep exported descriptions and vectors outside source control. [Pinned encoder files](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/tree/1110a243fdf4706b3f48f1d95db1a4f5529b4d41)

```sh
bun scripts/taste-synopses.ts export descriptions.ndjson
python3 scripts/encode_taste_synopses.py descriptions.ndjson model_qint8_arm64.onnx vocab.txt vectors.ndjson
bun scripts/taste-synopses.ts import vectors.ndjson
```
