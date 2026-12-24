# Approved consumer cleanup

This is the consumer-pass record. For current approval and ownership, use the [UI register](UI-REGISTER.md). Button, Label, Field Item, Field, Segmented Control, Disclosure and Menu carry approval in the current inventory. Before still renders the captured originals. This does not ship a production build.

| area | inventory entries checked | decision |
| --- | --- | --- |
| Elements and foundations | Button, Label, Field Item, Avatar, Divider, Operation Progress, Glass Surface, Progressive Blur, Spacing, Typography, Motion | Keep the approved roots. Glass shows one unattended frame. Anchor is layout, expansion belongs to Field or Disclosure, and a divider is optional between groups. Rating lives under Field Item → Action group, with its specialized input behavior preserved. Progress and blur keep their own public entries. Avatar keeps artwork, fallback and presence semantics. |
| Forms and menus | Field, Segmented Control, Choice Group, Disclosure Row, Row Filter, Form Actions, Work Menu, Reaction Actions, Work Actions, Account Fields, Dialog | Keep selection, dismissal, permissions and form submission with their owners. Form Actions delegates its cancel button to the approved Button. Request watchlist and the two subtitle filter preferences use Field Item switches. Multi-select checkboxes stay checkboxes, not switches. Menu commands and disclosure chrome keep their menu or row semantics, not generic Button styles. |
| Navigation and status | Pagination, Playback Timeline, Toast, Empty State, Fact List, Metric Grid, Account Identity, Activity Header | Pagination and the plain retry/reset actions use approved Buttons. A seek timeline is not a Field range (media markers, seeking and progress are separate). Do not turn whole toast content or avatar/profile links into pills. Data text, identity and status keep their layout and live-region roles. |
| Artwork and media | Media Card, Detail Card, Identity Card, Party Card, Shelf, Media Hero, Media Page, Media Details, Media Detail Rows, Detail Overlay, Media Bar | Keep playback, artwork, hover sampling, media links, overflow, and party state in each owner. Existing Button, Label and Segment migrations stay in place. Do not replace a clickable card, custom player controls or a media play target with a generic link or form field. |
| Account and settings screens | Sidebar, Connection Card, Profile Picker, Profile Editor, profile identity, Friend Roster, Friends Panel, Integration Settings, Jobs Settings, member administration, Onboarding Services, browse pages | Browse menu trigger now uses the approved Button while retaining dialog semantics. Existing text/choice/toggle forms stay on the shared fields. Sidebar layout, invitation and provider interactions, profile editing and friend rows keep their custom navigation and workflow logic. No blanket class migration. |

The **Old UI** page keeps the historic Glass variants and keeps the original Divider and links it to its own in-review entry; the Glass Surface keeps no built-in divider. It also points the legacy Inline Field to Field Item, not to the outer Glass container.

## Verified migration boundaries

- Pagination retains navigation links if supplied, the page callback, and disabled boundaries.
- Form Actions retains the cancel label, disabled state and action order.
- The header trigger retains its existing dialog ID, open state and click action.
- The request/watchlist and subtitle switches preserve their existing boolean bindings.
- Onboarding, grouped validation and native selects remain in the existing cross-browser inventory suite. No production checkout source, commits or deployments were changed.
