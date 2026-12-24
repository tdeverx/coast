// Keep each live comparison addressable independently of the decisions below.
// Reuse the same interactive samples as the decisions they feed into.
const motionExamples = [
  {name:'Selection',id:'interactions',state:0,play:'segment',time:'160 + 240 ms',owner:'ui/components/SegmentedControl',note:'Switch sections. The label fades while the pill moves and resizes.'},
  {name:'Switch',id:'switches',state:0,play:'toggle',time:'160 + 240 ms',owner:'ui/components/Toggle',note:'Toggle the row. The track changes colour as the thumb moves.'},
  {name:'Hover & press',id:'buttons',state:9,time:'160 + 320 ms',owner:'ui/components/Button',note:'Sweep across the buttons and back, or Tab between them. Each button springs back from its current size while the next one grows. Try slow motion to see the rebound.'},
  {name:'Picker',id:'choices',state:1,play:'picker',time:'160 + 240 ms',owner:'ui/cards/editor/PreviewSelect',note:'Open the picker. The options fade in and the chevron turns. Choose an option or press Escape.'},
  {name:'Panel slide',id:'personalise',state:1,play:'segment',time:'240 ms',owner:'ui/cards/editor/SettingsPanels',note:'Move between the editor sections. The panel and segment selection travel together.'},
  {name:'Drawer',id:'sidebars',state:0,play:'drawer',time:'160 + 240 ms',owner:'settings/SettingsSidebar',note:'Close Browse and replay the entrance. The backdrop fades while the drawer slides.'},
  {name:'Badge scale',id:'badges',state:0,time:'320 ms',owner:'ui/components/MediaCard',note:'Hover the rating or Tab to it. Use slow motion to inspect the peak, rebound and softer stop.'},
  {name:'Card reveal',id:'cards',state:0,time:'160 + 320 ms',owner:'ui/components/MediaCard',note:'Hover the artwork or Tab into the card. The controls fade in over 160 ms. The artwork, badges and controls grow together to 1.02×. Hover a control to bring it to 1.08× overall.'}
];
// Each use points at an existing sample and a real rendered node in both builds.
// The measurement strip reads its values from the iframe after fonts settle.
const scales={
  spacing:[
    ['Button','8 px gap · pill','--space-action · --radius-pill · Small uses 12 px horizontal padding and Regular uses 16 px.',[
      ['Small','buttons',0,'.matrix .segment, .matrix [data-action=small][data-finish=glass]'],
      ['Regular','buttons',0,'.matrix .hero, .matrix [data-action=regular][data-finish=glass]'],
      ['Login','onboarding',3,'.auth-card .button'],
      ['Editor','personalise',0,'[aria-label=Save]'],
      ['Media bar','player',0,'.transport-primary']
    ]],
    ['Segment rail','4 px inset · pill','--segment-inset · --radius-pill · A looping rail reserves extra space at its ends for scrolling.',[
      ['Sections','interactions',0,'.segmented-control'],
      ['Onboarding','onboarding',0,'.segmented-control'],
      ['Editor','personalise',0,'.segmented-control']
    ]],
    ['Segment item','5 × 12 px padding','--control-pad-block · --segment-padding-inline · Same padding as Small.',[
      ['Selected','interactions',0,'[data-index][aria-pressed=true]'],
      ['Inactive','interactions',0,'[data-index][aria-pressed=false]'],
      ['Setup step','onboarding',0,'[data-index][aria-current=page]']
    ]],
    ['Glass group','3 px frame · 18 px radius','--glass-surface-radius · --menu-frame-inset · The surface pads the top and bottom. Its content pads both sides.',[
      ['Account','fields',2,'.credential-fields.menu-surface'],
      ['Inner content','fields',2,'.credential-fields .menu-content'],
      ['Switch','switches',0,'.menu-surface'],
      ['Context menu','menus',3,'[role=menu]']
    ]],
    ['Row','10 px gap · 15 px radius','--menu-item-inset · --menu-row-radius · Subtract the frame inset from the outer corner. Leave room for the icon inside fields.',[
      ['Browse','sidebars',0,'button.menu-row'],
      ['Settings','sidebars',1,'.settings-switch'],
      ['Picker','choices',1,'.menu-row.current'],
      ['Field input','fields',2,'label.menu-row input'],
      ['Context menu','menus',3,'[role=menu] .menu-row[aria-disabled=true]']
    ]],
    ['Label stack','2 px gap','--row-text-gap · One rhythm between a label and its supporting text.',[
      ['Caption','cards',0,'.caption'],['Settings','sidebars',1,'.menu-row-copy'],['Toast','feedback',0,'.toast-copy']
    ]],
    ['Actions','8 px gap','--space-action · The same minimum space separates neighbouring controls. Auto margins can push actions to opposite ends.',[
      ['Login','onboarding',3,'.auth-actions'],['Browse','sidebars',0,'.settings-chrome'],['Settings','sidebars',1,'.settings-chrome'],
      ['Editor','personalise',0,'.editor-header'],['Toast','feedback',0,'.toast-actions']
    ]],
    ['Form stack','12 px gap','--space-group · The auth stack and sidebar share a 12 px spacing step.',[
      ['Login','onboarding',3,'.access-form'],['Onboarding','onboarding',0,'.stage'],['Sidebar inset','sidebars',0,'.sidebar-content']
    ]],
    ['Panel','16 px inset · 18 px shell','--space-panel · --glass-surface-radius · Report cards and notifications share an inset. The inbox keeps the corner on its outer shell.',[
      ['Report','insights',1,'.detail-card'],['Chart','insights',2,'.detail-card'],['Totals','insights',1,'.stat-strip'],['Toast','feedback',0,'.toast'],['Inbox','feedback',1,'.popover-content']
    ]],
    ['Dialog','24 px padding · 18 px radius','--space-dialog · --glass-surface-radius · Dialogs keep more space around their contents than compact panels.',[
      ['Disconnect','dialogs',0,'dialog[open]'],['Remove','dialogs',1,'dialog[open]'],['Schedule','dialogs',2,'dialog[open]'],['Reading','reading',0,'dialog[open]']
    ]],
    ['Badge','8 px padding · pill','--space-action · --radius-pill · The icon-only More control gets its width from the Badge height plus two segment insets.',[
      ['Rating','badges',0,'.card-metric'],['Taste','badges',1,'.card-metric'],['Runtime','badges',3,'.slot-badge'],['More','cards',0,'[aria-label^="Actions for"]']
    ]],
    ['Artwork','20 px radius · circle','--media-card-corner-radius · Half the badge height plus two edge widths. Portraits keep the circle token.',[
      ['Poster','cards',0,'.art'],['Banner','cards',1,'.art'],['Square','cards',3,'.art'],['Profile','profiles',1,'.art'],['Editor','personalise',0,'.art']
    ]],
    ['Card stack','8 px gap','--space-action · Shared artwork, caption and metadata spacing.',[
      ['Media card','cards',0,'.media-card'],['Metadata','cards',0,'.meta'],['Shelf','menus',1,'.media-card']
    ]],
    ['Sections','20 px gap','--space-section · Settings groups, dialog sections and standard shelves. Compact shelves use the group gap.',[
      ['Settings','sidebars',1,'.settings-sections'],['Browse','sidebars',0,'.settings-sections'],['Dialog','dialogs',1,'dialog[open] .stack'],['Shelf','menus',1,'.rail']
    ]],
    ['Page','32 px spacing','--space-page · --gutter · The responsive horizontal gutter and the space reserved for navigation remain independent.',[
      ['Login','onboarding',3,'.auth-page'],['Empty library','display',2,'.empty'],['Page heading','menus',2,'.page-heading']
    ]]
  ],
  typography:[
    ['Button & selection','12 / 800','--text-sm · --weight-bold · --leading-relaxed',[
      ['Login','onboarding',3,'.auth-card .button'],
      ['Back','interactions',0,'.row .button:nth-child(2)'],
      ['Hero Play','buttons',0,'.matrix .hero, .matrix [data-action=regular][data-finish=glass]'],
      ['Onboarding','onboarding',0,'[aria-label="Continue"]'],
      ['Profiles','profiles',1,'.button'],
      ['Settings','sidebars',1,'[aria-label="Save"]'],
      ['Editor','personalise',0,'[aria-label="Save"]'],
      ['Card badges','badges',4,'.slot-badge'],
      ['Rating','badges',0,'.metric-content > span:last-child'],
      ['Retry','feedback',0,'.toast-action'],
      ['Segments','interactions',0,'[data-index][aria-pressed=true]'],
      ['Setup step','onboarding',0,'[data-index][aria-current=page]'],
      ['Editor tab','personalise',0,'[data-index][aria-pressed=true]:not([aria-hidden])'],
      ['Requests','empty',1,'[data-index][aria-pressed=true]']
    ]],
    ['Row label','12 / 650','--text-sm · --weight-semibold · --leading-menu',[
      ['Account','fields',2,'label.menu-row input'],
      ['Services','onboarding',0,'.menu-row'],
      ['Switch','switches',0,'.menu-row-copy > span'],
      ['Settings','sidebars',1,'.settings-switch .menu-row-copy > span'],
      ['Personalisation','personalise',0,'.menu-row.current'],
      ['Picker','choices',1,'.field-label'],
      ['Browse','sidebars',0,'.menu-action-label'],
      ['Context menu','menus',3,'[role=menu] .menu-row[aria-disabled=true] .menu-action-label']
    ]],
    ['Group heading','12 / 700','--text-sm · --weight-strong · --leading-menu',[
      ['Settings','sidebars',1,'.settings-group-title'],
      ['Browse','sidebars',0,'.settings-group-title'],
      ['Personalisation','personalise',0,'.settings-group-title']
    ]],
    ['Help text','12 / 500','--text-sm · --weight-medium · --leading-normal',[
      ['Settings','sidebars',1,'.settings-field-help'],
      ['Connections','providers',0,'.settings-field-help']
    ]],
    ['Metadata','12 / 400','--text-sm · --weight-regular · --leading-relaxed',[
      ['Media card','cards',0,'.viewing-detail'],
      ['List','menus',1,'.viewing-detail'],
      ['Setup','onboarding',2,'header p']
    ]],
    ['Segment & link','12 / 650','--text-sm · --weight-semibold · --leading-relaxed',[
      ['Segments','interactions',0,'[data-index][aria-pressed=false]'],
      ['Card type','cards',0,'.meta .chevron-link'],
      ['Media bar time','player',0,'.times span']
    ]],
    ['Compact copy','12 / 400','--text-sm · --weight-regular · --leading-normal',[
      ['Toast','feedback',0,'.toast-detail'],
      ['Media bar','player',0,'.track-copy span']
    ]],
    ['Compact label','12 / 650','--text-sm · --weight-semibold · --leading-normal',[
      ['Media bar title','player',0,'.track-copy strong'],['Report metric','insights',1,'dt']
    ]],
    ['Toast title','14 / 650','--text-md · --weight-semibold · --leading-tight',[
      ['Activity sync','feedback',0,'.toast-title']
    ]],
    ['Title','14 / 650','--text-md · --weight-semibold · --leading-relaxed',[
      ['Media card','cards',0,'.caption .chevron-link'],
      ['Profile','profiles',1,'.profile-name'],
      ['List','menus',1,'.caption .chevron-link']
    ]],
    ['Body','14 / 400','--text-md · --weight-regular · --leading-relaxed',[
      ['Dialog','dialogs',1,'dialog[open] .stack p'],
      ['Empty shelf','empty',1,'.row-empty p'],
      ['Report','insights',1,'.coverage']
    ]],
    ['Value','14 / 500','--text-md · --weight-medium · --leading-normal',[
      ['Report row','insights',1,'.row-value']
    ]],
    ['Report label','14 / 650','--text-md · --weight-semibold · --leading-normal',[
      ['Search entry','insights',1,'.row-title strong']
    ]],
    ['Drawer title','20 / 650','--text-xl · --weight-semibold · --leading-tight',[
      ['Browse','sidebars',0,'.settings-page-title'],
      ['Settings','sidebars',1,'.settings-page-title']
    ]],
    ['Dialog title','20 / 650','--text-xl · --weight-semibold · --leading-normal',[
      ['Remove entry','dialogs',1,'dialog[open] .heading h2'],
      ['Disconnect','dialogs',0,'dialog[open] .heading h2']
    ]],
    ['Report heading','20 / 700','--text-xl · --weight-strong · --leading-tight',[
      ['Retained searches','insights',1,'header h3']
    ]],
    ['Shelf title','20 / 800','--text-xl · --weight-bold · --leading-normal',[
      ['Owned list','menus',1,'.row-title'],
      ['Requests','empty',1,'.row-title']
    ]],
    ['Page title','28 / 650','--text-2xl · --weight-semibold · --leading-tight',[
      ['Profiles','profiles',1,'h1'],
      ['Setup','onboarding',2,'h1'],
      ['Login','onboarding',3,'h1'],
      ['Report totals','insights',1,'dd']
    ]],
    ['Hero','34–58 / 800','--text-hero-mobile · --text-hero · --weight-bold · --leading-solid',[
      ['Compact hero','display',0,'.hero h1',420],
      ['Wide hero','display',0,'.hero h1',720]
    ]],
    ['Countdown','48–80 / 700','--text-playback-countdown · --weight-strong · --leading-solid',[
      ['Playback','display',1,'.digit'],['Wide playback','display',1,'.digit',1150]
    ]]
  ],
  iconography:[
    ['Regular','18 px','Shared Icon preset · 2.7 unit outline · 6 px pairing gap',[
      ['Icon preset','icons',2,'.icon-scale-sample svg:not(.coast-icon-filled)'],
      ['Login','onboarding',3,'[aria-label="Continue"] svg'],
      ['Onboarding','onboarding',0,'[aria-label="Continue"] svg'],
      ['Browse','sidebars',0,'[aria-label="Close browse"] svg'],
      ['Settings','sidebars',1,'[aria-label="Back"] svg'],
      ['Editor','personalise',0,'[aria-label="Back"] svg'],
      ['Hero Play','buttons',0,'.matrix .hero svg, .matrix [data-action=regular][data-finish=glass] svg'],
      ['Media bar','player',0,'.transport-primary svg']
    ]],
    ['Small','16 px','Shared Icon preset · 2.7 unit outline · 5 px pairing gap',[
      ['Icon preset','icons',1,'.icon-scale-sample svg:not(.coast-icon-filled)'],
      ['Validation','fields',2,'.field-info svg'],
      ['Dismiss','feedback',0,'.toast-dismiss svg'],
      ['Volume','player',0,'[aria-label="Volume"] svg'],['Timeline','player',0,'a.artwork svg']
    ]],
    ['Badge','14 px','Shared Icon preset · 3 unit outline · 4 px pairing gap',[
      ['Icon preset','icons',0,'.icon-scale-sample svg:not(.coast-icon-filled)'],
      ['More','cards',0,'[aria-label^="Actions for"] svg'],
      ['Rating badge','badges',0,'.metric-icon svg'],
      ['Taste badge','badges',1,'.metric-icon svg'],
      ['For You','badges',2,'.metric-icon svg']
    ]],
    ['Large','28 px','Shared Icon preset · 2.5 unit outline · 6 px pairing gap',[
      ['Icon preset','icons',3,'.icon-scale-sample svg:not(.coast-icon-filled)'],
      ['Poster','cards',0,'.play svg'],
      ['Banner','cards',1,'.play svg'],
      ['Square','cards',3,'.play svg'],
      ['Personalisation','personalise',0,'.play svg']
    ]],
    ['Row','16 px','--icon-inline · Fields, menu rows and pickers',[
      ['Account','fields',2,'label.menu-row > svg'],
      ['Settings','sidebars',1,'.settings-switch > svg'],
      ['Browse','sidebars',0,'button.menu-row svg'],
      ['Picker','choices',1,'.option-icon svg'],
      ['Context menu','menus',3,'[role=menu] .menu-row[aria-disabled=true] svg'],
      ['Personalisation','personalise',0,'.option-icon svg']
    ]],
    ['Chevron','12 px','Inline detail · Follows the caption',[
      ['Media card','cards',0,'.chevron-link svg'],['Shelf','menus',1,'.caption .chevron-link svg'],['Report','insights',1,'.detail-expand svg']
    ]],
    ['Status','14 px','Inline status · No separate hit target',[
      ['Profile PIN','profiles',1,'.profile-name svg'],['Toast source','feedback',0,'.toast-source svg'],['Persistent toast','feedback',0,'.toast-persistent svg']
    ]],
    ['Rating','20 px','Rating · Same geometry for outline and fill',[
      ['Unrated','rating',0,'.rating-star-outline svg'],['Rated','rating',3,'.rating-star-fill svg']
    ]],
    ['Artwork','32 px','Artwork placeholder · Independent of actions',[
      ['No poster','cards',2,'.fallback svg'],['No portrait','profiles',2,'.fallback svg']
    ]],
    ['Empty state','36 px','EmptyState illustration · Independent of actions',[
      ['Empty library','display',2,'.empty-icon svg']
    ]],
    ['Service marks','16 px','ServiceHeader · Original provider artwork',[
      ['Jellyfin','onboarding',0,'button.menu-row img'],['Trakt','onboarding',0,'button.menu-row svg[viewBox="-2 -2 64 64"]']
    ]]
  ]
};
const exampleGroups = [
  {
    name:'Elements',
    description:'One control or style at a time, including type, motion, spacing and materials.',
    items:[
      {
        id:'buttons', title:'Buttons', summary:'One Button. Badge, Small and Regular are pills. Large is always a circle with an icon.',
        states:['Rest','Hover','Pressed','Focus','Disabled','Icons','Solid fallback','Login','Media bar','All sizes','By feature','Static'],
        // Compare the same actions first. The media bar has its own tab.
        order:[10,9,0,1,2,3,4,5,6,7],
        change:'<strong>Sizes.</strong> Badge 28 px, Small 32 px, Regular 40 px, Large 58 px. All sizes support Glass and Clear. Large is icon-only.<br><br><strong>Content.</strong> Labels use Inter 11/700, 11.5/750 and 12/800. Icons step up from 14 to 16 to 18 px, and Large uses 28 px. Icon stroke follows the same weight scale. Text grows to fit. Icon-only buttons can use a pill or a circle: pills add 8 px to their width, while circles match their height. The preview starts with pills for all icon buttons; the switch applies to every size. Icon + text uses the shared Button spacing preset (3 / 4 / 5 px for Badge / Small / Regular), a proportional icon inset, and 12 px after the label on Badge/Small or 16 px on Regular. Text-only Badge uses 12 px per side.<br><br><strong>Behaviour.</strong> Text, a named icon, or both. Static never activates or takes keyboard focus. Hover and press feedback can be turned off independently of the button mode.',
        keep:'<strong>Hover and focus.</strong> Keep the 320 ms spring and shared 5% Glass tint. Clear stays transparent. Pointer hover loops a soft ink shimmer for as long as the pointer stays over the button. The sweep enters already in view. Button focus uses the hover treatment without an outline; system high-contrast modes keep a visible outline.<br><br><strong>Press.</strong> Keep the hover lift and Glass highlights, with the shared 15% tint for Glass only. Clear has no extra press tint. Blur the content by 1.25 px with no downward nudge. Ink is 70% at rest, 80% on hover or focus, 60% while pressed, and 40% when busy or disabled. Busy blocks activation and can supply a different icon or label. The shared shimmer adds 20 percentage points to the current ink opacity. The sweep accepts an accent colour and defaults to white. <br><br><strong>Active.</strong> One held look: 5% tint at rest, 10% on hover, 15% on press for Glass only, and 80% ink at rest. Keep a toggle label unchanged; an action that changes verb can use an alternate label. Supply an optional active icon, or use the filled form of the same icon where available. Toggle actions repeat the shimmer while active; open disclosures use the same fill without a looping shimmer. Destructive recolours ink and tints, including the held toggle tint; it never changes the icon or label. Keep link, form and menu behaviour distinct. The strict Button accepts named options only; position it through a wrapper instead of styling the Button from a feature.',
        remove:'Retire the legacy size branches and local visual overrides when their callers migrate. Move square Continue and Save to Regular Glass.',
        evidence:'857 Button sites include 111 explicit menus and 260 explicit items. The other 486 include prop spreads. Today standard is 36 px with 12/650 type and an 8 px radius. Segment is normally 40 px with 12/800 and hero is 44 px with 14/800. Compact even routes text actions through a fixed 32 px square.',
        plan:'Map compact to Small and standard, hero and standalone segment actions to Regular. Large is reserved for icon-only primary actions. Derive the four heights from the card badge, segment item, segment container and card Play. Use 14, 16 and 18 px glyphs on Badge, Small and Regular respectively. Icons stay a little larger than the labels; label and outline weight increase one step per size from a shared weight. Keep 28 px for Large. Use default Glass for surfaced actions. Clear has no fill, shadow, backdrop blur or glass renderer at rest or on hover. It has no additional press wash. Use one foreground transition for every label and icon. Scale every button to 1.08× on hover and keyboard focus. Use the same 5% white tint as segments and rows on hover and keyboard focus for every Glass action. Suppress movement with reduced motion. Preserve dedicated menu-row and selection feedback. Give icon-only actions an accessible name. Keep colour for danger and state. Leave the sliding selection inside SegmentedControl. Migrate triggerClass, class, material and iconSize overrides by use, then delete unused branches in the same change.',
        gate:'Verify all supported size, finish and content combinations first. Hold global replacement until long labels, disabled links, submit buttons, nested menus, forced colours and touch targets pass.',
        refs:['ui/components/MediaCard.svelte:910','src/app.css:16','ui/components/Button.svelte:14','ui/components/Button.svelte:57','ui/components/Button.svelte:157','ui/components/Icon.svelte:151','ui/components/PersistentPlayer.svelte:1237','src/app.css:180','src/app.css:220','src/app.css:564','src/app.css:1082','ui/materials/presets.ts:5','src/routes/planning/+page.svelte:70']
      },
      {
        id:'spacing',title:'Spacing & corners',summary:'Use one spacing scale for padding and gaps, with shared corners for pills, Glass, artwork and portraits.',
        states:scales.spacing.map(([name])=>name),
        keep:'Keep the 4 px segment inset, 8 px action gap, 12 px form gap and 18 px Glass corners. Nested rows keep the 15 px curve inside a 3 px frame.',
        change:'Use shared spacing steps for padding, margins and gaps. Give compact panels 16 px padding, dialogs 24 px and action groups 8 px gaps. Keep action pills, round portraits and artwork corners tied to their own roles.',
        remove:'Retire competing 14 px group gaps, 22 px dialog heading margins and per-feature panel corners. Keep safe areas, scrolling clearance and artwork masks responsive.',
        evidence:'The app uses matching numbers in unrelated local rules. Segment items and small actions both need 5 × 12 px padding. Report and chart panels use different corners and padding at the same width.',
        plan:'Define spacing once from a 2 px unit. Reuse the existing auth, menu, segment and artwork roles. Keep menu rounding aligned to the device pixel. Use the same tokens when reserving space for controls and their artwork masks.',
        gate:'Check shared token changes across all examples. Check wrapping, large text, compact width, keyboard rings, scrolling and touch controls before migration.',
        refs:['src/app.css:14','src/app.css:278','src/app.css:548','ui/components/DetailCard.svelte:61','ui/components/MediaCard.svelte:897','settings/settings-surface.css:5','ui/components/Shelf.svelte:587'],
      },
      {
        id:'typography',title:'Typography',summary:'Inter across Coast. Pick a role to compare size in pixels, weight, line height and tracking in the app.',
        states:scales.typography.map(([name])=>name),
        keep:'Keep Inter, existing headings and the distinction between a title, description and action. Keep 800 for selected segments and shelf headings.',
        change:'Use 12/800 for Regular button labels, 11.5/750 for Small and 11/700 for Badge. Keep the approved heights and padding. Keep 12/800 for selected segments and numeric badges. Keep 12/650 for inactive segments, fields and menu rows. Keep help at 500 and group headings at 700.',
        remove:'Retire the square Continue style and remove inherited heading tracking in service rows. Rounded hero Play moves from 14 px to 12 px and keeps weight 800. Keep the wide hero and responsive countdown for display content.',
        evidence:'Login, onboarding, Browse, Settings and personalisation use standalone segment actions at 12 / 800 with 19.2 px leading. Hero Play uses 14 / 800. Fields and menu rows share 12 / 650. The existing reference omits 500 and 700 from its weight list.',
        plan:'Keep the existing type tokens in app.css. Assign font, tracking and line height together by role. Keep labels the same between finishes of the same size. Let text wrap and preserve tabular countdown figures.',
        gate:'Check the rendered styles across all uses, long translations, text zoom and the 640 px hero breakpoint.',
        refs:['src/app.css:69','src/app.css:442','src/routes/ui-preview/Foundations.svelte:14','ui/components/Button.svelte:161','ui/components/MediaHero.svelte:348','ui/components/ProfileEditor.svelte:137','ui/components/CountdownDigits.svelte:7']
      },
      {
        id:'iconography',title:'Iconography',summary:'Choose a glyph size and inspect where it appears. Each side measures the rendered icon and its control.',
        states:scales.iconography.map(([name])=>name),
        keep:'Keep the 24-unit view box, supported outline/filled variants and original service marks. Legacy contexts retain their existing defaults until migrated.',
        change:'Icon owns four named size and stroke presets. Button selects one rather than overriding its SVG. Both finishes use the same scale. Button still owns hit area, padding and icon-to-label placement.',
        remove:'Remove the caption stroke override and caller-specific action glyph sizes. Keep inline marks and artwork placeholders separate from action sizes.',
        evidence:'Scoped CSS can override the size requested in markup. Caption chevrons declare 2-unit strokes but render at 3.5. The card More icon asks for 18 px but renders at 20 px. The media bar currently uses 28 px for its primary glyphs.',
        plan:'Resolve the rendered glyph from the shared control size. Preserve accessible labels, focus and hit areas. The two inline sizes convey context within a link or label. Artwork placeholders occupy their existing frames.',
        gate:'Check every size using keyboard, pointer and touch. Compare measured SVG width, control height, stroke, fill, disabled feedback and artwork contrast.',
        refs:['src/app.css:43','src/app.css:505','src/app.css:1060','ui/components/Icon.svelte:150','ui/components/Icon.svelte:202','ui/components/MediaCard.svelte:595','ui/cards/MediaCardMetric.svelte:61','ui/components/PersistentPlayer.svelte:1019']
      },
      {
        id:'fields',title:'Fields',summary:'Three field components become one. Keep the inline look and the existing validation.',
        states:['Account','Settings','Validation','Long text'],
        keep:'Keep the Field implementation and the approved InlineField appearance. Retain native input types, file selection, sliders and password requirements. Move help and requirements into the trailing validation button.',
        change:'Keep account and validation rows intact. Allow long text to wrap in place. Let the existing AuthSurface own grouped glass. Use the same label styling throughout, with shared secondary ink for placeholders, notes and Picker values. Use one live Field preview with type, wrapping, label, icon, optional note, validation and states on the right. Invalid is a state, not a separate variant.',
        remove:'Retire the extra wrapper APIs after preserving the inline layout and settings feedback in Field Item. Drop AccountFields’ branch between two field imports. Add no replacement wrapper.',
        evidence:'Outside preview routes there are 81 SettingsField tags, 19 InlineField tags and 24 Field tags, including wrappers calling each other. SettingsField wraps AuthSurface → InlineField → Field and passes a hint ID to its child. AccountFields switches the component for the same input.',
        plan:'Move the row icon and visible label into Field. Use one validation object and trailing button for help, requirements and results, with an accessible description. Make a parent group own one surface for several fields. Keep state, custom validity and submit rules in the caller. Preserve existing long-text input behaviour. Migrate the preview states to the surviving owner.',
        gate:'Go if the two wrappers can be deleted with no extra public field component. Test no-script forms, password managers, input errors, long labels, focus return, explicit hint IDs and screen-reader names. Avoid adding a prop per page.',
        refs:['ui/components/Field.svelte:16','ui/components/InlineField.svelte:16','settings/SettingsField.svelte:16','ui/components/AccountFields.svelte:56','settings/redesign/SettingsEditor.svelte:468','auth/ui/ProfileFields.svelte:5']
      },
      {
        id:'switches',title:'Switches',summary:'Toggle is a mode of Field Item with optional row content.',
        states:['Settings','Card editor','Trakt'],
        keep:'Keep the native checkbox, form name, checked binding, role and descriptions. Preserve paired import and export switches.',
        change:'Use the settings track and thumb in every Toggle, including Trakt. Keep provider colour on the service identity. Supply the label and optional hint as content. Put reset beside the label.',
        remove:'Consolidate the PreviewToggle and SettingsSwitch wrappers while keeping the settings switch design. Leave the reset action outside the checkbox label so it cannot flip the value accidentally.',
        evidence:'Outside preview routes there are 67 SettingsSwitch tags in 15 files and eight PreviewToggle tags in CardLayoutEditor. Both wrap Toggle. Each defines off, on, thumb and hover colours. AccessFields already renders bare Toggle controls in pairs.',
        plan:'Keep the native switch renderer private to Field Item and share the label treatment with its other modes. Render the full label as the hit target only when row content exists. Keep the bare switch for two-column permissions. Use Button for the sibling reset. Preserve the accessible description for both hint placements.',
        gate:'Go after checking form submission, controlled values, focus after reset, hidden descriptions, pending changes and paired Trakt columns. A reset must change only one preference.',
        refs:['ui/components/Toggle.svelte:15','settings/SettingsSwitch.svelte:20','ui/cards/editor/PreviewToggle.svelte:16','providers/trakt/AccessFields.svelte:74','settings/settings-surface.css:15']
      },
      {
        id:'choices',title:'Pickers',summary:'Picker is composed by Field, not exposed by Field Item.',
        states:['Profile audience','Card type','Expanded'],
        keep:'Keep PreviewSelect’s keyboard controls, visual options, pinned placement and ability to render above a dialog.',
        change:'Keep Picker as the only choice mode in Field. Render hints once and let the caller request the top layer when needed.',
        remove:'Consolidate the SettingsChoice wrapper and remove the duplicate hint once the shared picker provides it. Keep radio semantics in the shared Menu and preserve submitted form values.',
        evidence:'SettingsChoice accounts for 50 tags across 13 files outside preview routes. Its only picker is PreviewSelect, which already supports hints and disabled state. The wrapper sets topLayer and renders an aria-hidden copy of the hint. The card editor also uses this picker for previews and layout values.',
        plan:'Reuse the shared trailing feedback button for help and retain aria-describedby. Preserve value binding, explicit defaults, options with thumbnails, resets, live editors and menu fitting. Move the existing code once. Do not leave aliases at either old path.',
        gate:'Go after keyboard navigation, Escape, scroll, viewport resize and focus return match inside the sidebar. Check missing profile audience falls back to Friends without replacing explicit Private or Public.',
        refs:['settings/SettingsChoice.svelte:17','ui/cards/editor/PreviewSelect.svelte:54','ui/cards/editor/PreviewSelect.svelte:187','settings/redesign/SettingsEditor.svelte:653','ui/cards/editor/CardLayoutEditor.svelte:470']
      },
      {
        id:'badges',title:'Badges',summary:'Use the 28 px Badge size for More, card metrics and read-only metadata.',
        states:['Rating','Taste match','For You','Runtime','Several badges','Progress','Episode','Release','Credits','Activity','Status','Friends'],
        keep:'Keep the chosen corners, Glass, score meaning and personalisation. Ratings and taste scores open their existing actions. For You uses the shared shimmer with its artwork accent without entering Busy. Runtime and year use the shared Static mode and remain readable labels.',
        change:'Keep the card’s original 28 px height across More, rating, taste and metadata. Reuse the editor’s field icons, 14 px glyphs, 11/700 for plain labels, and Button feedback. Friends keep their avatars inside the same Glass pill. More uses the same 8 px of extra width as other icon pills.',
        remove:'Retire per-caller glyph sizes, fractional end padding and independent scale rules now that cards and buttons share one spring. Use the shared fade and scale when hover feedback is enabled. Press and focus remain for actionable badges only.',
        evidence:'MediaCard derives a 14 px radius from 16 px line height and 6 px padding. MediaCardMetric adds different end adjustments for rating and match. Static metadata uses slot-badge. Both participate in the same artwork sampling.',
        plan:'Render every pill through Button. Use a span for read-only metadata, a link for friend activity and buttons for actions. Move the overlay with the artwork. Account for the card scale when sizing the hovered pill and its Glass cutout. Let the slot reserve enough space for the new pill and menu. Retain the For You indicator and reduced-motion handling.',
        gate:'Check that More, rating, match, For You and metadata stay at 28 px when Small changes size. Check all four corners, long titles, missing metrics, keyboard activation, zoom, bright artwork, touch and simultaneous badges without covering Play.',
        refs:['ui/components/MediaCard.svelte:515','ui/components/MediaCard.svelte:710','ui/components/MediaCard.svelte:840','ui/components/MediaCard.svelte:897','ui/cards/MediaCardMetric.svelte:41','ui/cards/MediaCardMetric.svelte:71','ui/cards/layout.ts:41','ui/card-slots.ts:5','src/app.css:16']
      },
      {
        id:'rating',title:'Ratings',summary:'Give the centre of a star the full value. Match the preview, spoken label and saved rating.',
        states:['Centre of star 4','Left half','Enter','Remove'],
        keep:'Keep five stars, half steps, arrow keys, repeat-to-clear and the existing save operation. Preserve a specialised rating control.',
        change:'Assign the exact centre to the full star. Show the pending score and use it for both the accessible label and the saved value.',
        remove:'Remove the discrepancy between the visible target and the whole-number label. Avoid replacing stars with generic action pills.',
        evidence:'pointerRating tests a strict greater-than at half width. A centred click on star four yields 3.5, while keyboard activation after focus yields 4. The live region describes a preview but the individual star usually announces an integer.',
        plan:'Resolve preview, label and commit through one function. Retain the accessible group and explicit removal announcement. Share focus and disabled tokens with actions while preserving half-star geometry.',
        gate:'Go when centre and Enter both produce 4, the left half produces 3.5, arrows move by 0.5 and repeat or Delete clears once. Check cancellation and busy input.',
        refs:['ui/components/Rating.svelte:23','ui/components/Rating.svelte:67','ui/components/Rating.svelte:97','ui/components/ReactionActions.svelte:38']
      },
      {
        id:'interactions',title:'Interaction states',summary:'Share one feedback rule across regular buttons, icons and segments.',
        states:['Rest','Hover','Focus','Disabled'],
        keep:'Use the existing segment foreground as the reference. Keep the selected pill, row highlight and toggle track. Keep focus rings on other controls; standalone Button uses its hover look.',
        change:'Button ink uses the state scale documented on Button; leave the 75% Rest and full Hover treatment for the other controls. Use one 5% white tint for Glass buttons, unselected segments, menu rows, fields and switches. Glass actions raise their inner highlights and side shading by 10 percentage points. Keep Clear transparent on hover and the selection pill at 20%. Share an 8% wash for momentary press, independent of selection. Use the shared 320 ms spring for scale. Apply 45% once when disabled. Scale all four sizes to 1.08× on hover and focus for both Glass and Clear.',
        remove:'Remove icon-specific scale rules, 70% player opacity and 55% disabled segment rule. Keep selection independent of hover.',
        evidence:'SegmentedControl mixes white at 75% and sets disabled opacity to 55%. PersistentPlayer dims SVGs to 70% and scales controls to 1.08. Button overlays 8% white on Glass. Menu rows share the same 8% fill on hover and focus. Toggle and inline fields use different focus offsets to fit their containers.',
        plan:'Define one set of foreground, disabled, focus and timing tokens in app.css. Share them through Button, Icon and segment options. Keep selected items at full strength. Keep the hover treatment on Button focus, −2 px focus clearance in clipped rows and 2 px on the switch track. Keep the sliding indicator and row hit areas.',
        gate:'Compare computed colour, background, scale, opacity, press and duration across all supported button combinations. Check keyboard contrast, reduced motion, touch and disabled states before adoption.',
        refs:['src/app.css:32','src/app.css:180','src/app.css:220','src/app.css:458','src/app.css:550','ui/components/SegmentedControl.svelte:250','ui/components/Toggle.svelte:67','ui/components/Button.svelte:150','ui/components/PersistentPlayer.svelte:1253']
      },
      {
        id:'animations',title:'Animations',summary:'One shared set of transitions. Compare the same motion in the controls and layouts that use it.',
        states:motionExamples.map(example=>example.name),
        keep:'Keep the segment slide, switch movement, panel direction and button feedback. Preserve the way auth panels adjust height and prevent focus in outgoing content.',
        change:'Use 160 ms for fades, colour and press, 240 ms for moving controls and panels, and a shared 320 ms spring for cards, badges and buttons. Scale from the centre. Cards peak at 1.027× and settle at 1.02×. Buttons and badges peak at 1.107× and settle at 1.08×. Reduced motion changes state immediately.',
        remove:'Retire local timing, delay and competing scale curves. Account for the parent scale on card controls. Remove the extra opacity on player icons.',
        evidence:'Settings and auth panels use 300 ms. Settings page navigation uses 280 ms. The drawer enters over 340 ms after an 80 ms delay and exits over 210 ms. Profile fades use 180 ms. The shared CSS tokens define 160 ms and 240 ms. MediaCard supplies the 320 ms badge curve. Its artwork uses 1.03× with ease-out and profiles override it to 1.09×.',
        plan:'Share --fast, --motion and --ease across CSS and Svelte. Use --media-surface-hover-scale for cards and --action-hover-scale for buttons and badges. Both use --action-scale-motion. Keep the full spring duration on entry and exit. When the pointer or keyboard focus moves mid-bounce, start from the current scale and restore the shared duration if the browser shortens it. Keep the component in charge of direction, distance, focus restoration and disabled states.',
        gate:'Verify interrupted transitions, keyboard input, reduced motion, opening and closing in both directions and touch. Slow playback is for inspecting the review only.',
        refs:['src/app.css:32','ui/components/SegmentedControl.svelte:209','ui/components/Toggle.svelte:51','ui/cards/editor/PreviewSelect.svelte:345','auth/ui/SegmentPanels.svelte:15','ui/cards/editor/SettingsPanels.svelte:14','settings/page-motion.ts:1','settings/SettingsSidebar.svelte:30','auth/ui/ProfilePicker.svelte:131','ui/components/MediaCard.svelte:1121']
      },
      {
        id:'materials',title:'Materials',summary:'Glass is the only approved material. Clear means no surface.',
        states:['Account','Validation','Settings switch','Toast tint','Transport'],
        keep:'Preserve the account, validation and settings switch rows inside AuthSurface. These are the Glass references. Retain the renderer’s fallbacks and leave media controls transparent.',
        change:'Use the default Glass preset across After examples. On hover or keyboard focus, Glass actions lift the top highlight from 30% to 40%, the bottom from 20% to 30% and the sides from 80% to 90%. Keep the base fill, outer stroke and shadow unchanged. Check local fills and blur against that owner across the app. Keep provider identity, status colours and accessibility fallbacks.',
        remove:'Retire duplicate field blur and inset shadows as fields migrate. Drop the bespoke toast action tint. Remove material selection from Button callers.',
        evidence:'The approval register names Glass once. Default, Dark, Light and Prominent are presets under it. Button currently defaults to Dark for standard actions and the preset named clear for hero and segment. That preset still draws Glass. Field inputs outside menu rows have a separate 5 px blur. Toast adds a 12% action tint that rises to 23% on hover.',
        plan:'Replace the legacy reading inputs with the same Field used for accounts and the existing personalisation picker. Protect AuthSurface, segmented selection and sampled MediaCard controls. Check contrast on menus, Dialog popovers, rich Toast, ReviewCard and DetailCard when replacing Dark with the default. Keep the sidebar backdrop and progressive blur for separation. An “old” folder alone cannot identify a retired design.',
        gate:'Go for eliminating duplicate surface rules. Verify contrast on light and dark artwork, forced colours, reduced transparency and Liquid glass off. Check Clear never starts a renderer. Keep the renderer’s fallback paths.',
        refs:['src/routes/ui-preview/reference.ts:103','ui/materials/MaterialTweaker.svelte:19','ui/materials/presets.ts:5','ui/materials/glass.ts:286','auth/ui/AuthSurface.svelte:22','src/app.css:285','ui/work-menu/ReadingCommands.svelte:91','ui/components/Button.svelte:58','ui/components/Button.svelte:129','ui/components/Toast.svelte:186','ui/components/Dialog.svelte:205','ui/components/ReviewCard.svelte:18','ui/components/DetailCard.svelte:37','settings/SettingsSidebar.svelte:118']
      },
    ]
  },
  {
    name:'Components',
    description:'Groups of elements that work together, such as a card, a menu or a dialog footer.',
    items:[
      {
        id:'cards',title:'Media cards',summary:'Keep Play centred and reserve space for More so badges fit across card shapes.',
        scope:'Overlay layout', uses:['buttons','spacing','animations'],
        states:['Poster','Banner','No artwork','Square','Circle','Fanart'],
        related:[{label:'Badge layout',id:'badges',state:4}],
        keep:'Keep MediaCard, Shelf, caption preferences, search identity and the artwork fallback. Leave the artwork link separate from its actions.',
        change:'Reserve the centre for Play and the top corner for More. Let the two badges in each row share the remaining width. Give short banners enough height to fit the controls.',
        remove:'Remove fixed corner widths that let long labels crowd the opposite corner. Keep each badge in its assigned position.',
        evidence:'MediaCard renders a play link or button, a separate menu trigger and hidden menu controllers. Its 58 px default becomes 44 px on banners. The sampled menu mask derives its width from two badge radii and a 9 px bridge. DetailCard also requests card-menu-pill.',
        plan:'Drive artwork sampling and badge clearance from the shared action sizes. Allow the layout to grow to fit the controls. Preserve openAt, primaryAction, reload links, bulk selection and pointer admission. Keep IdentityCard and PartyCard separate. Both already compose CardBackground. Keep review and detail expansion in CardExpansion.',
        gate:'Compare narrow banners, posters and cards without artwork. Can you still reach Play, open More and read the badges without overlap? Check keyboard reveal and touch.',
        refs:['ui/components/MediaCard.svelte:557','ui/components/MediaCard.svelte:728','ui/components/MediaCard.svelte:898','ui/components/MediaCard.svelte:987','ui/components/MediaCard.svelte:1002','ui/components/DetailCard.svelte:48','ui/shelves/search.svelte.ts:34','ui/components/CardBackground.svelte:1']
      },
      {
        id:'menus',title:'Context menus',summary:'Move Arrange and list management into More. Leave filtering and reset in Filters.',
        scope:'Command placement', uses:['buttons','animations'],
        states:['Profile list','Owned list','Planning','Filter rows'],
        keep:'Keep the shared menu controller for nesting, focus and dismissal. Filters, row actions and admin overrides now share one entry.',
        change:'Show Arrange and the permitted list command under More. Show Filters only when filter groups exist.',
        remove:'Stop routing list management through the filter trigger. Leave permission checks and delete confirmation with the list owner.',
        evidence:'Shelf passes adapter actions through RowFilter in both header layouts. The custom grid adapter supplies Delete list when ondelete exists or Manage list for a profile. Planning points to Plan while ScreenActions nests Plan to watch under Share.',
        plan:'Use the same menu actions in both shelf header layouts. Keep permissions and command handlers with the list. The planning hint shows the existing path to Plan to watch.',
        gate:'Go for custom grids only. Verify Arrange, read-only lists, bulk selection, Reset filters, keyboard return, mobile drill-in and cancellation of pending submenu reads.',
        refs:['ui/context-gesture.ts:1','ui/components/Button.svelte:129','ui/components/Shelf.svelte:327','ui/components/Shelf.svelte:420','ui/components/RowFilter.svelte:42','ui/controls/menu.svelte.ts:1','ui/shelves/list.svelte.ts:192','ui/controls/menu.svelte.ts:1','src/routes/planning/+page.svelte:76','ui/work-menu/ScreenActions.svelte:641']
      },
      {
        id:'feedback',title:'Notification actions',summary:'Compare the notification, inbox and error actions that use the same Button.',
        states:['Notification','Inbox','Report error'],
        keep:'Keep the rich glass deck, artwork, avatars, live announcements, persistent notices and separate inbox read state. NotificationToasts stays in the app shell.',
        change:'Use one small action size for Retry, View and Dismiss. Give the close icon a full target and let actions wrap below long messages.',
        remove:'Retire the plain toast layout only after Rich notifications becomes standard and the flag is retired. Consolidate the 24 px close override, extra action tint and report retry styling.',
        evidence:'Toast overrides the icon target to 24 px and the rich action to compact height. NotificationInbox adjusts button padding again. ReportView uses a native control-subtle button. The toast host already yields the top layer to open menus and pickers.',
        plan:'Keep both flag paths working during rollout. Apply shared actions to rich notifications. Keep retry coalescing, hidden states, focus restoration, timed versus persistent notices and modal hosts where they are. Leave clickable toast copy and nested avatar links separate.',
        gate:'Go after checking 44 px coarse targets, long errors, retry while busy, dismissal during a retry, and simultaneous dialog, menu and toast visibility.',
        refs:['ui/components/Toast.svelte:95','ui/components/Toast.svelte:186','ui/components/NotificationInbox.svelte:191','analytics/ReportView.svelte:79','ui/controls/notification-toasts.ts:9']
      },
      {
        id:'dialogs',title:'Dialog actions',summary:'Put the safe action first and the action that confirms the change last.',
        scope:'Action order', uses:['buttons','spacing'],
        states:['Disconnect','Remove entry','Save schedule'],
        keep:'Keep descriptive verbs, danger colour, pending states and the existing confirmation steps. Keep each feature’s callback.',
        change:'Have FormActions put Cancel or Keep connected before the action that submits the form. Keep the same order when the row wraps.',
        remove:'Remove feature-specific footer orders so keyboard and visual order agree.',
        evidence:'FormActions appends its optional Cancel after children. WorkMenu places Cancel before Remove entry. ConnectionCard puts Disconnect before Keep connected. Dialog may focus the first enabled action, so this order affects keyboard behaviour.',
        plan:'Use the existing FormActions slot for the submit action. Render the optional cancel action first. Keep form ownership, explicit button types, disabled reasons and Escape behaviour.',
        gate:'Go for consistent order after reviewing initial focus. Verify Enter cannot trigger unintended removal, Tab order matches visual order and a failed submit preserves the form.',
        refs:['ui/components/FormActions.svelte:1','ui/components/Dialog.svelte:50','ui/components/ConnectionCard.svelte:322','ui/components/WorkMenu.svelte:98','ui/components/JobSchedule.svelte:472','ui/components/QueueList.svelte:56']
      },
    ]
  },
  {
    name:'Compositions',
    description:'Sections built from components, including drawers, shelves, editors and flows.',
    items:[
      {
        id:'sidebars',title:'Sidebars',summary:'Use the Settings header in Browse. Keep the title centred whether or not Save is present.',
        scope:'Header layout', uses:['buttons','spacing','animations'],
        states:['Browse','Settings','Saving'],
        keep:'Both drawers already use SettingsSidebar. Keep left and right entry, native dialog focus, progressive blur and the preview dock.',
        change:'Reserve equal space on either side of the title. Back stays on the left and the right slot stays available for Save.',
        remove:'Remove the separate Browse column layout. Leave the middle slot flexible for a title or picker.',
        evidence:'Browse uses settings-chrome with a segment back button. SettingsOverview adds settings-page-controls and settings-chrome-button. CardLayoutEditor builds the latter again around a picker. The shared settings stylesheet already calculates reset clearance and control widths.',
        plan:'Reuse the Settings header grid in Browse. Keep the existing drawer content, navigation and medium selection handlers.',
        gate:'Compare Browse with Settings and Saving. Check that the title stays centred, Back and Save remain reachable and long titles fit at narrow widths.',
        refs:['ui/panels/BrowseSidebar.svelte:49','settings/SettingsOverview.svelte:161','settings/redesign/SettingsEditor.svelte:689','settings/SettingsSidebar.svelte:50','settings/SettingsSidebar.svelte:76','settings/settings-surface.css:55','ui/cards/editor/CardLayoutEditor.svelte:464','ui/components/Header.svelte:140']
      },
      {
        id:'onboarding',title:'Onboarding',summary:'Show what Trakt will import and whether exports are enabled before the user connects.',
        scope:'Trakt disclosure', uses:['fields','buttons'],
        states:['Services','Required','First admin','Login'],
        keep:'Keep the current sync defaults, required-provider rules and setup flow.',
        change:'Show a summary of the selected import categories and export status above Connect Trakt.',
        remove:'Remove the need to connect before seeing what the first sync will do.',
        evidence:'Services submits hidden AccessFields before linked preferences appear. A fresh account defaults to history, progress, ratings, watchlist and recommendations. Existing connections can supply different values. ConnectionCard already exposes permissions before linking.',
        plan:'Derive the disclosure from the submitted sync object, including reconnect choices. Keep required-provider rules, progressive form submission and the no-services skip. Preserve the separate admin and TMDB forms and busy announcements.',
        gate:'Check optional and required connections, reconnects, no providers and no-script submission. The summary must match the submitted preferences.',
        refs:['src/routes/onboarding/Services.svelte:116','src/routes/onboarding/+page.svelte:85','providers/trakt/access.ts:40','providers/contracts.ts:176','server/auth/onboarding.ts:182','src/routes/setup/+page.svelte:94','ui/components/ConnectionCard.svelte:290']
      },
      {
        id:'profiles',title:'Profile picker',summary:'Make the portrait and name one link, with a single keyboard stop per profile.',
        scope:'Profile links', uses:['cards','animations'],
        states:['Focus','PIN required','No image'],
        keep:'Keep the profile URL, PIN indicator, managed account rules and verification flow. Both parts already reach the same destination.',
        change:'Give the image and name one link and one focus ring. Announce the name and PIN requirement once.',
        remove:'Remove the second same-destination link. Avoid placing another interactive target inside the artwork link.',
        evidence:'ProfilePicker builds profileHref once, passes it to a person MediaCard, then renders a sibling profile-name anchor with that same URL. Keyboard users encounter two links. The highlighted profile switches to an inert grid during verification.',
        plan:'Use one anchor around a non-interactive artwork rendering and its caption. Preserve hover and focus on the list item, the selection animation and the existing PIN or password branch. Keep Avatar for compact identity contexts.',
        gate:'Go if one Tab reaches each profile and either visible part follows the same URL. Check linked profiles, protected profiles, failed images, Back, keyboard activation and management mode.',
        refs:['auth/ui/ProfilePicker.svelte:186','auth/ui/ProfilePicker.svelte:77','ui/components/MediaCard.svelte:677','ui/components/Avatar.svelte:12']
      },
      {
        id:'personalise',title:'Personalisation',summary:'Try Toggle and Select in the card editor. Reset one value, then check the live preview.',
        states:['Edited','Defaults','Saved'],
        evidence:'The card editor uses the shared Toggle and Select with a reset beside each changed value. The whole-layout reset remains separate.',
        gate:'Check that resetting one value affects only its own preview and that focus returns to the control. Try the defaults and saved layouts.',
        refs:['settings/SettingsChoice.svelte:18','settings/SettingsSwitch.svelte:20','ui/cards/editor/PreviewToggle.svelte:16','ui/cards/editor/PreviewSelect.svelte:181','ui/cards/editor/CardLayoutEditor.svelte:640','ui/cards/editor/PreviewDisclosure.svelte:15','settings/SettingsGroup.svelte:29']
      },
      {
        id:'empty',title:'Empty shelves',summary:'Show one next step when the whole library is empty. Keep filtered results in their own shelves.',
        scope:'Empty overview', uses:['cards','buttons'],
        states:['Tracking only','Filtered'],
        keep:'Keep Shelf’s loading, error and filtered states distinct. Keep configured sections and all existing capability checks.',
        change:'Collapse empty server-only rails on the tracking-only overview. Compose one EmptyState with an available next action.',
        remove:'Remove repeated empty messages when the member has no server library. Keep explicit empty results after filtering.',
        evidence:'For You explicitly sets hideEmpty to false on progress, requests when enabled, and recent titles. The library-feed adapter supplies a separate message for each. Discover offers setup for an unconfigured Watch admin but the enabled Listen and Play paths rely on DynamicFeed.',
        plan:'Use existing member capabilities and resolved results. Offer Discover only for enabled sources, otherwise offer an available search or tracking path. Keep empty results visible in expanded views. Avoid adding provider requests to decide presentation.',
        gate:'Go for confirmed empty overviews. Check deferred loads, permission failures, refresh, filtered lists, newly added items and accounts without a discovery source. Do not infer missing access from zero results.',
        refs:['src/routes/for-you/+page.svelte:55','ui/shelves/library-feed.svelte.ts:84','ui/components/Shelf.svelte:345','src/routes/discover/+page.svelte:49','ui/components/EmptyState.svelte:1']
      },
      {
        id:'reading',title:'Reading forms',summary:'Try Field and Select in a progress dialog. Completion stays explicit even on the last page.',
        states:['Reading','Last page','Completed','Invalid entry'],
        evidence:'ReadingCommands binds the state picker and both page fields to the existing progress form. The footer follows Dialog actions.',
        gate:'Try the last page, an omitted total and an invalid entry. Check that only an explicit choice sets Completed.',
        refs:['ui/work-menu/ReadingCommands.svelte:78','reading/model.ts:15','ui/components/InlineField.svelte:16','ui/components/Field.svelte:41','ui/work-menu/GameCommands.svelte:114','ui/work-menu/MusicCommands.svelte:69','ui/components/SubtitleSearchDialog.svelte:13']
      },
      {
        id:'player',title:'Media bar',summary:'Try the shared Clear actions in the player and the next episode screen.',
        states:['Playing','Paused','Hover','Next episode'],
        keep:'Keep the timeline, gestures, visibility timers, track menus and player state in PersistentPlayer. Keep the post-play countdown independent.',
        change:'Use Clear throughout the media bar. Play, Pause and Stop use Regular. Seek, volume and utility actions use Small. Regular uses 18 px icons and Small uses 16 px. Keep the existing glyph shapes and focus ring. Use the same segment fade as text actions.',
        remove:'Remove player-only sizing, radius, scale and 70% SVG opacity. Use the shared 320 ms spring for the existing 1.08× scale.',
        evidence:'The player already uses Button but overrides it to 32 × 44 with 36 px primary widths and 44 px widths on coarse pointers. It dims individual SVGs. NextEpisodeScreen builds Skip this item and Retry separately and has a gesture area for Progress.',
        plan:'Move only action surfaces into Button. Share visual focus with MediaHero and Reader. Leave the transport grouping, sequence IDs, seek range, audio mode and the invisible Progress gesture target alone.',
        gate:'Hold until full-screen, compact audio, long timestamps, subtitles, picture-in-picture and next-episode handoff fit. Test keyboard seek, touch, busy state and the quality menu over a persistent toast.',
        refs:['ui/components/PersistentPlayer.svelte:1013','ui/components/PersistentPlayer.svelte:1237','ui/components/PersistentPlayer.svelte:1256','ui/components/NextEpisodeScreen.svelte:137','ui/components/MediaHero.svelte:233','ui/components/PlaybackQualityMenu.svelte:55','reading/Reader.svelte:1']
      },
      {
        id:'providers',title:'Connections',summary:'Put each Save beside its preference and keep sync options together under one Save.',
        scope:'Save placement', uses:['fields','buttons','dialogs'],
        states:['Live activity','Sync','Busy'],
        keep:'Keep provider-specific permissions, independent saves and the disconnect impact check. Keep OperationProgress for active scans.',
        change:'Pair each standalone preference with its own Save. Keep the import and export matrix together, with one Save for that group. Identify each action by the preference it updates.',
        remove:'Remove detached action rows for single preferences. Keep separate updates independent.',
        evidence:'ConnectionCard has separate updates for imports, tracking, watch removals, live activity and Trakt sync. The provider header is also a native disclosure row. ServiceHeader has a related row with optional actions and its own provider tint.',
        plan:'Keep each save handler, busy state and permission check with its original provider. Keep the disconnect confirmation separate.',
        gate:'Go for presentation only. Verify a change writes exactly one preference, read-only providers cannot submit, retry keeps entered choices and disconnect still previews its effect.',
        refs:['ui/components/ConnectionCard.svelte:194','ui/components/ConnectionCard.svelte:218','ui/components/ConnectionCard.svelte:308','auth/ui/ServiceHeader.svelte:20','settings/redesign/AdminInviteSettings.svelte:97','providers/trakt/AccessFields.svelte:1']
      },
      {
        id:'insights',title:'Insights',summary:'Explain scores and delayed totals next to the numbers, with the right wording for a single result.',
        scope:'Metric explanations', uses:['typography'],
        states:['Taste match','Search totals','One result'],
        keep:'Use the grid for headline numbers and rows for details. Keep charts in ChartView. Preserve sparse and unknown values.',
        change:'Use the metric detail slot to distinguish prediction from evidence and explain why recent searches can appear before daily totals.',
        remove:'Replace “held out” with plain language and remove fixed plural suffixes from counts.',
        evidence:'TasteMatch already shows two distinct metrics. Engagement reports combine daily counts and retained events and append “searches” to every count. Activity uses a plural helper while media progress selects a plural unit in advance.',
        plan:'Keep calculations untouched. Explain the title exclusion only when withheld is set. Apply singular and plural rules for zero, one and many. Keep chart drill-down links, unknown values and keyboard selection.',
        gate:'Go for copy and count formatting. Check absent scores, withheld titles, sparse histories, one result and delayed aggregation. Avoid implying a refresh time the server does not guarantee.',
        refs:['profile/TasteMatch.svelte:59','ui/components/MetricGrid.svelte:1','analytics/engagement-reports.server.ts:101','analytics/activity-reports.server.ts:58','ui/insights/media.ts:31','analytics/ActivityChart.svelte:131']
      },
      {
        id:'reference',title:'UI reference',summary:'Review each shared design once. Keep feature workflows and examples with their owners.',
        scope:'Library consolidation', uses:['fields','buttons'],
        states:['Elements','Components','Compositions'],
        keep:'Keep distinct behaviour such as seeking, rating, navigation and form submission. Keep original examples, source links and approval records.',
        change:'Merge Inline Field into Field Item and review passive progress alongside Operation Progress. Keep feature controls with their owners.',
        remove:'Retire duplicate listings only. Keep feature logic, including validation, permissions, cancellation and toast delivery.',
        evidence:'The current 100 entries mix registered components and examples. The original sections contain 16 elements, 38 components and 46 compositions including unsorted entries. The previous sorting pass moved entries between sections but kept all 100.',
        plan:'Use one public entry for each shared design. For example, Menu owns row artwork controls. Shelf shows dynamic recommendations as a usage example. Both remain interactive. A mixed status means the examples have different approval records.',
        gate:'Check each destination and the behaviour it retains. Review the affected controls in Inventory. This comparison documents their destinations. No approval transfers from one example to another.',
        refs:['src/routes/ui-preview/catalog.ts:10','src/routes/ui-preview/catalog.ts:116','src/routes/ui-preview/catalog.ts:137','src/routes/ui-preview/reference.ts:102','scripts/ui-inventory.ts:1','tests/ui-reference.test.ts:1']
      },
    ]
  },
];
// A comparison can illustrate a decision without adding another vote.
// Keep the original hashes so saved links still open the exact example.
const examples = exampleGroups.flatMap(group=>group.items);
// Feature-specific changes belong to the component that owns the behaviour.
// A feature demo is not a second set of component variants.
const changeOwners={
  buttons:['Button'],badges:['Button','MediaCard'],fields:['FieldItem'],switches:['FieldItem'],
  choices:['FieldItem'],rating:['FieldItem'],iconography:['Label'],
  cards:['MediaCard'],dialogs:['FormActions'],empty:['EmptyState'],insights:['MetricGrid'],
  menus:['Shelf'],sidebars:['settings.sidebar'],spacing:['Spacing'],typography:['Typography'],
  animations:['Motion'],interactions:['Motion'],feedback:['Toast'],
  reading:['FieldItem'],personalise:['FieldItem'],
  player:['PersistentPlayer'],onboarding:['onboarding.services'],
  profiles:['ProfilePicker'],providers:['ConnectionCard']
};
const foundations=[
  {id:'Spacing',title:'Spacing & corners',preview:'spacing'},
  {id:'Typography',title:'Typography',preview:'typography'},
  {id:'Motion',title:'Motion & states',preview:'animations'}
].map(item=>({...item,section:'elements'}));
const labelMigrations={
  Icon:'Use Label in icon-only mode. Keep the glyph renderer and its artwork internal.',
  Heading:'Use the Heading size in Label inside a semantic heading. Retire the separate Row, Page and Title variants; keep page layout and controls with their owner.',
  Brand:'Use Label with the Coast mark, with or without the wordmark. Keep the original asset.',
  TextLink:'Use Label’s native link mode for destinations. Keep disclosure and dialog actions in a real Button.'
};
const fieldOriginals = [
  ['FieldSelect','Legacy native select','select','Use Field’s Picker for choices. Preserve the named form value when migrating existing native selects.'],
  ['FieldFile','File field styling','file','Keep native file selection in Field Item. Only the presentation changes.'],
  ['FieldRange','Range field styling','range','Keep the native slider and keyboard controls in Field Item. Only the presentation changes.'],
  ['FieldInvalid','Validation styling','invalid','Keep the original validation rules and accessible errors. Use shared Field Item feedback.']
].map(([id,title,scenario,reason])=>({
  id,title,reason,action:'Merge',target:id==='FieldSelect'?'Field':'FieldItem',sources:['src/lib/ui/components/Field.svelte'],
  preview:[{id:'library',state:0,reference:'Field',scenario,label:title}]
}));
// Both presentations share Toast.svelte. The flag also selects the stack layout.
const plainToast={
  id:'PlainToast',title:'Plain toast layout',action:'Merge',target:'Toast',
  sources:['src/lib/ui/components/Toast.svelte','src/lib/ui/components/NotificationToasts.svelte','src/routes/+layout.svelte','src/lib/features.ts'],
  reason:'Only the rich=false presentation is proposed for retirement. Keep it working until Rich notifications is standard. Keep the shared renderer, queue, modal host and delivery logic.',
  preview:['success','error'].map(scenario=>({id:'library',reference:'Toast',scenario,state:0,label:scenario}))
};
const inventoryEntries=[...inventory.entries.map(entry=>entry.id==='Toast'
  ? {...entry,title:'Rich glass toast',reason:'Keep the glass presentation and shared Toast renderer. See Plain toast layout for the older appearance.',
    preview:[{id:'feedback',state:0,label:'Retry'},{id:'feedback',state:1,label:'View'}]}
  : Object.hasOwn(labelMigrations,entry.id)
  ? {...entry,action:entry.sourceApproved?'Reuse':'Merge',target:'Label',reason:labelMigrations[entry.id],
    ...(entry.id==='Heading'?{preview:['Row','Page','Title'].map((label,state)=>({id:'library',design:'Heading',state,label}))}:{})} : entry.id==='editor.picker' ? {...entry,title:'Personalisation picker',
    reason:'Keep the personalisation picker as the basis for Field. Consolidate its standalone API while retaining editable values, resets, placement and keyboard behaviour. Preserve the submitted form value when moving legacy native selects to Picker.'}
  : entry.id==='Toggle' ? {...entry,title:'Toggle',target:'FieldItem',
    reason:'Reuse the native switch and its bindings in Field Item. Keep the settings track and thumb, optional caption and keyboard behaviour.'}
  : entry.id==='Rating' ? {...entry,action:'Merge',target:'FieldItem',
    reason:'Rating is an Action group in Field Item. Preserve half-star input, named keyboard targets, and repeat-to-clear.'}
  : entry.id==='InlineField' ? {...entry,target:'FieldItem',reason:'Keep the inline input layout, label and focus behaviour in Field Item. Field owns grouped glass.'}
  : entry.id==='settings.controls' ? {...entry,split:{...entry.split,field:'FieldItem',choice:'Field',switch:'FieldItem'}} : entry),...fieldOriginals,plainToast].map(groupEntry);
