// Review toolbar icons only. The examples mount the application's Icon component.
const icons={
  reset:'M3 12a9 9 0 1 0 3-6.7L3 8m0-6v6h6',
  expand:'M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6',
  collapse:'M3 9h6V3m6 0v6h6M9 21v-6H3m18 0h-6v6',
  left:'M19 12H5m7-7-7 7 7 7',right:'M5 12h14m-7-7 7 7-7 7',close:'M5 5l14 14M5 19 19 5',check:'M3 12l6 6L21 5',download:'M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5',notes:'M4 3h16v18H4zM8 8h8M8 12h8M8 16h4'};
const icon=name=>`<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="${icons[name]}"/></svg>`;
// Captions describe the specific comparison without styling either app frame.
function captions(id,s){
  switch(id){
    case 'buttons':
      if(s===10)return ['Current actions','Same actions with shared sizes'];
      if(s===1)return ['Hover a button','Hover held for inspection'];
      if(s===2)return ['Press and hold','Pressed state held'];
      if(s===3)return ['Tab to focus','Focus ring held'];
      if(s===4)return ['Existing disabled styles','45% content opacity'];
      if(s===5)return ['Icon styles by use','Pills and a Large circle'];
      if(s===6)return ['System preference','Solid fallback'];
      if(s===7)return ['Login actions','Shared Regular buttons'];
      return ['Buttons by feature','Four sizes, two finishes'];
    case 'badges':return s<3?['Card metric styles','Shared Badge size']:['Individual badge styles','One height for every pill'];
    case 'feedback':return [['Toast-specific actions','Small Clear actions'],['Inbox button padding','Shared action padding'],['Custom retry button','Shared retry button']][s];
    case 'player':return s===3?['Custom Skip action','Shared Skip action']:['Player-specific sizing','Small and Regular Clear'];
    case 'fields':return [s===1?'Settings field wrapper':'Inline field wrapper','Shared Field'];
    case 'switches':return [['Settings switch','Toggle with a label'],['Editor switch','Toggle with a label'],['Trakt switches','Paired Toggle controls']][s];
    case 'choices':return [s===1?'Editor picker':'Settings picker wrapper','Shared picker'];
    case 'personalise':return ['Reset outside the row','Reset beside its setting'];
    case 'reading':return ['Separate inputs','Page counts grouped'];
    case 'rating':return [['Midpoint gives 3½','Midpoint gives 4'],['Whole-star label','Label follows the preview'],['Enter gives 4','Enter and midpoint agree'],['Repeat or Delete clears','Same removal behaviour']][s];
    case 'interactions':return ['Control-specific feedback',['Shared resting opacity','Shared hover tint','Shared focus treatment','Shared disabled opacity'][s]];
    case 'animations':return [
      ['Segment slide','Shared movement timing'],['Switch movement','Shared movement timing'],
      ['Feature-specific feedback','One spring for every size'],['Picker transition','Shared movement timing'],
      ['300 ms slide','240 ms slide'],['Different entry and exit','240 ms both ways'],
      ['Original badge spring','Smoother rebound'],['Artwork grows by 3%','Whole card grows by 2%']
    ][s];
    case 'materials':return s<3?['Glass reference','Same Glass surface']:s===3?['Extra action tint','Clear action on Glass']:['Player controls','No material on Clear'];
    case 'cards':
      if(s===1)return ['Smaller Play on banners','Room for full-size Play'];
      if(s===6)return ['Independent corners','Badges share row space'];
      return ['Existing control positions','Space reserved for More'];
    case 'menus':return s===2?['Generic planning hint','Exact menu path']:['Commands in Filters','List commands in More'];
    case 'profiles':return ['Two links per profile','One link per profile'];
    case 'dialogs':return [['Disconnect first','Keep connected first'],['Cancel already first','Same order, shared footer'],['Save schedule first','Cancel first']][s];
    case 'sidebars':return s===0?['Flexible outer columns','Equal Back and Save slots']:['Settings header','Same grid as Browse'];
    case 'onboarding':return s<2?['Import choices hidden','Sync summary before linking']:['Current access screen','Shared controls in context'];
    case 'empty':return s===0?['Separate empty shelves','One next step']:['No matching requests','Filtered state preserved'];
    case 'providers':return s===1?['Full sync action label','One Save for sync']:['Save below the preference','Save beside its preference'];
    case 'insights':return [['“Held out” wording','What the score excludes'],['Daily count only','Delay explained inline'],['Plural for one result','Singular for one result']][s];
    case 'reference':{
      const group=['elements','components','compositions'][s];
      return [inventory.entries.filter(e=>e.category===group).length+' '+group+' including “old”',
        inventory.entries.filter(e=>e.section===group&&e.action==='Keep').length+' '+group];
    }
    default:return ['Rendered values','Proposed values'];
  }
}
const guidance={
  buttons:[
    'Compare the rounded Back, Play and login buttons. Hover, press or Tab through both sides. Click to inspect the size and weight.',
    'Hover Before to see Coast’s own feedback. After holds the shared 1.08× scale, full opacity and the 5% Glass tint. The inner edges gain 10 percentage points of opacity. Try real hover on Rest.',
    'Press and hold in Before. After holds the same 1 px press for icons and text.',
    'Tab through Before. After holds the 2 px focus outline with 4 px clearance and the same scale as hover.',
    'Glass keeps its surface and dims the content to 45%. Clear dims the whole control.',
    'Coast Icon inside Button. Small and Regular use the 16 px login glyph inside a pill. Large keeps the 28 px card glyph inside a circle. Hover or Tab to try them.',
    'After simulates the solid fallback. Before follows your system preference. Clear remains transparent. Turning Liquid glass off normally keeps blur.',
    'Login page · Type sample details, then compare Sign up and Continue. No credentials leave the preview.',
    'Live PersistentPlayer with an isolated playback session. Play, pause or stop without streaming.',
    'Hover or Tab through the 12 combinations. Click a control to inspect its size.',
    'Click the same action on each side to compare its height and weight. Choose All sizes to see the full range.'
  ],
  interactions:'Hover an inactive segment, Glass button or switch row to compare the shared 5% white tint. The selected pill stays at 20%. Only After holds the selected interaction state. Before responds to your pointer and keyboard. The switch remains interactive.',
  fields:'Type in the live fields. The wrappers change where shown. Validation still runs in AccountFields.',
  choices:'Open the real picker, use the arrow keys and choose a value. SettingsChoice already calls PreviewSelect.',
  switches:'Toggle either side independently. The Trakt example uses AccessFields with separate import and export controls.',
  sidebars:'Compare the title position in Browse, Settings and Saving. Reset the example to reopen the drawer.',
  onboarding:'Find Connect Trakt and compare what you can learn before connecting. Try both optional and required linking.',
  cards:'Compare the centre and corner positions across shapes. Hover the artwork or Tab to reveal Play and More. Try Badge layout to check clearance.',
  badges:'Open the card’s menu from the rating or inspect the taste score. Hover the 28 px pills to try the shared bounce. Metadata stays read-only. Long labels show their full text on hover. The friend avatars retain their activity link. Navigation stays inside the preview.',
  personalise:'Change Show title and metadata, then reset it. Check that the other preferences stay intact.',
  profiles:'Tab through the profiles and count the stops for Morgan. Select the profile, then switch back. Use 1234 for the sample PIN.',
  menus:'Open Filters in Before and Weekend list actions in After. Compare the actions available on a profile list and your own list. Press Escape to return.',
  reading:'Enter a page count or choose Completed. Try an invalid entry, then correct it. Saves stay in this frame.',
  player:'Play, pause and stop work locally. Seeking and streaming are disconnected.',
  feedback:'Try Retry or Dismiss in Toast, open the notifications in NotificationInbox or reload the sample report in ReportView.',
  empty:'For You uses an empty overview. Try the proposed recovery action to open Discover. Filtered uses the requests Shelf with no matches.',
  rating:'Click either half, use arrow keys or press Enter. The proposed control adjusts the midpoint and accessible label inside the preview build.',
  providers:'Change a Jellyfin preference or Trakt sync direction. Saving and disconnecting affect this frame only.',
  dialogs:'These dialogs open from ConnectionCard, WorkMenu and JobSchedule. Try Tab and Escape, then reopen via the original trigger. Changes stay local.',
  insights:'TasteMatch, ReportView and the media insights Shelf · Inspect the score, search counts and single episode. The search query response is simulated.',
  reference:'Search After for Inline Field, Social Controls or Job Schedule in their respective sections. Open the result and choose the example under Preview.',
  materials:'Account, validation and switch rows are the references.'
};
function guide(id,state){
  if(id==='buttons')return guidance.buttons[state];
  if(id==='materials')return [
    'Reference · Keep the account row and its Glass surface. Type or Tab through both to compare the focus treatment.',
    'Reference · AccountFields owns validation. Edit the password and open its requirements. Only the action uses shared Button feedback.',
    'Reference · Keep this settings row. Toggle it on each side to compare the track, label and hover.',
    guidance.feedback, guidance.player
  ][state];
  if(id==='rating'&&state===0)return 'Both start unrated. Try the middle of star four. Coast gives the exact midpoint to the left half. After gives it to the full star.';
  if(id==='rating'&&state===3)return 'Both start at four stars. Select the same score or press Delete to remove the rating.';
  if(id==='player'&&state===2)return 'Hover the live controls in Before. After holds the 1.08× hover state on the transport buttons.';
  if(id==='player'&&state===3)return 'Try Skip on an unavailable episode. Autoplay is off in both frames.';
  if(id==='onboarding'&&state>=2)return 'Reference only · Setup and login show the shared controls. Review the Trakt disclosure in Services and Required.';
  if(id==='menus'&&state===3)return 'Check that filter choices and reset stay in Filters. Use the arrow keys to navigate and Escape to dismiss.';
  if(id==='menus'&&state===2)return 'Compare the empty list guidance with the menu path for planning a title.';
  return guidance[id];
}

