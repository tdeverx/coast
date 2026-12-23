// The proposal and Old UI definitions own status/disposition. This supplements them
// with ownership for retained feature screens and reusable parts without their own preview.
const registerFeatureOwners={
  NotificationToasts:['Notification delivery',null,'Toast'],
  'settings.analytics':['Activity and analytics','Analytics views; Metric Grid owns reusable metric presentation.','MetricGrid'],
  'admin.invites':['Member administration','Invite management and its save/revoke workflow.','admin.member'],
  'admin.demand':['Administrator catalogue','Missing-title reports and administrator actions.','settings.sidebar'],
  'editor.personalise':['Card editor','Feature workflow composing approved Field, Segment and Disclosure; not a reusable variant of any one.','MediaCard'],
  'reading.reader':['Reader','Full-bleed reading workflow; not the ordinary Wide Dialog.','Dialog'],
  'account.auth':['Account access','Login, registration, invite/setup and error flows composed from account fields.','AccountFields'],
  'account.home-profiles':['Home profiles','Claim, link and manage household profiles; retains profile-specific policy and PIN logic.','ProfileEditor'],
  'admin.backups':['Backups','Backup configuration, schedules and restore workflow.','JobsSettings'],
  'admin.benchmark':['Benchmarks','Provider benchmark reports; reusable metrics stay with Metric Grid.','MetricGrid'],
  'sharing.landing':['Share and party routes','Public landing and synced session layouts; not the share dialog.','DetailOverlay']
};
const registerRuntimeParts={
  CardBackground:['IdentityCard','Reusable candidate','Shared artwork/surface layer in Identity Card and Party Card; no standalone After preview.'],
  CardExpansion:['DetailCard','Reusable candidate','Shared card promotion and overlay used by Detail Card and Review Card.'],
  CheckInActions:['WorkMenu','Reusable candidate','Check-in actions used in both screen and catalogue menu presenters.'],
  CountdownDigits:['MediaPage','Reusable candidate','Shared countdown digits in public sharing and playback countdown.'],
  ListOverview:['profile.identity','Owner only','List roster and creation flow in Profile details.'],
  NextEpisodeScreen:['PersistentPlayer','Owner only','Continuation screen belongs to playback.'],
  PlaybackCountdown:['PersistentPlayer','Owner only','Playback-specific countdown wraps the shared countdown digits.'],
  PlaybackQualityMenu:['PersistentPlayer','Owner only','Quality options use the player’s playback state and Menu.'],
  ProfileBackgroundMenu:['ProfileEditor','Owner only','Profile background actions retain the profile workflow.'],
  ReviewCard:['MediaDetailRows','Reusable candidate','Review card has its own expansion behavior; currently rendered within Media Detail Rows.'],
  SubtitleMenu:['WorkMenu','Reusable candidate','Shared subtitle menu in Screen Actions and Persistent Player.'],
  SubtitleSearchDialog:['Dialog','Reusable candidate','Wide subtitle search used from Screen Actions and Persistent Player; generic dialog approval does not cover its workflow.'],
  SyncedControls:['FriendsPanel','Owner only','Synced playback controls belong to the shared-session panel.']
};
const registerLocalParts={
  'account.identity':['IdentityRow.svelte'],MetricGrid:['DataDisplay.svelte'],
  Button:['StrictButton.svelte','button-owned.css'],
  Label:['Label.svelte','ContentShimmer.svelte','label-scale.mjs'],
  Field:['Field.svelte','FieldFrame.svelte','FieldCompatibility.svelte','FieldPickerSurface.svelte','FieldResetActions.svelte','field-reveal.css'],
  FieldItem:['FieldItem.svelte','FieldItemRenderer.svelte','FieldControl.svelte','FieldChoiceCopy.svelte','FieldChoiceValue.svelte','FieldMenuBranch.svelte','FieldFeedback.svelte','FieldFileValue.svelte','FieldRangeValue.svelte','FieldToggle.svelte','FieldTemporalValue.svelte','FieldTimestampPair.svelte','PickerInput.svelte','FieldActionGroup.svelte','FieldGroupAction.svelte','field-note.css','field-feedback-policy.mjs','field-pointer-exit.ts','field-temporal.mjs'],
  SegmentedControl:['Segment.svelte'],
  'editor.disclosure':['Disclosure.svelte','DisclosureRow.svelte'],
  WorkMenu:['RowMenu.svelte','MenuFieldBranch.svelte','MenuFilterItems.svelte','RowArtworkItems.svelte','ChoiceGroup.svelte','row-facets.svelte.ts'],
  Dialog:['DialogSpecimen.svelte']
};
const registerLocalTooling=['AppExamples.svelte','Library.svelte','Specimen.svelte','FieldGrid.svelte','MenuInventory.svelte','RowMenuSpecimen.svelte'];
const registerOpenNotes={
  Toast:'Keep the rich glass deck and notification host. Plain styling remains available until the Rich notifications flag is retired.',
  Dialog:'Standard and Wide share the proposed shell. Compact Alert has Cancel and Continue, no cross, and a 20% backdrop. Alert button contrast is still open; no lighter button treatment was applied.',
  FieldItem:'Rating, reactions and main actions are Action group options rather than separate visual primitives. The existing Field Item approval remains recorded; it is not a blanket new approval of every future option.',
  WorkMenu:'Approved 18 December 2026. Row and Library filter parity depends on source capability; artwork overrides remain Admin-only.',
  'editor.separator':'Existing reusable divider restored to the inventory for review; the Glass Surface entry remains a bare material.'
};
const registerReviewLink=id=>'index.html?view=inventory#'+encodeURIComponent(id);
const registerOldLink=id=>'migrations.html#'+encodeURIComponent(id);
function buildInventoryRegister(){
  const reviewed=new Map(proposals.map(item=>[item.id,item]));
  const historical=[...inventoryEntries,...formWrappers].map(entry=>{
    const feature=registerFeatureOwners[entry.id];
    const link=feature?.[2]??entry.example??entry.target;
    const target=reviewOwner(link);
    const canonical=reviewed.get(entry.id);
    if(entry.action==='Keep'&&!canonical&&!feature)throw Error('Unclassified kept item: '+entry.id);
    if(entry.action!=='Keep'&&!reviewed.has(entry.target))throw Error('Unreachable migration: '+entry.id+' → '+entry.target);
    if(feature&&!reviewed.has(target))throw Error('Unreachable related owner for '+entry.id);
    for(const id of Object.values(entry.split??{}))if(!reviewed.has(id))throw Error('Unreachable migration split: '+entry.id+' → '+id);
    return {id:entry.id,title:entry.title,disposition:feature?'Feature retained':entry.action,
      target:canonical?entry.id:target,
      targetRelation:feature||entry.action==='Local'||entry.action==='Example'?'related':'destination',workflow:feature?.[0],
      reason:feature?.[1]??entry.reason??'Retained as its own inventory entry.',
      sources:entry.sources??[],splits:entry.split??{},before:registerOldLink(entry.id),
      after:registerReviewLink(entry.id==='Rating'||familyFor.has(entry.id)?entry.id:canonical?entry.id:link)};
  });
  const active=proposals.map(item=>{
    const original=historical.find(e=>e.id===item.id);
    return {id:item.id,title:item.title,layer:item.section,status:item.approval==='approved'?'Approved':'In review',
      sourceFiles:[...new Set([...(original?.sources??[]),...(item.preview?.refs??[]).filter(ref=>typeof ref==='string')
        .map(ref=>ref.replace(/:\d+.*$/,'')).filter(ref=>ref.startsWith('src/'))])],
      afterFiles:registerLocalParts[item.id]??[],after:registerReviewLink(item.id),before:original?.before??null,
      replaces:historical.filter(record=>record.target===item.id&&record.disposition==='Merge').map(record=>record.id),
      note:registerOpenNotes[item.id]??null,
      reviewChanges:item.changes.map(change=>Object.fromEntries(['title','keep','change','remove','plan','gate']
        .filter(key=>change[key]).map(key=>[key,String(change[key]).replace(/<[^>]*>/g,'')])))};
  });
  const runtime=Object.entries(registerRuntimeParts).map(([name,[owner,status,reason]])=>{
    const originalOwner=owner;
    owner=reviewOwner(owner);
    if(!reviewed.has(owner))throw Error('Unreachable runtime owner: '+name);
    return {name,owner,status,reason,source:'src/lib/ui/components/'+name+'.svelte',after:registerReviewLink(originalOwner)};
  });
  return {scope:'Local After inventory, not deployed. Before remains the baseline.',
    baseline:'06aea6a5ea2a28ddb2fd38376a861af30e9f4f93',active,historical,runtime,previewTooling:registerLocalTooling};
}