// These wrappers are listed in the form-control reduction, not separately in the 100-entry catalogue.
const formWrappers=[
  ['SettingsField','Settings Field wrapper','FieldItem','settings/SettingsField.svelte','fields',1,'Keep the inline and stacked layouts, visible label and linked hint in Field Item. Field supplies the glass surface.'],
  ['SettingsChoice','Settings Choice wrapper','Field','settings/SettingsChoice.svelte','choices',0,'Reuse the existing personalisation picker in Field. Preserve top-layer placement, binding, descriptions and keyboard behaviour. Remove only the duplicate wrapper and hint.'],
  ['PreviewToggle','Preview Toggle wrapper','FieldItem','ui/cards/editor/PreviewToggle.svelte','switches',1,'Share the Field Item switch with Settings. Keep the card editor’s live binding and independent reset action.'],
  ['SettingsSwitch','Settings Switch wrapper','FieldItem','settings/SettingsSwitch.svelte','switches',0,'Keep the Settings track and thumb as the shared Field Item switch. Preserve the native checkbox, row label, description placement and disabled state.']
].map(([id,title,target,path,sample,state,reason])=>({id,title,target,reason,action:'Merge',sources:['src/lib/'+path],preview:[{id:sample,state,label:title}]}));
const entryFor=id=>inventoryEntries.find(e=>e.id===id);
const notesFor=id=>examples.filter(e=>changeOwners[e.id]?.includes(id));
const relatedEntriesFor=id=>[...inventoryEntries,...formWrappers].filter(e=>e.action!=='Keep'&&e.target===id);
const approvedInventory = new Set(['Button','Label','Field','FieldItem','SegmentedControl','editor.disclosure','WorkMenu']);
for(const entry of [...inventoryEntries,...formWrappers]){
  if(entry.action==='Merge'&&!approvedInventory.has(entry.target)){
    entry.reason='Hold for design approval. '+entry.reason;
  }
}
const newReview=(item,preview)=>{
  const changes=notesFor(item.id),relatedEntries=relatedEntriesFor(item.id);
  if(item.id==='SegmentedControl')changes.unshift({
    title:'One rail',
    change:'The same rail automatically loops only when its contents overflow. Turn on optional shared Button arrows where paging helps; they only appear when needed.',
    keep:'Apply the shared Button spring to the rail as one group, never to a segment on its own. The pill snaps to the hovered or keyboard-focused item without changing selection, and keeps its shared 5% Button hover tint anywhere inside the rail, including its padding. Focus uses the same tint. Press uses 15%. The idle pill is clear; dim unselected labels until the rail is hovered or focused. Labels use Button opacity. The selected label uses the shared shimmer, and only the pressed label uses Button’s content blur.',
    remove:'Separate standard and carousel modes, duplicate keyboard stops and consumer-owned arrow buttons.'
  });
  if(item.id==='WorkMenu')changes.unshift({
    title:'One menu system',
    change:'Media actions and row or Library filters share the same menu layout. Compact Field Items handle row choices, with artwork overrides inside Admin.',
    keep:'Filter behavior is owned by each data source, not the menu. Only show supported filters, retain source-backed selections and keep administrator actions role-gated.'
  });
  if(item.id==='editor.disclosure')changes.unshift({
    title:'Disclosure with shared Field rows',
    change:'Standard gives each Field Item its own glass, with the gap between glass edges matching a Field’s inner frame padding. Grouped expands the same glass frame, with the Picker timing and normal spacing between Field Items.'
  });
  if(item.id==='Dialog')changes.unshift({
    title:'One glass dialog, two widths',
    change:'Standard and Wide use the approved dark glass, Heading Label, and shared Button actions. Width follows the workflow, not a separate design. Alert is compact, with Cancel and Continue in glass and no separate close button.',
    keep:'Use real dialog focus and escape behavior. Long content scrolls between the heading and actions. Reader, card expansion, media detail and popovers keep their own layout.'
  });
  if(item.id==='account.surface')changes.unshift({
    title:'Glass frame only',
    change:'One shared glass frame with no built-in rows, actions or divider.',
    keep:'Use a divider only between groups that need separation. Field and Disclosure own their expansion and content.',
    remove:'Anchor is layout, not glass. Expandable groups, invite content and divider examples are not material variants.'
  });
  if(item.id==='Field')changes.unshift({
    title:'Glass container',
    change:'Field supplies one shared Glass container for one or more <a href="index.html?view=inventory#FieldItem">Field Items</a>. It does not own their labels, input values, padding, or validation.'
  });
  if(item.id==='FieldItem')changes.unshift({
    title:'Row element',
    change:'Field Item owns the content, input type, row spacing, and states. Action group gives rating, reactions and main actions the same horizontal slots. Use <a href="index.html?view=inventory#Field">Field</a> to group the rows in Glass.'
  });
  return {...item,preview,changes,relatedEntries,approval:approvedInventory.has(item.id)?'approved':undefined,
    summary:item.id==='Field'?'Shared glass container for one or more Field Items.':item.id==='Button'?'Badge, Small, Regular and Large. Glass or Clear. Large is icon only.':
      changes[0]?.summary??(relatedEntries.length?'Related controls and examples are listed below.':'')};
};
const sampleFor=id=>examples.find(e=>e.id===id);
// Keep the interaction-state samples on Motion, but in the same state selector.
const motionNote=sampleFor('interactions');
const motionPreview={...sampleFor('animations'),related:motionNote.states.map((label,state)=>({label,id:'interactions',state}))};
const shared=[...inventory.designs.filter(item=>!Object.hasOwn(labelMigrations,item.id)&&!['editor.picker','Toggle','ChoiceGroup','RowFilter','Rating'].includes(item.id)),...foundations].map(item=>{
  if(item.preview)return newReview(item,item.id==='Motion'?motionPreview:sampleFor(item.preview));
  const refs=(item.ids??[item.id]).flatMap(id=>entryFor(id)?.sources??[]);
  const preview={...item,refs,states:Object.keys(item.variants)};
  if(item.id==='Toast')preview.refs.push(...plainToast.sources,'src/lib/ui/controls/notification-toasts.ts','src/lib/ui/controls/ModalToastHost.svelte');
  if(item.id==='Field'){
    preview.states=['Field',...globalThis.coastFieldPreview.fieldStates];
    preview.variants={Field:{id:'field-grid',state:0}};
  }

  if(item.id==='account.surface'){
    preview.states=['Glass frame'];
    preview.variants={'Glass frame':{id:'glass-surface',state:0}};
  }

  if(item.id==='editor.disclosure'){
    preview.states=['Disclosure row'];
    preview.variants={'Disclosure row':{id:'disclosure-grid',state:0}};
  }

  if(item.id==='WorkMenu'){
    item={...item,title:'Menu'};
    preview.states=['Live menu'];
    preview.variants={'Live menu':{id:'menu-inventory',state:0}};
    preview.refs=[...preview.refs,'src/lib/ui/components/RowFilter.svelte','src/lib/ui/components/ChoiceGroup.svelte','src/lib/ui/components/RowStyleMenu.svelte'];
  }

  if(item.id==='SegmentedControl'){
    preview.states=['Segmented control'];
    preview.variants={'Segmented control':{id:'segment-grid',state:0}};
  }

  // Menu is a use; icon-only is a content option. Keep old fixture indexes intact.
  if(item.id==='Button'){
    const rest=preview.states.length;
    preview.states.push('Rest','Active');
    preview.order=[rest,...preview.states.flatMap((label,index)=>['Menu','Icon only','Rest'].includes(label)?[]:[index])];
  }
  // Long overlapping badges are a card state, not a second MediaCard gallery.
  if(item.id==='MediaCard')preview.related=[{label:'Long badges',id:'badges',state:4}];
  return newReview(item,preview);
});
const fieldItemReview=newReview({id:'FieldItem',title:'Field Item',section:'elements'},{
  id:'FieldItem',title:'Field Item',refs:entryFor('Field')?.sources??[],
  states:['Field Item',...globalThis.coastFieldPreview.fieldStates],
  variants:{'Field Item':{id:'field-item-grid',state:0}}
});
const labelReview={
  ...newReview({id:'Label',title:'Label',section:'elements'}, {
    id:'Label',title:'Label',refs:[],states:['Sizes & content'],
    variants:{'Sizes & content':{id:'labels',state:0}}
  }),
  changes:[{
    title:'Label',
    change:'<strong>One content element.</strong> Use text, an icon, or both. Badge, Small, Regular and Large share one type and glyph scale. Heading uses 20 px type at weight 800 and the same 28 px glyph and 2.5 outline stroke as Large. It is for labels inside semantic headings, not a Button size. Icon-only labels can be decorative or given a name when the glyph itself conveys meaning. When a label with both icon and text runs out of room, text truncates with an ellipsis and the icon keeps its full size.',
    keep:'<strong>Parent owns behaviour.</strong> Button still controls focus, states, padding, hit area and disabled behaviour. An href gives Label a native link with a default chevron. Link text matches Button’s 70% resting ink. The resting chevron is 40%; both rise to 80% on hover or focus. Pointer hover also starts the shared sweep. Press uses Button’s 60% ink and content blur without adding a fill. Plain icon-and-text labels can lead or trail and use a named spacing preset: Default, tighter Button, or roomier Field. Spacing changes only the icon–text gap. Links always trail. Inline chevrons follow Heading’s visual icon-to-text proportion with a consistent 4 px visible gap. Link chevrons use a 3.5 unit stroke except Heading, which stays at 2.5. Plain labels use 80% ink. Danger switches only the ink colour. Busy rows automatically use one shared shimmer sweep, with the link chevron hidden without shifting the text. The row owns loading, not Label. Plain headings and the Coast mark do not shimmer by default.',
    remove:'Retire the standalone Icon, Brand, Text Link and Heading entries, including the old Heading variants. Their content moves to Label; their artwork and interaction semantics are not deleted.'
  }]
};
shared.push(labelReview,fieldItemReview);
// Restore independent surfaces from the original reference instead of
// marking them approved or treating the feature that uses them as a variant.
for(const [id,title,section] of [
  ['editor.separator','Divider','elements'],
  ['Header','Header','compositions'],

]){
  const entry=entryFor(id);
  const variants=Object.fromEntries(entry.states.map(scenario=>{
    const label=scenario==='default'?title:scenario.replace(/(^|[-.])([a-z])/g,(_,gap,letter)=>(gap?' ':'')+letter.toUpperCase());
    return [label,{reference:id,scenario}];
  }));
  shared.push(newReview({id,title,section},{id,title,states:Object.keys(variants),variants,refs:entry.sources,directReferences:true}));
}
const destinationPreview=(id,title,entry)=>{
  const original=entry?.states[0]??'default';
  const [reference,scenario]=original.includes(':')?original.split(':'):[id,original];
  return {id,title,states:['Proposed'],reference,scenario,refs:entry?.sources};
};
shared.push(newReview({id:'Panel',title:'Popover panel',section:'compositions'},{
  id:'Panel',title:'Popover panel',states:[],refs:['src/lib/ui/components/Dialog.svelte'],variants:{}
}));
const migrationOwners=[...new Set(inventoryEntries.filter(e=>e.action!=='Keep').map(e=>e.target))]
  .filter(id=>!shared.some(item=>item.id===id)).map(id=>{
    const entry=entryFor(id);
    return newReview({id,title:entry.title,section:'compositions'},
      id==='ConnectionCard'?sampleFor('providers'):destinationPreview(id,entry.title,entry));
  });
