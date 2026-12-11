# Game cast and cross-medium credits — parked

Parked at the user's request on 11 December 2026. The current gaming build excludes game cast/crew rows, Wikidata enrichment, QID person routes and the associated new schema/migration. Existing movie/show credits and the media-type segments remain. Other game metadata, fictional characters, related games, artwork and Steam reviews remain in scope.

## Source investigation

- IGDB's [public v4 API](https://api-docs.igdb.com/) does not expose the website's cast/people data. The old v3 people/credits endpoints are not evidence of v4 support. The website lists actors, roles and language sections, but a supported API and reliable external person identifiers remain unresolved.
- GitHub issue searches on 11 December found no matching cast/credits request in `twitchtv/igdb-api-node`, `twitchtv/igdb-api-python` or `twitchtv/igdb-contribution-guidelines`; broader `org:twitchtv igdb cast/credits` searches also returned none. This does not establish that no request exists elsewhere.
- The [IGDB feedback board](https://twitch.uservoice.com/forums/929953-igdb?filter=top&page=5) lists **STAFF/CAST/CREDITS section like IMDB** with six votes and no displayed comments when checked. It concerns credits presentation/contribution, rather than a confirmed v4 endpoint commitment.
- [Adding credits without youtube link](https://twitch.uservoice.com/forums/929953-igdb/suggestions/44172942-adding-credits-without-youtube-link) is marked Deferred. IGDB's response says revisiting its old end-credits feature is not planned in the short term. This is not a promise to expose cast through the API.
- Exact game IDs can bridge IGDB → Wikidata → IMDb, but Wikidata's person/voice-credit coverage was sparse. Do not infer a game's credits from franchise-wide character statements.
- For The Witcher 3 (`IGDB 1942`, `IMDb tt2993508`), the public IMDb principals dataset yielded 12 character credits across 10 distinct cast people. Nine of those had independently verified IMDb links on TMDB; one was unconfirmed. These counts describe the principals dataset, not the complete cast.
- An isolated IMDb website GraphQL experiment returned 347 distinct cast people across 18 pages. The full set was not matched to TMDB. Its access/distribution conditions remain unresolved; do not ship that approach merely because anonymous requests succeeded. IMDb's [usage policy](https://help.imdb.com/article/imdb/general-information/can-i-use-imdb-data-in-my-software/G5JTRESSHJBBHTGX) and commercial API licensing need review before any integration.
- The unofficial Balloonerismm Worker failed its Witcher credits request with an upstream 403. Its exact public source was not located.
- RAWG's Witcher team page exposed 34 entries / 32 distinct creator URLs and no actor/voice entries. No reliable external person-ID bridge was verified; this was a public website check, not an authenticated RAWG API test.

## Isolated name-only test

Source: the 38 distinct names in the two Voice actors sections of [IGDB's Witcher 3 credits page](https://www.igdb.com/games/the-witcher-3-wild-hunt/credits). The source labels the second section Spanish; retain that as a source label rather than assuming it is correct. This is the website's visible cast, not the game's complete cast or the public IGDB API.

Each name was searched verbatim on TMDB's public people search, following all linked result pages and deduplicating by TMDB person ID. No portraits, roles, popularity thresholds, external IDs or known-for credits were used to filter candidates. Exact-name filtering only normalizes Unicode NFKC, case and whitespace. It does not remove accents, change punctuation or expand aliases. Public website search behavior is not verified as identical to the authenticated API.

| Search treatment | No candidates | One candidate | Multiple candidates |
| --- | ---: | ---: | ---: |
| All returned search results | 3 | 9 | 26 |
| Exact normalized display name | 7 | 17 | 14 |
| Exact name, English section only (19 people) | 1 | 8 | 10 |

All 38 lookups completed without an HTTP/parser error. A unique candidate is not a confirmed identity, and ambiguous results may include duplicate TMDB records as well as different people. The test measures candidate ambiguity and coverage, not matching accuracy.

Exact-name misses: Sarah Jane-Greene, Simone Benfica, Andrea Suhett, Julio Monjardim, Georgea Rodrigues, Reinaldo Simões and Carlos Gesteira. Julio returns **Júlio Monjardim** and Reinaldo returns **Reinaldo Guarany Simões**; those remain candidates requiring verification, not automatic matches. An unrelated fuzzy result for Andrea must not count as a match.

The [per-name results](2026-12-11-igdb-cast-name-test.json) retain exact-name candidate IDs, names, URLs, counts and page counts, plus the returned candidates for exact-name misses. Broad fuzzy hits for successful exact-name queries are omitted from the saved report.

## Title-scoped free IMDb dataset test

A follow-up isolated test uses the same 38 IGDB names and the official free `title.principals` / `name.basics` extracts fetched earlier on 11 December. Restrict principals to Witcher 3 (`tt2993508`) actor/actress rows, join primary names by `nconst`, compare names with the same Unicode/case/whitespace normalization, then deduplicate by IMDb person ID. Accept exactly one distinct ID; zero or multiple IDs means no match.

| Outcome | IGDB names |
| --- | ---: |
| Exactly one IMDb ID — accepted | 10 |
| No matching IMDb ID | 28 |
| More than one distinct IMDb ID — rejected | 0 |

The 24 cast rows collapse to 10 distinct people. Richard Hawley's six rows become one person with three character roles. Duplicating the input rows again leaves the candidate-ID sets unchanged. All ten principal cast names match uniquely; the remaining 28 visible IGDB names have no exact-name candidate in this title's free dataset entries. The dataset is a principal-cast subset, not the full cast, so missing candidates primarily expose a coverage limit rather than proving wrong IGDB names.

Nine accepted IMDb IDs already have independently verified exact IMDb links on TMDB person pages from the earlier same-day check. James Clyde matches IMDb uniquely, but his TMDB identity remains unconfirmed. This follow-up reuses those page-link checks; it does not claim an authenticated TMDB `/find` API test or verification of all 347 website cast people. See the [per-name dataset results](2026-12-11-imdb-free-dataset-name-test.json). No production matcher or credits integration was added.

## Twenty-game dataset test

The fixed sample covers 14 mainstream voiced games, three voiced indies, the original Final Fantasy VII, Minecraft and Stardew Valley. All 20 exact IGDB → Wikidata → IMDb chains were verified, and all corresponding IMDb title records are `videoGame`. The initial Last of Us franchise seed was rejected and replaced with the exact original-game IGDB identity; remakes were not substituted.

The complete free datasets were streamed once for the final sample, retaining only relevant records. Principal cast came from `title.principals`, names from `name.basics`, and title type/year from `title.basics`. All final scans reached EOF and all required person/title records were found. The 252 cast rows deduplicate into **171 game/person credits across 170 distinct people**.

| Game | IMDb people | Verified TMDB links |
| --- | ---: | ---: |
| The Witcher 3: Wild Hunt | 10 | 9 |
| Cyberpunk 2077 | 10 | 9 |
| Baldur's Gate 3 | 10 | 9 |
| Red Dead Redemption 2 | 10 | 9 |
| Grand Theft Auto V | 10 | 10 |
| The Last of Us (2013) | 10 | 10 |
| God of War (2018) | 10 | 10 |
| Horizon Zero Dawn | 10 | 8 |
| Detroit: Become Human | 10 | 9 |
| Mass Effect (2007) | 10 | 10 |
| Dragon Age: Origins | 10 | 10 |
| Final Fantasy VII (1997) | 0 | 0 |
| Final Fantasy X | 10 | 9 |
| Persona 5 | 10 | 10 |
| Elden Ring | 10 | 8 |
| Hades | 10 | 1 |
| Disco Elysium | 10 | 2 |
| Hollow Knight | 10 | 1 |
| Minecraft | 0 | 0 |
| Stardew Valley | 1 | 1 |

**135 / 171 game/person credits (78.9%)** have verified exact IMDb links on TMDB; that is **134 / 170 distinct people**. Thirty-six people remain unresolved and none produced multiple verified TMDB IDs in the bounded lookup. The 14 mainstream voiced games account for 130 / 140 verified links; the three voiced indies account for 4 / 30. This convenience sample does not establish catalogue-wide matching accuracy.

TMDB candidate IDs were obtained from exact Wikidata cross-references, then checked against the IMDb link on each public TMDB person page. For unresolved people, up to five first-page name-search candidates were inspected; acceptance always required the exact IMDb ID, never a name alone. **This is not an authenticated TMDB `/find` API test.** Unresolved does not mean absent from TMDB: missing cross-references, IMDb aliases or stale external links can prevent verification. All final lookups completed without transport/parser errors; earlier rate-limited discovery requests were kept separate.

A useful rejected conflict: Wikidata's Carla Tassara cross-reference leads to TMDB `1629940`, but that page links IMDb `nm2478830`, while the dataset credits `nm1421973`. The name agrees, but the ID rule rejects the match pending review. Separately, IMDb credits Suzie Steen in Stardew Valley without a character; that underlying game credit has not been independently verified. Matching a person's identity does not validate every source credit.

The free dataset supplies principal rather than complete cast: seventeen sampled games supplied ten distinct people, Stardew supplied one, and the original Final Fantasy VII and Minecraft supplied none. This is useful partial enrichment, especially for mainstream games, but the free data alone cannot provide comprehensive game credits. The [full results and verification evidence](2026-12-11-game-cast-20-games.json) preserve every accepted/unresolved identity. Credits remain parked; no cast implementation was restored.

## Background catalogue requirement

The user clarified during the 20-game test that enrichment should happen in background tasks for **all shared catalogue data**, not only credits: metadata, artwork, logos, media and provider identifiers. Page requests should read shared stored/cache results and schedule missing/stale enrichment separately, without waiting for provider work. Refreshes should be bounded and checkpointed, reuse people/assets across titles and users, and retain previous successful data through retries. Personal history, account state and permissions remain user scoped. This is a requirement for the future implementation, not a claim that every current provider path already follows it; the present cast work remains an isolated investigation.

## Revisit criteria

Find a permitted, maintained cast source with reliable coverage, explicit game identity, actor identity and role/language provenance. Measure any identity-matching proposal against verified positives and namesakes, retaining unresolved people rather than silently merging them. Name-only search is research only; no production matching was added. Revisit cross-medium filmography once that identity foundation is dependable.

## Approved partial implementation follow-up

After this investigation the user approved the stable-ID/free-dataset method despite its limited coverage. The current branch implements background game identity resolution, filtered principal/name imports, stored people/roles, and unique IMDb-to-TMDB matching. Detail requests read PostgreSQL; unresolved people retain an IMDb source link. The historical “parked” statements above describe the earlier decision, not the final branch. Comprehensive cast remains parked. Local checks cover dataset parsing, incomplete/corrupt scans, duplicate identities, TMDB transport, stored reads, edition fallback and gaming permission/scheduling. The dev Witcher preview uses the public verified identities recorded above; authenticated production matching has not been claimed as tested.