function afterGuide(id,state){
  if(id==='buttons')return [
    'Hover, press or Tab through the shared button styles. Click a control to inspect its size and weight.',
    'The held hover state shows the 1.08× scale, full opacity and 5% Glass tint. Try Rest for live hover.',
    'The held press state shows the 1 px movement used for icons and text.',
    'The held focus state shows the 2 px outline and 4 px clearance. Try Rest for live keyboard focus.',
    guidance.buttons[4],guidance.buttons[5],
    'The specimen simulates the solid fallback. Clear remains transparent.',
    'Type sample details or try Sign up and Continue. Nothing leaves the preview.',
    guidance.buttons[8],guidance.buttons[9],
    'Click an action to inspect its height and weight. Choose All sizes to see the full range.'
  ][state];
  if(id==='interactions')return 'Try the shared 5% white tint on an inactive segment, Glass button or switch row. The selected pill stays at 20%.';
  if(id==='switches')return 'Toggle the live control. Trakt uses separate import and export switches.';
  if(id==='sidebars')return 'Try Browse, Settings and Saving with aligned header slots. Reset the preview to reopen the drawer.';
  if(id==='onboarding'&&state<2)return 'Find Connect Trakt to inspect what the first sync will do. Try optional and required linking.';
  if(id==='cards')return 'Hover the artwork or Tab to reveal Play and More. Try Badge layout to check clearance.';
  if(id==='menus'&&state<2)return 'Try the actions on a profile list or your own list. Press Escape to return.';
  if(id==='menus'&&state===2)return 'Follow the menu path for planning a title.';
  if(id==='rating'&&state===0)return 'Try the middle of star four, keyboard arrows or Enter. The midpoint selects the full star.';
  if(id==='rating'&&state===3)return 'Select four stars again or press Delete to clear the rating.';
  if(id==='player'&&state===2)return 'The transport controls hold the proposed 1.08× hover state.';
  if(id==='player'&&state===3)return 'Try Skip on an unavailable episode. Autoplay is off in the preview.';
  if(id==='reference')return 'Explore the proposed catalogue. See Before & migrations for the original components and where each one goes.';
  if(id==='materials'&&(state===0||state===2))return state===0?'Type or Tab through the shared Glass field row.':'Toggle the settings row and try hover or keyboard focus.';
  return guide(id,state);
}

