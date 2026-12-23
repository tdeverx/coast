// One migration plan drives the interactive catalogue, the audit and its export.
// Local means that the feature keeps its logic and can keep its own file.
// Example means a preview recipe, with no production removal implied.
export const moves = {
  'editor.separator':['elements','Keep the reusable divider independent of the glass surface.'],
  NotificationToasts:['compositions','Keep the app shell’s notification host and rich glass deck. Preserve queueing, dismissal, announcements, modal handoff and the richToasts flag. Only the plain presentation is a migration candidate.'],
  DetailOverlay:['compositions','Combines navigation, edition selection and detail panels.']
};

// This map places reference samples. It does not identify production files to delete.
export const placements = {
  Toggle:['Field','Reuse','Use Field’s toggle mode. Keep native switch semantics, binding, and optional row content.'],
  'editor.picker':['Field','Reuse','Use Field’s picker mode. Keep pinned and centred placement, the editable value, reset actions and keyboard behaviour.'],
  InlineField:['Field','Reuse','Use the shared Field row with its icon and label options. Remove the extra wrapper.'],
  ProgressBar:['OperationProgress','Merge','Keep the slim progress track in Reader, Identity Card and Playback Timeline until the shared progress renderer preserves fractional values, colours and seeking. Keep job counts and indeterminate progress separate.'],
  'ui.native':['Button','Example','Show passive badges alongside action badges without adding click behaviour. Keep native disclosure, input and notice examples with their respective controls.'],

  SocialControls:['MediaCard','Local','Only Media Card renders the friend stack. Keep avatar links and overflow inside the card.'],
  RowStyleMenu:['WorkMenu','Merge','Place artwork overrides in the unified row menu’s Admin section. Shelf still owns its layout settings.'],
  RowFilter:['WorkMenu','Merge','Row and Library filters use the shared menu, with source-owned filter state.'],
  ChoiceGroup:['WorkMenu','Merge','Use compact shared Field Items for menu choices; keep radio semantics and keyboard navigation.'],
  AvatarPicker:['ProfileEditor','Local','Only Profile Editor mounts the picker. Keep file reading and validation with the profile form.'],
  ProfileRecap:['profile.identity','Local','Profile details alone render this paragraph. Keep the period and comparison formatting there.'],
  PartyMenu:['FriendsPanel','Local','Keep Party Menu inside Synced Controls in Friends Panel. Preserve host permissions and participant controls.'],
  WorkListActions:['WorkMenu','Local','The two work menu presenters share this list submenu. Keep one internal implementation for both.'],
  'account.secret':['Field','Example','Use the read-only field example for token and invitation output. Keep reveal, copy and hide behaviour with the feature.'],
  'reading.launch':['Button','Example','Read and Continue reading already use Button. Opening, resuming and cancellation belong to the reader.'],
  'settings.controls':['settings.sidebar','Example','Show the remaining policy and seasonal groups in Settings. Move individual controls to Field (including picker and toggle modes) and Disclosure row.'],
  MediaActivity:['MediaDetailRows','Local','The media detail section renders a list of Detail Cards. Keep fetching and cancellation in that section.'],
  JobSchedule:['JobsSettings','Local','Only Jobs Settings mounts this task editor. Keep scheduling, commands and validation together.'],
  RecommendAction:['WorkActions','Local','Both triggers are in Work Actions. Keep the friend picker and send flow private to that action.'],
  'admin.permissions':['admin.member','Example','Review permissions within member access. Keep its independent save operation.'],

  CollectionProjectionSettings:['ConnectionCard','Local','Only Connection Card mounts collection preferences. Preserve the reset when the linked account changes.'],
  ProviderAutomation:['IntegrationSettings','Local','Only Integration Settings mounts the provider automation panel. Keep its provider-specific state there.'],
  ConflictList:['settings.sidebar','Local','Only Settings renders pending conflicts. Keep resolution and confirmation inside sync settings.'],
  QueueList:['settings.sidebar','Local','Keep the failed queue, filter and retry actions in Settings Editor. Jobs Settings renders scheduled jobs separately.'],
  'settings.rows':['settings.sidebar','Example','Normal, saving, failed and unavailable rows are states of the settings editor.'],
  'admin.diagnostics':['settings.sidebar','Example','Show populated and empty diagnostics inside the same settings editor.'],
  'profile.insights':['profile.identity','Example','Keep activity, taste and unknown scores as profile views alongside the existing taste and lists examples.'],
  'recommendations.dynamic':['Shelf','Example','The feed already renders shelves. Show populated, empty and failed rows there and keep ranking in the feed.'],
  'search.form':['pages.browse','Example','Browse already has Search, Music and Games. Keep idle, results and error cases with those pages.'],
  'catalogue.status':['MediaDetails','Example','Show request, edition and availability cases with media details. Keep request submission separate.'],
  'catalogue.history':['MediaDetails','Example','Show game and reading history and selection as detail examples. Keep the history data and actions in each feature.'],
  'people.intro':['MediaDetailRows','Example','Person details use the same detail rows. Show biography length and missing artwork there.'],
  'planning.action':['Dialog','Example','Show planning as a form dialog with a date and validation. Keep scheduling in the planning action.'],
  'sharing.action':['Dialog','Example','Show sharing as a dialog example. Keep recipient selection and link creation in sharing.']
};

// Resolve these before applying the default destination for each retired entry.
export const splits = {
  'settings.controls':{field:'Field',choice:'Field',switch:'Field',disclosure:'editor.disclosure'},
  'ui.native':{disclosure:'editor.disclosure'}
};
export const destinations = Object.fromEntries(Object.entries(placements).map(([id,[owner]])=>[id,owner]));