// These are distinct compositions with proposed changes of their own.
const changedCompositions=[
  newReview({id:'PersistentPlayer',title:'Media bar',section:'compositions'},
    {...sampleFor('player'),states:['Playing','Paused','Hover']}),
  newReview({id:'onboarding.services',title:'Onboarding services',section:'compositions'},
    {...sampleFor('onboarding'),states:['Optional','Required']}),
  newReview({id:'ProfilePicker',title:'Profile picker',section:'compositions'},sampleFor('profiles'))
];
// Classify by the reusable UI boundary, not by the filename or its legacy grouping.
// Keep identifiers and original fixture indexes stable for migration and deep links.
const inventoryLayers=[
  {key:'elements',name:'Elements',definition:'Individual parts that components use.',
    ids:['Button','Label','Avatar','FieldItem',
      'OperationProgress','account.surface','ProgressiveBlur','editor.separator']},
  {key:'components',name:'Components',definition:'Reusable groups of elements that do one job.',
    ids:['Field','SegmentedControl','editor.disclosure','FormActions','Pagination','PlaybackTimeline',
      'WorkActions','WorkMenu','MediaCard','DetailCard','IdentityCard','PartyCard',
      'account.identity','AccountFields','Dialog','Toast','EmptyState','MetricGrid']},
  {key:'compositions',name:'Compositions',definition:'Groups of components that form a section, flow or screen.',
    ids:['Shelf','MediaHero','MediaPage','MediaDetails','MediaDetailRows','DetailOverlay','PersistentPlayer',
      'settings.sidebar','ConnectionCard','ProfilePicker','ProfileEditor','FriendRoster',
      'Panel','onboarding.services',
      'Header']},
  {key:'foundations',name:'Foundations',definition:'Shared design rules, not UI building blocks.',
    ids:['Spacing','Typography','Motion']}
];
const unclassified=new Map([...shared,...migrationOwners,...changedCompositions].filter(item=>!familyFor.has(item.id)).map(item=>[item.id,groupPreview(item,inventoryEntries)]));
const proposalGroups=inventoryLayers.map(({key,name,definition,ids})=>({
  key,name,definition,items:ids.map(id=>{
    const item=unclassified.get(id);
    if(!item)throw new Error('Missing or duplicate inventory entry: '+id);
    unclassified.delete(id);
    return {...item,section:key};
  })
}));
if(unclassified.size)throw new Error('Classify every inventory entry: '+[...unclassified.keys()].join(', '));
const proposals=proposalGroups.flatMap(group=>group.items);
const legacyOwner={'editor.picker':'Field',Toggle:'FieldItem',Rating:'FieldItem',Icon:'Label',Brand:'Label',TextLink:'Label',Heading:'Label',Playback:'PersistentPlayer',Onboarding:'onboarding.services',Settings:'settings.sidebar',
  Personalisation:'Field',Connections:'ConnectionCard',Reading:'Field',Profiles:'ProfilePicker',
  Notifications:'Toast',NotificationToasts:'Toast',PlainToast:'Toast',Login:'AccountFields',Jobs:'JobsSettings',Administration:'admin.member',
  Analytics:'MetricGrid',Browse:'pages.browse',Cards:'MediaCard',Rows:'Shelf',Details:'MediaDetails',
  Actions:'WorkMenu',RowFilter:'WorkMenu',ChoiceGroup:'WorkMenu',RowStyleMenu:'WorkMenu',Friends:'FriendsPanel',Sharing:'DetailOverlay',reference:'settings.sidebar'};