// Link to the production owner of this exact state, including deep dialog triggers.
function exampleSource(id,s){
  const route=name=>'src/routes/'+name+'/+page';
  const owner={
    buttons:s===7?route('login'):s===8?'PersistentPlayer':'Button',
    sidebars:s?'settings/redesign/SettingsEditor':'ui/panels/BrowseSidebar',
    onboarding:route(['onboarding','onboarding','setup','login'][s]),
    personalise:'ui/cards/editor/CardLayoutEditor',
    empty:s?'Shelf':route('for-you'),
    menus:s===2?route('planning'):'Shelf',
    providers:'ConnectionCard',
    reading:'ui/work-menu/ReadingCommands',
    player:s===3?'NextEpisodeScreen':'PersistentPlayer',
    feedback:['Toast','NotificationInbox','analytics/ReportView'][s],
    dialogs:['ConnectionCard','WorkMenu','JobSchedule'][s],
    insights:['profile/TasteMatch','analytics/ReportView','Shelf'][s],
    reference:'settings/redesign/SettingsEditor',
    profiles:'auth/ui/ProfilePicker',cards:'MediaCard',badges:'MediaCard',rating:'Rating'
  }[id];
  if(!owner)return '';
  const name=owner.endsWith('/+page')?owner.split('/').at(-2)+' route':owner.split('/').at(-1);
  return source((owner.includes('/')?owner:'ui/components/'+owner)+'.svelte',name)+' · ';
}

