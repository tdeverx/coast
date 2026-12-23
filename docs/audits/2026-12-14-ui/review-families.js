// These mappings describe the review boundary. The app still mounts the actual
// feature owners, with their own data, actions, navigation and permissions.
const families={
  Avatar:{change:'Review the crop, initials fallback and status position together. The row sets the portrait size. Keep presence distinct from image loading and playback status.'},
  OperationProgress:{change:'Use one progress renderer with a compact track for fractions and a labelled track for jobs. Keep unknown totals distinct from zero. Seeking stays on the timeline input.'},
  ProgressiveBlur:{change:'Compare the backdrop fade with and without tint. Use this layer behind content and keep the glass controls independent.'},
  'editor.separator':{change:'Keep one divider between groups. Its parent supplies spacing so adjacent rows never add a second inset.'},
  Pagination:{change:'Review the position of the page count between two Regular actions. Preserve native links, callback navigation and the disabled boundaries.'},
  PlaybackTimeline:{change:'Pair the shared title Label with a compact progress track. The artwork uses the Button spring. Keep scrubbing, elapsed time and remaining time on the timeline.'},
  DetailCard:{change:'Pair a Large Label with the existing leading slot, body and optional menu. Compare stacked and inline layouts. Preserve keyboard expansion and focus return.'},
  IdentityCard:{change:'Use a single glass frame for the identity, optional actions and progress. Let actions wrap when the name and status need the extra width.'},
  PartyCard:{change:'Keep the participant stack and playback footer together. Use the shared spring for the participant lift. Embedded sessions share their parent’s glass.'},
  AccountFields:{change:'Review field order, grouping and validation in sign-in and registration. Keep native password handling, descriptions and submit behaviour.'},
  MediaHero:{change:'Review artwork alignment, text clearance and action placement together. Keep the missing-art fallback and compact layout.'},
  MediaDetailRows:{change:'Review row order and the transition to an expanded section. Preserve the section selection and feature-specific data.'},
  DetailOverlay:{change:'Review nested navigation, edition selection and return behaviour. Preserve the full media layout and scroll position when navigating back.'},
  ProfileEditor:{change:'Group avatar selection and account fields in the same edit flow. Keep file validation, preview and saving inside the editor.'},
  FriendRoster:{change:'Reuse Identity Card for accepted and pending friends. Review the activity line, progress and action placement. Keep removal confirmation separate.'},
  Header:{change:'Use a Regular Clear icon button for the browse menu. Review the placement of branding, navigation and account actions when signed in and out.'},
  'account.identity':{
    title:'Identity row',variants:{ActivityHeader:'Activity'},
    change:'Use one Avatar and Label row for accounts and activity. Activity can link to a profile and reserve the avatar space when hidden.',
    keep:'Status, optional detail, trailing time and native profile links stay with their callers.'
  },
  MetricGrid:{
    title:'Facts and metrics',variants:{FactList:'Rows'},
    change:'Use one definition list with two layouts. Rows pair a caption with a value. The grid uses the same labels with a larger value and optional progress.',
    keep:'Keep external fact links, linked metric captions, comparisons, localised numbers and an explicit missing value. Zero remains a value.'
  },
  WorkActions:{
    title:'Action groups',variants:{ReactionActions:'Reactions'},
    change:'Reuse Field Item action groups for work commands and reactions. Review the placement of the groups and their triggers here.',
    keep:'Keep individual reaction targets, rating behaviour, permissions and disabled actions in their feature.'
  },
  Panel:{
    title:'Popover panel',examples:{FriendsPanel:'Friends',NotificationInbox:'Inbox',StreamsPanel:'Streams'},
    change:'One anchored glass panel with a fixed heading, a scrolling body and an optional footer. Switch examples to inspect the same layout in all three workflows.',
    keep:'The existing Dialog owns positioning, focus and dismissal. Friends, Inbox and Streams keep their own tabs, actions, permissions and loading states.'
  },
  Dialog:{title:'Dialog',examples:{MetadataEditor:'Metadata',RequestDialog:'Request'}},
  'settings.sidebar':{title:'Sidebar',examples:{JobsSettings:'Jobs',IntegrationSettings:'Integrations','admin.member':'Member access'}},
  MediaPage:{title:'Media page',examples:{'pages.browse':'Browse'},change:'Use the same page frame for the optional hero, navigation and shelves. Test the frame against populated, empty and loading pages.'},
  MediaDetails:{title:'Media details',examples:{'profile.identity':'Profile'},change:'Keep one details layout. The profile examples use its header, section navigation and detail rows with profile-specific content.'}
};
const familyFor=new Map();
for(const [owner,family] of Object.entries(families)){
  for(const id of Object.keys(family.variants??{}))familyFor.set(id,{owner,action:'Reuse'});
  for(const id of Object.keys(family.examples??{}))familyFor.set(id,{owner,action:'Example'});
}
const reviewOwner=id=>familyFor.get(id)?.owner??id;
function groupEntry(entry){
  const group=familyFor.get(entry.id);
  if(group)return {...entry,action:group.action,target:group.owner,reason:group.action==='Reuse'
    ? families[group.owner].change
    : 'Keep the existing workflow and its behaviour. Review its shared layout under '+(families[group.owner].title??group.owner)+'.'};
  return {...entry,target:reviewOwner(entry.target),example:familyFor.has(entry.target)?entry.target:undefined};
}
function groupPreview(item,entries){
  const family=families[item.id];
  if(!family)return item;
  const preview=item.preview;
  if(family.title)item.title=preview.title=family.title;
  if(family.change)item.changes.unshift({title:item.title,change:family.change,keep:family.keep});
  if(!family.examples&&!family.variants)return item;
  preview.samples={};
  for(const [id,label] of Object.entries({...family.variants,...family.examples})){
    const entry=entries.find(e=>e.id===id);
    preview.refs.push(...entry.sources);
    const variants=family.variants?.[id]?inventory.designs.find(d=>d.id===id).variants:null;
    const states=variants?Object.keys(variants):entry.states;
    states.forEach((state,index)=>{
      const [reference,scenario]=state.includes(':')?state.split(':'):[id,state];
      const caption=states.length===1||label.toLowerCase()===state?label:label+' · '+state.replace(/[-.:]/g,' ');
      const sample=preview.states.length;
      preview.samples[sample]={id,source:entry.sources[0],usage:!variants,
        query:variants?{design:id,state:index}:{reference,scenario,state:0}};
      preview.states.push(caption);
    });
  }
  return item;
}