const newFor=id=>proposals.find(item=>item.id===id)??proposals.find(item=>item.id===reviewOwner(changeOwners[id]?.[0]??legacyOwner[id]??id));
const legacyDestination=id=>newFor(id)?.id;

// Classification is by the component contract, not the fixture's display name.
// Fixture indexes stay stable for links between original and proposed previews.
const statesByComponent={
  Button:['Rest','Hover','Pressed','Focus','Disabled','Static','Busy','Active'],
  Field:globalThis.coastFieldPreview.fieldStates, FieldItem:globalThis.coastFieldPreview.fieldStates,
  Avatar:['Online','Loading'],
  OperationProgress:['Known','Unknown','Complete','Zero'],
  Motion:['Rest','Hover','Focus','Disabled'],
  MediaCard:['Missing art','Long badges'], DetailCard:['Obscured'],
  IdentityCard:['Progress','Wrapped'], PartyCard:['Joined','Invite','Rejoin','Buffering','Unavailable'],
  'account.identity':['Status'], ActivityHeader:['Online'],
  AccountFields:['Validation','Disabled'], RowFilter:['Selection'], Dialog:['Long'],
  FactList:['Missing'], MetricGrid:['Progress','Missing'],
  Pagination:['First','Middle','Last','Busy'], PlaybackTimeline:['Unknown','Long'],
  ReactionActions:['Enabled','Disabled'], WorkMenu:['Pending'],
  Shelf:['Loading','Empty','Error','Refresh'], MediaHero:['Missing art'],
  MediaDetailRows:['Expanded'], FriendRoster:['Accepted','Pending','Activity','Long','Empty','Busy'],
  ConnectionCard:['Busy'], PersistentPlayer:['Playing','Paused','Hover'],
  ProfilePicker:['Focus','PIN required','No image']
};
function previewGroups(item,labels,order,roles){
  const group=(title,entries)=>({title,entries});
  if(roles)return [group('Styles',order)];
  const states=new Set(statesByComponent[item]??[]);
  const samples=proposals.find(p=>p.id===item)?.preview.samples;
  for(const i of order){
    const linked=samples?.[i];
    if(linked&&!linked.usage&&statesByComponent[linked.id]?.includes(labels[i].split(' · ').at(-1)))states.add(labels[i]);
  }
  const uses=order.filter(i=>samples?.[i]?.usage);
  order=order.filter(i=>!samples?.[i]?.usage);
  return [
    group(item==='Motion'?'Motion examples':'Variants',order.filter(i=>!states.has(labels[i]))),
    group('States',order.filter(i=>states.has(labels[i]))),group('Usage',uses)
  ].filter(g=>g.entries.length);
}
