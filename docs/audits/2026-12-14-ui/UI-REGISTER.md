# Coast UI register

Generated from the live review and migration definitions. [Open searchable register](register.html) · [New UI](index.html?view=inventory#Button) · [Old UI](migrations.html).

**Scope:** Local After inventory, not deployed. Before remains the baseline. Baseline commit: `06aea6a5ea2a28ddb2fd38376a861af30e9f4f93`.

**Read statuses separately:** Approved records a user decision, not deployment. In review is a visible preview, not approval. Reusable candidate is visible here and still needs a standalone review decision. Owner only stays with its listed feature. Reuse preserves an existing approved design through a shared API. Merge covers only the named appearance or public API after migration. Local keeps the implementation with its owner. Example groups a usage sample. Source links identify evidence, never files to delete.

## Current inventory (44 entries, 7 approved)

| Item | Layer | Status | Source and local implementation |
| --- | --- | --- | --- |
| [Button](index.html?view=inventory#Button) | elements | Approved | `src/lib/ui/components/Button.svelte`, `src/app.css`, `StrictButton.svelte`, `button-owned.css` |
| [Label](index.html?view=inventory#Label) | elements | Approved | `Label.svelte`, `ContentShimmer.svelte`, `label-scale.mjs` |
| [Avatar](index.html?view=inventory#Avatar) | elements | In review | `src/lib/ui/components/Avatar.svelte` |
| [Field Item](index.html?view=inventory#FieldItem) | elements | Approved | `src/lib/ui/components/Field.svelte`, `src/app.css`, `FieldItem.svelte`, `FieldItemRenderer.svelte`, `FieldControl.svelte`, `FieldChoiceCopy.svelte`, `FieldChoiceValue.svelte`, `FieldMenuBranch.svelte`, `FieldFeedback.svelte`, `FieldFileValue.svelte`, `FieldRangeValue.svelte`, `FieldToggle.svelte`, `FieldTemporalValue.svelte`, `FieldTimestampPair.svelte`, `PickerInput.svelte`, `FieldActionGroup.svelte`, `FieldGroupAction.svelte`, `field-note.css`, `field-feedback-policy.mjs`, `field-pointer-exit.ts`, `field-temporal.mjs` |
| [Progress](index.html?view=inventory#OperationProgress) | elements | In review | `src/lib/ui/components/OperationProgress.svelte`, `src/lib/auth/ui/ImportRow.svelte`, `src/lib/ui/components/ConnectionCard.svelte`, `src/routes/onboarding/+page.svelte` |
| [Glass surface](index.html?view=inventory#account.surface) | elements | In review | `src/lib/auth/ui/AuthSurface.svelte` |
| [Progressive Blur](index.html?view=inventory#ProgressiveBlur) | elements | In review | `src/lib/ui/components/ProgressiveBlur.svelte` |
| [Divider](index.html?view=inventory#editor.separator) | elements | In review | `src/lib/auth/ui/GlassSeparator.svelte` |
| [Field](index.html?view=inventory#Field) | components | Approved | `src/lib/ui/components/Field.svelte`, `src/app.css`, `Field.svelte`, `FieldFrame.svelte`, `FieldCompatibility.svelte`, `FieldPickerSurface.svelte`, `FieldResetActions.svelte`, `field-reveal.css` |
| [Segmented Control](index.html?view=inventory#SegmentedControl) | components | Approved | `src/lib/ui/components/SegmentedControl.svelte`, `src/lib/auth/ui/SegmentPanels.svelte`, `src/lib/ui/cards/editor/SettingsPanels.svelte`, `Segment.svelte` |
| [Disclosure row](index.html?view=inventory#editor.disclosure) | components | Approved | `src/lib/ui/cards/editor/PreviewDisclosure.svelte`, `Disclosure.svelte`, `DisclosureRow.svelte` |
| [Form Actions](index.html?view=inventory#FormActions) | components | In review | `src/lib/ui/components/FormActions.svelte` |
| [Pagination](index.html?view=inventory#Pagination) | components | In review | `src/lib/ui/components/Pagination.svelte` |
| [Playback Timeline](index.html?view=inventory#PlaybackTimeline) | components | In review | `src/lib/ui/components/PlaybackTimeline.svelte` |
| [Action groups](index.html?view=inventory#WorkActions) | components | In review | `src/lib/ui/components/WorkActions.svelte`, `src/lib/ui/components/ReactionActions.svelte` |
| [Menu](index.html?view=inventory#WorkMenu) | components | Approved | `src/lib/ui/components/WorkMenu.svelte`, `src/lib/ui/components/RowFilter.svelte`, `src/lib/ui/components/ChoiceGroup.svelte`, `src/lib/ui/components/RowStyleMenu.svelte`, `RowMenu.svelte`, `MenuFieldBranch.svelte`, `MenuFilterItems.svelte`, `RowArtworkItems.svelte`, `ChoiceGroup.svelte`, `row-facets.svelte.ts` |
| [Media Card](index.html?view=inventory#MediaCard) | components | In review | `src/lib/ui/components/MediaCard.svelte`, `src/lib/ui/cards/editor/CardLayoutEditor.svelte` |
| [Detail Card](index.html?view=inventory#DetailCard) | components | In review | `src/lib/ui/components/DetailCard.svelte` |
| [Identity Card](index.html?view=inventory#IdentityCard) | components | In review | `src/lib/ui/components/IdentityCard.svelte` |
| [Party Card](index.html?view=inventory#PartyCard) | components | In review | `src/lib/ui/components/PartyCard.svelte` |
| [Identity row](index.html?view=inventory#account.identity) | components | In review | `src/lib/auth/ui/AccountIdentity.svelte`, `src/lib/ui/components/ActivityHeader.svelte`, `IdentityRow.svelte` |
| [Account Fields](index.html?view=inventory#AccountFields) | components | In review | `src/lib/ui/components/AccountFields.svelte` |
| [Dialog](index.html?view=inventory#Dialog) | components | In review | `src/lib/ui/components/Dialog.svelte`, `src/lib/ui/components/MetadataEditor.svelte`, `src/lib/ui/components/RequestDialog.svelte`, `DialogSpecimen.svelte` |
| [Toast](index.html?view=inventory#Toast) | components | In review | `src/lib/ui/components/Toast.svelte`, `src/app.css`, `src/lib/ui/components/NotificationToasts.svelte`, `src/routes/+layout.svelte`, `src/lib/features.ts`, `src/lib/ui/controls/notification-toasts.ts`, `src/lib/ui/controls/ModalToastHost.svelte` |
| [Empty State](index.html?view=inventory#EmptyState) | components | In review | `src/lib/ui/components/EmptyState.svelte`, `src/routes/+layout.svelte`, `src/routes/+error.svelte` |
| [Facts and metrics](index.html?view=inventory#MetricGrid) | components | In review | `src/lib/ui/components/MetricGrid.svelte`, `src/lib/ui/components/FactList.svelte`, `DataDisplay.svelte` |
| [Shelf](index.html?view=inventory#Shelf) | compositions | In review | `src/lib/ui/components/Shelf.svelte`, `src/lib/ui/mixed-card.ts`, `src/lib/ui/shelves/progress-experiment.svelte.ts`, `src/routes/progress-experiment/+page.svelte` |
| [Media Hero](index.html?view=inventory#MediaHero) | compositions | In review | `src/lib/ui/components/MediaHero.svelte` |
| [Media page](index.html?view=inventory#MediaPage) | compositions | In review | `src/lib/ui/components/MediaPage.svelte`, `src/routes/for-you/+page.svelte`, `src/routes/discover/+page.svelte`, `src/routes/search/+page.svelte`, `src/routes/library/+page.svelte`, `src/routes/progress/+page.svelte`, `src/routes/lists/+page.svelte`, `src/routes/music/+page.svelte`, `src/routes/games/+page.svelte`, `src/routes/planning/+page.svelte`, `src/lib/ui/pages/MainPageSkeleton.svelte` |
| [Media details](index.html?view=inventory#MediaDetails) | compositions | In review | `src/lib/ui/components/MediaDetails.svelte`, `src/lib/reading/GroupDetails.svelte`, `src/lib/media/Details.svelte`, `src/lib/media/DetailRows.svelte`, `src/lib/media/Gallery.svelte`, `src/lib/media/ArtworkMenu.svelte`, `src/lib/reading/Details.svelte`, `src/lib/games/Details.svelte`, `src/lib/games/ExtraRows.svelte`, `src/lib/games/Versions.svelte`, `src/lib/games/RemoteDetails.svelte`, `src/lib/music/Details.svelte`, `src/lib/ui/pages/music.svelte.ts`, `src/lib/profile/Details.svelte` |
| [Media Detail Rows](index.html?view=inventory#MediaDetailRows) | compositions | In review | `src/lib/ui/components/MediaDetailRows.svelte` |
| [Detail Overlay](index.html?view=inventory#DetailOverlay) | compositions | In review | `src/lib/ui/components/DetailOverlay.svelte`, `src/lib/media/DetailPanel.svelte`, `src/lib/ui/pages/SectionDetails.svelte` |
| [Media bar](index.html?view=inventory#PersistentPlayer) | compositions | In review | `src/lib/ui/components/PersistentPlayer.svelte` |
| [Sidebar](index.html?view=inventory#settings.sidebar) | compositions | In review | `src/lib/settings/redesign/SettingsEditor.svelte`, `src/lib/ui/components/JobsSettings.svelte`, `src/lib/ui/components/IntegrationSettings.svelte`, `src/lib/settings/redesign/AccountAccessControls.svelte` |
| [Connection Card](index.html?view=inventory#ConnectionCard) | compositions | In review | `src/lib/ui/components/ConnectionCard.svelte` |
| [Profile picker](index.html?view=inventory#ProfilePicker) | compositions | In review | Shared reference treatments |
| [Profile Editor](index.html?view=inventory#ProfileEditor) | compositions | In review | `src/lib/ui/components/ProfileEditor.svelte`, `src/lib/auth/ui/ServiceHeader.svelte`, `src/lib/auth/ui/ServiceDisclosure.svelte`, `src/lib/auth/ui/JellyfinFields.svelte`, `src/lib/providers/trakt/PairingCode.svelte`, `src/lib/providers/trakt/AccessFields.svelte`, `src/lib/auth/ui/ProfileFields.svelte` |
| [Friend Roster](index.html?view=inventory#FriendRoster) | compositions | In review | `src/lib/ui/components/FriendRoster.svelte` |
| [Popover panel](index.html?view=inventory#Panel) | compositions | In review | `src/lib/ui/components/Dialog.svelte`, `src/lib/ui/components/FriendsPanel.svelte`, `src/lib/auth/ui/MemberInvites.svelte`, `src/lib/ui/components/NotificationInbox.svelte`, `src/lib/ui/components/StreamsPanel.svelte` |
| [Onboarding services](index.html?view=inventory#onboarding.services) | compositions | In review | `src/lib/auth/ui/ServiceHeader.svelte`, `src/lib/auth/ui/ServiceDisclosure.svelte`, `src/lib/auth/ui/JellyfinFields.svelte`, `src/lib/providers/trakt/PairingCode.svelte`, `src/lib/providers/trakt/AccessFields.svelte`, `src/lib/auth/ui/ProfileFields.svelte`, `src/routes/onboarding/Services.svelte`, `src/routes/onboarding/+page.svelte`, `src/routes/setup/+page.svelte` |
| [Header](index.html?view=inventory#Header) | compositions | In review | `src/lib/ui/components/Header.svelte`, `src/routes/+layout.svelte`, `src/routes/+error.svelte` |
| [Spacing & corners](index.html?view=inventory#Spacing) | foundations | In review | `src/app.css` |
| [Typography](index.html?view=inventory#Typography) | foundations | In review | `src/app.css`, `src/routes/ui-preview/Foundations.svelte` |
| [Motion & states](index.html?view=inventory#Motion) | foundations | In review | `src/app.css` |

### Decisions and open questions

- **Field Item:** Rating, reactions and main actions are Action group options rather than separate visual primitives. The existing Field Item approval remains recorded; it is not a blanket new approval of every future option.
- **Divider:** Existing reusable divider restored to the inventory for review; the Glass Surface entry remains a bare material.
- **Menu:** Approved 18 December 2026. Row and Library filter parity depends on source capability; artwork overrides remain Admin-only.
- **Dialog:** Standard and Wide share the proposed shell. Compact Alert has Cancel and Continue, no cross, and a 20% backdrop. Alert button contrast is still open; no lighter button treatment was applied.
- **Toast:** Keep the rich glass deck and notification host. Plain styling remains available until the Rich notifications flag is retired.

## Original records, moves and retirements (109)

| Original | Disposition | Destination or related review | Decision |
| --- | --- | --- | --- |
| [Account Fields](migrations.html#AccountFields) | Keep | [Account Fields](index.html?view=inventory#AccountFields) | Retained as its own inventory entry. |
| [Activity Header](migrations.html#ActivityHeader) | Reuse | [Identity row](index.html?view=inventory#ActivityHeader) | Use one Avatar and Label row for accounts and activity. Activity can link to a profile and reserve the avatar space when hidden. |
| [Avatar](migrations.html#Avatar) | Keep | [Avatar](index.html?view=inventory#Avatar) | Retained as its own inventory entry. |
| [Avatar Picker](migrations.html#AvatarPicker) | Local | Related: [Profile Editor](index.html?view=inventory#ProfileEditor) | Only Profile Editor mounts the picker. Keep file reading and validation with the profile form. |
| [Brand](migrations.html#Brand) | Merge | [Label](index.html?view=inventory#Label) | Use Label with the Coast mark, with or without the wordmark. Keep the original asset. |
| [Button](migrations.html#Button) | Keep | [Button](index.html?view=inventory#Button) | Retained as its own inventory entry. |
| [Choice Group](migrations.html#ChoiceGroup) | Merge | [Menu](index.html?view=inventory#WorkMenu) | Use compact shared Field Items for menu choices; keep radio semantics and keyboard navigation. |
| [Collection Projection Settings](migrations.html#CollectionProjectionSettings) | Local | Related: [Connection Card](index.html?view=inventory#ConnectionCard) | Only Connection Card mounts collection preferences. Preserve the reset when the linked account changes. |
| [Conflict List](migrations.html#ConflictList) | Local | Related: [Sidebar](index.html?view=inventory#settings.sidebar) | Only Settings renders pending conflicts. Keep resolution and confirmation inside sync settings. |
| [Connection Card](migrations.html#ConnectionCard) | Keep | [Connection Card](index.html?view=inventory#ConnectionCard) | Retained as its own inventory entry. |
| [Detail Card](migrations.html#DetailCard) | Keep | [Detail Card](index.html?view=inventory#DetailCard) | Retained as its own inventory entry. |
| [Detail Overlay](migrations.html#DetailOverlay) | Keep | [Detail Overlay](index.html?view=inventory#DetailOverlay) | Combines navigation, edition selection and detail panels. |
| [Dialog](migrations.html#Dialog) | Keep | [Dialog](index.html?view=inventory#Dialog) | Retained as its own inventory entry. |
| [Empty State](migrations.html#EmptyState) | Keep | [Empty State](index.html?view=inventory#EmptyState) | Retained as its own inventory entry. |
| [Fact List](migrations.html#FactList) | Reuse | [Facts and metrics](index.html?view=inventory#FactList) | Use one definition list with two layouts. Rows pair a caption with a value. The grid uses the same labels with a larger value and optional progress. |
| [Field (old)](migrations.html#Field) | Keep | [Field](index.html?view=inventory#Field) | Retained as its own inventory entry. |
| [Form Actions](migrations.html#FormActions) | Keep | [Form Actions](index.html?view=inventory#FormActions) | Retained as its own inventory entry. |
| [Friend Roster](migrations.html#FriendRoster) | Keep | [Friend Roster](index.html?view=inventory#FriendRoster) | Retained as its own inventory entry. |
| [Friends Panel](migrations.html#FriendsPanel) | Example | Related: [Popover panel](index.html?view=inventory#FriendsPanel) | Keep the existing workflow and its behaviour. Review its shared layout under Popover panel. |
| [Header](migrations.html#Header) | Keep | [Header](index.html?view=inventory#Header) | Retained as its own inventory entry. |
| [Heading](migrations.html#Heading) | Merge | [Label](index.html?view=inventory#Label) | Use the Heading size in Label inside a semantic heading. Retire the separate Row, Page and Title variants; keep page layout and controls with their owner. |
| [Icon](migrations.html#Icon) | Reuse | [Label](index.html?view=inventory#Label) | Use Label in icon-only mode. Keep the glyph renderer and its artwork internal. |
| [Identity Card](migrations.html#IdentityCard) | Keep | [Identity Card](index.html?view=inventory#IdentityCard) | Retained as its own inventory entry. |
| [Inline Field](migrations.html#InlineField) | Reuse | [Field Item](index.html?view=inventory#FieldItem) | Keep the inline input layout, label and focus behaviour in Field Item. Field owns grouped glass. |
| [Integration Settings](migrations.html#IntegrationSettings) | Example | Related: [Sidebar](index.html?view=inventory#IntegrationSettings) | Keep the existing workflow and its behaviour. Review its shared layout under Sidebar. |
| [Job Schedule](migrations.html#JobSchedule) | Local | Related: [Sidebar](index.html?view=inventory#JobsSettings) | Only Jobs Settings mounts this task editor. Keep scheduling, commands and validation together. |
| [Jobs Settings](migrations.html#JobsSettings) | Example | Related: [Sidebar](index.html?view=inventory#JobsSettings) | Keep the existing workflow and its behaviour. Review its shared layout under Sidebar. |
| [Media Activity](migrations.html#MediaActivity) | Local | Related: [Media Detail Rows](index.html?view=inventory#MediaDetailRows) | The media detail section renders a list of Detail Cards. Keep fetching and cancellation in that section. |
| [Media Card](migrations.html#MediaCard) | Keep | [Media Card](index.html?view=inventory#MediaCard) | Retained as its own inventory entry. |
| [Media Detail Rows](migrations.html#MediaDetailRows) | Keep | [Media Detail Rows](index.html?view=inventory#MediaDetailRows) | Retained as its own inventory entry. |
| [Media Details](migrations.html#MediaDetails) | Keep | [Media details](index.html?view=inventory#MediaDetails) | Retained as its own inventory entry. |
| [Media Hero](migrations.html#MediaHero) | Keep | [Media Hero](index.html?view=inventory#MediaHero) | Retained as its own inventory entry. |
| [Media Page](migrations.html#MediaPage) | Keep | [Media page](index.html?view=inventory#MediaPage) | Retained as its own inventory entry. |
| [Metadata Editor](migrations.html#MetadataEditor) | Example | Related: [Dialog](index.html?view=inventory#MetadataEditor) | Keep the existing workflow and its behaviour. Review its shared layout under Dialog. |
| [Metric Grid](migrations.html#MetricGrid) | Keep | [Facts and metrics](index.html?view=inventory#MetricGrid) | Retained as its own inventory entry. |
| [Notification Inbox](migrations.html#NotificationInbox) | Example | Related: [Popover panel](index.html?view=inventory#NotificationInbox) | Keep the existing workflow and its behaviour. Review its shared layout under Popover panel. |
| [Notification Toasts](migrations.html#NotificationToasts) | Feature retained | Related: [Toast](index.html?view=inventory#Toast) | Keep the app shell’s notification host and rich glass deck. Preserve queueing, dismissal, announcements, modal handoff and the richToasts flag. Only the plain presentation is a migration candidate. |
| [Operation Progress](migrations.html#OperationProgress) | Keep | [Progress](index.html?view=inventory#OperationProgress) | Retained as its own inventory entry. |
| [Pagination](migrations.html#Pagination) | Keep | [Pagination](index.html?view=inventory#Pagination) | Retained as its own inventory entry. |
| [Party Card](migrations.html#PartyCard) | Keep | [Party Card](index.html?view=inventory#PartyCard) | Retained as its own inventory entry. |
| [Party Menu](migrations.html#PartyMenu) | Local | Related: [Popover panel](index.html?view=inventory#FriendsPanel) | Keep Party Menu inside Synced Controls in Friends Panel. Preserve host permissions and participant controls. |
| [Persistent Player](migrations.html#PersistentPlayer) | Keep | [Media bar](index.html?view=inventory#PersistentPlayer) | Retained as its own inventory entry. |
| [Playback Timeline](migrations.html#PlaybackTimeline) | Keep | [Playback Timeline](index.html?view=inventory#PlaybackTimeline) | Retained as its own inventory entry. |
| [Profile Editor](migrations.html#ProfileEditor) | Keep | [Profile Editor](index.html?view=inventory#ProfileEditor) | Retained as its own inventory entry. |
| [Profile Recap](migrations.html#ProfileRecap) | Local | Related: [Media details](index.html?view=inventory#profile.identity) | Profile details alone render this paragraph. Keep the period and comparison formatting there. |
| [Progress Bar](migrations.html#ProgressBar) | Merge | [Progress](index.html?view=inventory#OperationProgress) | Hold for design approval. Keep the slim progress track in Reader, Identity Card and Playback Timeline until the shared progress renderer preserves fractional values, colours and seeking. Keep job counts and indeterminate progress separate. |
| [Progressive Blur](migrations.html#ProgressiveBlur) | Keep | [Progressive Blur](index.html?view=inventory#ProgressiveBlur) | Retained as its own inventory entry. |
| [Provider Automation](migrations.html#ProviderAutomation) | Local | Related: [Sidebar](index.html?view=inventory#IntegrationSettings) | Only Integration Settings mounts the provider automation panel. Keep its provider-specific state there. |
| [Queue List](migrations.html#QueueList) | Local | Related: [Sidebar](index.html?view=inventory#settings.sidebar) | Keep the failed queue, filter and retry actions in Settings Editor. Jobs Settings renders scheduled jobs separately. |
| [Rating](migrations.html#Rating) | Merge | [Field Item](index.html?view=inventory#Rating) | Rating is an Action group in Field Item. Preserve half-star input, named keyboard targets, and repeat-to-clear. |
| [Reaction Actions](migrations.html#ReactionActions) | Reuse | [Action groups](index.html?view=inventory#ReactionActions) | Reuse Field Item action groups for work commands and reactions. Review the placement of the groups and their triggers here. |
| [Recommend Action](migrations.html#RecommendAction) | Local | Related: [Action groups](index.html?view=inventory#WorkActions) | Both triggers are in Work Actions. Keep the friend picker and send flow private to that action. |
| [Request Dialog](migrations.html#RequestDialog) | Example | Related: [Dialog](index.html?view=inventory#RequestDialog) | Keep the existing workflow and its behaviour. Review its shared layout under Dialog. |
| [Row Filter](migrations.html#RowFilter) | Merge | [Menu](index.html?view=inventory#WorkMenu) | Row and Library filters use the shared menu, with source-owned filter state. |
| [Row Style Menu](migrations.html#RowStyleMenu) | Merge | [Menu](index.html?view=inventory#WorkMenu) | Place artwork overrides in the unified row menu’s Admin section. Shelf still owns its layout settings. |
| [Segmented Control](migrations.html#SegmentedControl) | Keep | [Segmented Control](index.html?view=inventory#SegmentedControl) | Retained as its own inventory entry. |
| [Shelf](migrations.html#Shelf) | Keep | [Shelf](index.html?view=inventory#Shelf) | Retained as its own inventory entry. |
| [Social Controls](migrations.html#SocialControls) | Local | Related: [Media Card](index.html?view=inventory#MediaCard) | Only Media Card renders the friend stack. Keep avatar links and overflow inside the card. |
| [Streams Panel](migrations.html#StreamsPanel) | Example | Related: [Popover panel](index.html?view=inventory#StreamsPanel) | Keep the existing workflow and its behaviour. Review its shared layout under Popover panel. |
| [Text Link](migrations.html#TextLink) | Reuse | [Label](index.html?view=inventory#Label) | Use Label’s native link mode for destinations. Keep disclosure and dialog actions in a real Button. |
| [Rich glass toast](migrations.html#Toast) | Keep | [Toast](index.html?view=inventory#Toast) | Keep the glass presentation and shared Toast renderer. See Plain toast layout for the older appearance. |
| [Toggle](migrations.html#Toggle) | Reuse | [Field Item](index.html?view=inventory#FieldItem) | Reuse the native switch and its bindings in Field Item. Keep the settings track and thumb, optional caption and keyboard behaviour. |
| [Work Actions](migrations.html#WorkActions) | Keep | [Action groups](index.html?view=inventory#WorkActions) | Retained as its own inventory entry. |
| [Work List Actions](migrations.html#WorkListActions) | Local | Related: [Menu](index.html?view=inventory#WorkMenu) | The two work menu presenters share this list submenu. Keep one internal implementation for both. |
| [Work Menu](migrations.html#WorkMenu) | Keep | [Menu](index.html?view=inventory#WorkMenu) | Retained as its own inventory entry. |
| [Activity dashboard](migrations.html#settings.analytics) | Feature retained | Related: [Facts and metrics](index.html?view=inventory#MetricGrid) | Analytics views; Metric Grid owns reusable metric presentation. |
| [Glass field surface](migrations.html#account.surface) | Keep | [Glass surface](index.html?view=inventory#account.surface) | Retained as its own inventory entry. |
| [Account identity row](migrations.html#account.identity) | Keep | [Identity row](index.html?view=inventory#account.identity) | Retained as its own inventory entry. |
| [Settings sidebar](migrations.html#settings.sidebar) | Keep | [Sidebar](index.html?view=inventory#settings.sidebar) | Retained as its own inventory entry. |
| [Settings controls](migrations.html#settings.controls) | Example | Related: [Sidebar](index.html?view=inventory#settings.sidebar); field → [Field Item](index.html?view=inventory#FieldItem); choice → [Field](index.html?view=inventory#Field); switch → [Field Item](index.html?view=inventory#FieldItem); disclosure → [Disclosure row](index.html?view=inventory#editor.disclosure) | Show the remaining policy and seasonal groups in Settings. Move individual controls to Field (including picker and toggle modes) and Disclosure row. |
| [Invitations](migrations.html#admin.invites) | Feature retained | Related: [Sidebar](index.html?view=inventory#admin.member) | Invite management and its save/revoke workflow. |
| [Member access](migrations.html#admin.member) | Example | Related: [Sidebar](index.html?view=inventory#admin.member) | Keep the existing workflow and its behaviour. Review its shared layout under Sidebar. |
| [Feature permissions](migrations.html#admin.permissions) | Example | Related: [Sidebar](index.html?view=inventory#admin.member) | Review permissions within member access. Keep its independent save operation. |
| [Missing titles](migrations.html#admin.demand) | Feature retained | Related: [Sidebar](index.html?view=inventory#settings.sidebar) | Missing-title reports and administrator actions. |
| [Personalisation picker](migrations.html#editor.picker) | Reuse | [Field](index.html?view=inventory#Field) | Keep the personalisation picker as the basis for Field. Consolidate its standalone API while retaining editable values, resets, placement and keyboard behaviour. Preserve the submitted form value when moving legacy native selects to Picker. |
| [Disclosure row](migrations.html#editor.disclosure) | Keep | [Disclosure row](index.html?view=inventory#editor.disclosure) | Retained as its own inventory entry. |
| [Glass separator](migrations.html#editor.separator) | Keep | [Divider](index.html?view=inventory#editor.separator) | Keep the reusable divider independent of the glass surface. |
| [Personalise](migrations.html#editor.personalise) | Feature retained | Related: [Media Card](index.html?view=inventory#MediaCard) | Feature workflow composing approved Field, Segment and Disclosure; not a reusable variant of any one. |
| [Service connection row](migrations.html#onboarding.services) | Keep | [Onboarding services](index.html?view=inventory#onboarding.services) | Retained as its own inventory entry. |
| [Direct reading action](migrations.html#reading.launch) | Example | Related: [Button](index.html?view=inventory#Button) | Read and Continue reading already use Button. Opening, resuming and cancellation belong to the reader. |
| [Reader](migrations.html#reading.reader) | Feature retained | Related: [Dialog](index.html?view=inventory#Dialog) | Full-bleed reading workflow; not the ordinary Wide Dialog. |
| [Person biography](migrations.html#people.intro) | Example | Related: [Media Detail Rows](index.html?view=inventory#MediaDetailRows) | Person details use the same detail rows. Show biography length and missing artwork there. |
| [Search forms](migrations.html#search.form) | Example | Related: [Media page](index.html?view=inventory#pages.browse) | Browse already has Search, Music and Games. Keep idle, results and error cases with those pages. |
| [Edition, request and availability](migrations.html#catalogue.status) | Example | Related: [Media details](index.html?view=inventory#MediaDetails) | Show request, edition and availability cases with media details. Keep request submission separate. |
| [History and selection](migrations.html#catalogue.history) | Example | Related: [Media details](index.html?view=inventory#MediaDetails) | Show game and reading history and selection as detail examples. Keep the history data and actions in each feature. |
| [Account forms](migrations.html#account.auth) | Feature retained | Related: [Account Fields](index.html?view=inventory#AccountFields) | Login, registration, invite/setup and error flows composed from account fields. |
| [Home profile management](migrations.html#account.home-profiles) | Feature retained | Related: [Profile Editor](index.html?view=inventory#ProfileEditor) | Claim, link and manage household profiles; retains profile-specific policy and PIN logic. |
| [Settings rows and save states](migrations.html#settings.rows) | Example | Related: [Sidebar](index.html?view=inventory#settings.sidebar) | Normal, saving, failed and unavailable rows are states of the settings editor. |
| [Diagnostics and disclosure](migrations.html#admin.diagnostics) | Example | Related: [Sidebar](index.html?view=inventory#settings.sidebar) | Show populated and empty diagnostics inside the same settings editor. |
| [One-time output](migrations.html#account.secret) | Example | Related: [Field](index.html?view=inventory#Field) | Use the read-only field example for token and invitation output. Keep reveal, copy and hide behaviour with the feature. |
| [Backups and schedules](migrations.html#admin.backups) | Feature retained | Related: [Sidebar](index.html?view=inventory#JobsSettings) | Backup configuration, schedules and restore workflow. |
| [Benchmark results](migrations.html#admin.benchmark) | Feature retained | Related: [Facts and metrics](index.html?view=inventory#MetricGrid) | Provider benchmark reports; reusable metrics stay with Metric Grid. |
| [Profile identity](migrations.html#profile.identity) | Example | Related: [Media details](index.html?view=inventory#profile.identity) | Keep the existing workflow and its behaviour. Review its shared layout under Media details. |
| [Profile and taste insights](migrations.html#profile.insights) | Example | Related: [Media details](index.html?view=inventory#profile.identity) | Keep activity, taste and unknown scores as profile views alongside the existing taste and lists examples. |
| [Browse page compositions](migrations.html#pages.browse) | Example | Related: [Media page](index.html?view=inventory#pages.browse) | Keep the existing workflow and its behaviour. Review its shared layout under Media page. |
| [Dynamic recommendations](migrations.html#recommendations.dynamic) | Example | Related: [Shelf](index.html?view=inventory#Shelf) | The feed already renders shelves. Show populated, empty and failed rows there and keep ranking in the feed. |
| [Planning dialog](migrations.html#planning.action) | Example | Related: [Dialog](index.html?view=inventory#Dialog) | Show planning as a form dialog with a date and validation. Keep scheduling in the planning action. |
| [Sharing dialog](migrations.html#sharing.action) | Example | Related: [Dialog](index.html?view=inventory#Dialog) | Show sharing as a dialog example. Keep recipient selection and link creation in sharing. |
| [Shared links and party landing](migrations.html#sharing.landing) | Feature retained | Related: [Detail Overlay](index.html?view=inventory#DetailOverlay) | Public landing and synced session layouts; not the share dialog. |
| [Styled native elements](migrations.html#ui.native) | Example | Related: [Button](index.html?view=inventory#Button); disclosure → [Disclosure row](index.html?view=inventory#editor.disclosure) | Show passive badges alongside action badges without adding click behaviour. Keep native disclosure, input and notice examples with their respective controls. |
| [Legacy native select](migrations.html#FieldSelect) | Merge | [Field](index.html?view=inventory#Field) | Use Field’s Picker for choices. Preserve the named form value when migrating existing native selects. |
| [File field styling](migrations.html#FieldFile) | Merge | [Field Item](index.html?view=inventory#FieldItem) | Keep native file selection in Field Item. Only the presentation changes. |
| [Range field styling](migrations.html#FieldRange) | Merge | [Field Item](index.html?view=inventory#FieldItem) | Keep the native slider and keyboard controls in Field Item. Only the presentation changes. |
| [Validation styling](migrations.html#FieldInvalid) | Merge | [Field Item](index.html?view=inventory#FieldItem) | Keep the original validation rules and accessible errors. Use shared Field Item feedback. |
| [Plain toast layout](migrations.html#PlainToast) | Merge | [Toast](index.html?view=inventory#Toast) | Hold for design approval. Only the rich=false presentation is proposed for retirement. Keep it working until Rich notifications is standard. Keep the shared renderer, queue, modal host and delivery logic. |
| [Settings Field wrapper](migrations.html#SettingsField) | Merge | [Field Item](index.html?view=inventory#FieldItem) | Keep the inline and stacked layouts, visible label and linked hint in Field Item. Field supplies the glass surface. |
| [Settings Choice wrapper](migrations.html#SettingsChoice) | Merge | [Field](index.html?view=inventory#Field) | Reuse the existing personalisation picker in Field. Preserve top-layer placement, binding, descriptions and keyboard behaviour. Remove only the duplicate wrapper and hint. |
| [Preview Toggle wrapper](migrations.html#PreviewToggle) | Merge | [Field Item](index.html?view=inventory#FieldItem) | Share the Field Item switch with Settings. Keep the card editor’s live binding and independent reset action. |
| [Settings Switch wrapper](migrations.html#SettingsSwitch) | Merge | [Field Item](index.html?view=inventory#FieldItem) | Keep the Settings track and thumb as the shared Field Item switch. Preserve the native checkbox, row label, description placement and disabled state. |

## Core components not listed as standalone

| Source | Classification | Current owner | Why |
| --- | --- | --- | --- |
| `src/lib/ui/components/CardBackground.svelte` | Reusable candidate | [Identity Card](index.html?view=inventory#IdentityCard) | Shared artwork/surface layer in Identity Card and Party Card; no standalone After preview. |
| `src/lib/ui/components/CardExpansion.svelte` | Reusable candidate | [Detail Card](index.html?view=inventory#DetailCard) | Shared card promotion and overlay used by Detail Card and Review Card. |
| `src/lib/ui/components/CheckInActions.svelte` | Reusable candidate | [Menu](index.html?view=inventory#WorkMenu) | Check-in actions used in both screen and catalogue menu presenters. |
| `src/lib/ui/components/CountdownDigits.svelte` | Reusable candidate | [Media page](index.html?view=inventory#MediaPage) | Shared countdown digits in public sharing and playback countdown. |
| `src/lib/ui/components/ListOverview.svelte` | Owner only | [Media details](index.html?view=inventory#profile.identity) | List roster and creation flow in Profile details. |
| `src/lib/ui/components/NextEpisodeScreen.svelte` | Owner only | [Media bar](index.html?view=inventory#PersistentPlayer) | Continuation screen belongs to playback. |
| `src/lib/ui/components/PlaybackCountdown.svelte` | Owner only | [Media bar](index.html?view=inventory#PersistentPlayer) | Playback-specific countdown wraps the shared countdown digits. |
| `src/lib/ui/components/PlaybackQualityMenu.svelte` | Owner only | [Media bar](index.html?view=inventory#PersistentPlayer) | Quality options use the player’s playback state and Menu. |
| `src/lib/ui/components/ProfileBackgroundMenu.svelte` | Owner only | [Profile Editor](index.html?view=inventory#ProfileEditor) | Profile background actions retain the profile workflow. |
| `src/lib/ui/components/ReviewCard.svelte` | Reusable candidate | [Media Detail Rows](index.html?view=inventory#MediaDetailRows) | Review card has its own expansion behavior; currently rendered within Media Detail Rows. |
| `src/lib/ui/components/SubtitleMenu.svelte` | Reusable candidate | [Menu](index.html?view=inventory#WorkMenu) | Shared subtitle menu in Screen Actions and Persistent Player. |
| `src/lib/ui/components/SubtitleSearchDialog.svelte` | Reusable candidate | [Dialog](index.html?view=inventory#Dialog) | Wide subtitle search used from Screen Actions and Persistent Player; generic dialog approval does not cover its workflow. |
| `src/lib/ui/components/SyncedControls.svelte` | Owner only | [Popover panel](index.html?view=inventory#FriendsPanel) | Synced playback controls belong to the shared-session panel. |

Preview scaffolding, not reusable app UI: `AppExamples.svelte`, `Library.svelte`, `Specimen.svelte`, `FieldGrid.svelte`, `MenuInventory.svelte`, `RowMenuSpecimen.svelte`.

Regenerate with `node generate-inventory-register.mjs` from this directory; use `--check` to detect drift. Preserve the baseline snapshot unless explicitly rebasing the review.
