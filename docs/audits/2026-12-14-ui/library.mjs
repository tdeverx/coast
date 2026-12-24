// Variants are supported design choices or states. Only these entries are
// votable in Inventory. A feature using a design belongs in Usage examples.
const scene=(id,state)=>({id,state});
const scenes=(id,labels)=>Object.fromEntries(labels.map((label,i)=>[label,scene(id,i)]));
const props=values=>({props:values});
const example=(reference,scenario='default')=>({reference,scenario});
const cases=(reference,names)=>Object.fromEntries(names.split(' ').map(name=>[name[0].toUpperCase()+name.slice(1).replaceAll('-',' '),example(reference,name)]));
export const library = {
  Button:{
    'Sizes & finishes':scene('buttons',9),'Icon only':scene('buttons',5),
    Hover:scene('buttons',1),Pressed:scene('buttons',2),Focus:scene('buttons',3),Disabled:scene('buttons',4),
    Static:scene('buttons',11),Menu:example('Button','menu'),Busy:example('Button','busy')
  },
  Field:{Inline:scene('fields',0),Labelled:scene('fields',1),Multiline:scene('fields',3),...cases('Field','invalid file range')},
  SegmentedControl:{Standard:props({}),...cases('editor.carousel','carousel overflow')},
  Rating:scenes('rating',['Empty','Half star','Full star']),
  'account.surface':{...cases('account.surface','group expandable anchor'),Divider:example('editor.separator')},
  Icon:{Outline:props({name:'user',size:16,filled:false}),Filled:props({name:'play',size:16}),Large:props({name:'play',size:28})},
  Avatar:{Initials:props({}),Artwork:props({src:'/docs/screenshots/the-magicians.jpg'}),Online:props({status:'online'}),Loading:props({border:'loading'})},
  Brand:{Full:props({}),Compact:props({compact:true})},
  TextLink:{Internal:props({}),External:props({href:'https://example.org',external:true}),Dialog:props({dialog:true})},
  OperationProgress:{...cases('OperationProgress','known unknown complete zero'),Fraction:example('ProgressBar')},
  ProgressiveBlur:cases('ProgressiveBlur','neutral tinted gradient-only'),

  MediaCard:scenes('cards',['Poster','Banner','Missing art','Square','Circle','Fanart']),
  DetailCard:{Stacked:{props:{},slots:{leading:{kind:'avatar'}}},Inline:{props:{leadingLayout:'inline'},slots:{leading:{kind:'avatar'}}},Obscured:props({obscured:true})},
  IdentityCard:{Standard:props({progress:null}),Progress:props({}),Wrapped:props({wrapActions:true})},
  PartyCard:cases('PartyCard','joined invite rejoin embedded buffering unavailable'),
  Heading:{Row:props({}),Page:props({variant:'page',level:1}),Title:props({variant:'title'})},
  'account.identity':cases('account.identity','initials artwork status'),
  ActivityHeader:{Avatar:props({}),Aligned:props({showAvatar:false}),Online:props({status:'online'})},
  AccountFields:{'Sign in':props({}),Register:props({signIn:false,showDisplayName:true}),Validation:scene('fields',2),Disabled:props({disabled:true})},
  'editor.disclosure':{Expandable:example('editor.disclosure','group'),Native:example('ui.native','disclosure')},
  ChoiceGroup:{Labelled:props({}),Compact:props({hideLabel:true})},
  RowFilter:{Standard:props({}),Selection:props({selection:true}),Submenus:props({submenus:true})},
  Dialog:{Standard:props({open:true}),Wide:props({open:true,wide:true}),Alert:props({open:true,alert:true}),Long:example('Dialog','long')},
  FormActions:{'Cancel & submit':example('FormActions')},
  Toast:{...cases('NotificationToasts','multiple persistent long normal'),Retry:scene('feedback',0)},
  EmptyState:{Message:props({}),'With action':{props:{description:'Add a title to start your list.'},slots:{children:{kind:'actions'}}}},
  FactList:{Facts:props({}),Missing:props({items:[{label:'Released',value:null}]})},
  MetricGrid:{Values:props({}),Progress:props({items:[{label:'Watched',value:'42%',fraction:0.42}]}),Missing:props({items:[{label:'Total',value:null}]})},
  Pagination:{First:props({}),Middle:props({page:3}),Last:props({page:5}),Busy:props({busy:true})},
  PlaybackTimeline:cases('PlaybackTimeline','seekable passive audio reading unknown long'),
  ReactionActions:{Enabled:props({}),Disabled:props({disabled:true})},
  WorkActions:{'Action groups':example('WorkActions')},
  WorkMenu:{Standard:example('WorkMenu','movie'),Pending:example('WorkMenu','pending'),'Filter example':example('RowFilter'),'List entry':example('WorkMenu','list-entry')},

  Shelf:{Row:props({}),Grid:props({layout:'grid'}),'Two rows':props({rows:2}),...cases('catalogue.rows','loading empty error refresh')},
  MediaHero:{Left:props({}),Centred:props({alignment:'center'}),Adaptive:props({alignment:'adaptive'}),Compact:props({size:'compact'}),'Missing art':example('MediaHero','missing-art')},
  MediaPage:{Hero:props({}), 'No hero':props({hero:false}),Home:props({context:'home'}),Discover:props({context:'discover'})},
  MediaDetails:{Standard:props({})},
  MediaDetailRows:{Standard:props({}),Expanded:props({section:'insights'})},
  DetailOverlay:{Standard:props({open:true}),...cases('media.details','editions nested section')},
  FriendRoster:cases('FriendRoster','accepted pending activity long empty busy'),
  'settings.sidebar':{Settings:scene('sidebars',1),Browse:scene('sidebars',0)}
};
export const titles={Field:'Field','account.surface':'Glass surface',OperationProgress:'Progress','settings.sidebar':'Sidebar'};
