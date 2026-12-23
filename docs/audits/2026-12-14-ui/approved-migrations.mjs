// Safe consumer migrations in the After bundle only. Approved roots do not
// change. Every rewrite must match the audited source or fail visibly.
export function migrateApprovedConsumers(source,file) {
  const buttonPath='/docs/audits/2026-12-14-ui/StrictButton.svelte';
  const fieldPath='/docs/audits/2026-12-14-ui/FieldItem.svelte';
  let code=source;
  function replace(from,to){
    const next=code.replace(from,to);
    if(next===code)throw Error('Approved migration no longer matches '+file+': '+from);
    code=next;
  }
  function use(name,path){
    replace('<script lang="ts">',`<script lang="ts">\n  import ${name} from '${path}';`);
  }
  const review='/docs/audits/2026-12-14-ui/';
  if(file.endsWith('/components/MetricGrid.svelte')||file.endsWith('/components/FactList.svelte')){
    const rows=file.endsWith('/FactList.svelte');
    replace(rows?"import TextLink from './TextLink.svelte';":"import Icon from './Icon.svelte';",
      `import DataDisplay from '${review}DataDisplay.svelte';`);
    replace(/<dl[\s\S]*<\/style>\s*$/, `<DataDisplay {items} layout="${rows?'rows':'grid'}"/>`);
  }else if(file.endsWith('/auth/ui/AccountIdentity.svelte')){
    replace("import Avatar from '#lib/ui/components/Avatar.svelte';",`import IdentityRow from '${review}IdentityRow.svelte';`);
    replace(/<Avatar [\s\S]*<\/span>\s*$/, '<IdentityRow {name} {avatar} {detail} {status}/>');
  }else if(file.endsWith('/components/ActivityHeader.svelte')){
    replace("import Avatar from './Avatar.svelte';",`import IdentityRow from '${review}IdentityRow.svelte';`);
    replace("import TextLink from './TextLink.svelte';",'');
    replace(/<div class="activity-header">[\s\S]*<\/style>\s*$/,
      '<IdentityRow activity name={username} {avatar} {status} {trailing} {nonApproved} {showAvatar} href={profileHref}/>');
  }else if(file.endsWith('/components/PartyCard.svelte')||file.endsWith('/components/IdentityCard.svelte')){
    const party=file.endsWith('/PartyCard.svelte');
    const name=party?'party-card':'identity-card';
    use('{ liquidGlass }','#lib/ui/materials/glass.js');
    replace(`<section class="${name}"`,`<section class="${name}" class:glass={${party?'!embedded':'true'}} data-social-card
      use:liquidGlass={{variant:'glassDark',renderer:'css',optics:false,enabled:${party?'!embedded':'true'}}}`);
    replace('border:1px solid var(--line);border-radius:12px;background:var(--surface);','');
    if(party){
      replace('--card-padding:8px;', '--card-padding:var(--space-group);');
      replace('transition:transform 360ms cubic-bezier(.22,1.4,.36,1);','transition:transform var(--action-scale-motion);');
      replace('transform:translateY(-20px);','transform:translateY(calc(-1 * var(--space-section)));');
      replace('.footer-layout{position:relative;isolation:isolate;overflow:hidden;background:var(--surface);',
        '.footer-layout{position:relative;isolation:isolate;overflow:hidden;');
    }
  }else if(file.endsWith('/components/NotificationInbox.svelte')){
    use('Label',review+'Label.svelte');
    replace(/ *\{#if preview\}<p class="small quiet" data-design-status="non-approved">Non-approved · Notification popover treatment<\/p>\{\/if\}/,'');
    replace(/\{headline\(notice\)\}/g,'<Label text={headline(notice)}/>');
  }else if(file.endsWith('/components/PlaybackTimeline.svelte')){
    use('Label',review+'Label.svelte');
    replace('<strong>{title}</strong>', '<strong><Label text={title}/></strong>');
  }else if(file.endsWith('/components/DetailCard.svelte')){
    use('Label',review+'Label.svelte');
    replace('<h3>{title}</h3>','<h3><Label text={title} scale="large"/></h3>');
  }else if(file.endsWith('/components/EmptyState.svelte')){
    use('Label',review+'Label.svelte');
    replace("import Icon, { type IconName }", "import { type IconName }");
    replace('<Icon name={icon} size={36} />','<Label {icon} scale="large"/>');
    replace('>{title}</svelte:element>','><Label text={title} scale="heading"/></svelte:element>');
  }else if(file.endsWith('/analytics/Dashboard.svelte')){
    use('ApprovedButton',buttonPath);
    replace('<button class="text-link" onclick={() => update({ profileId: undefined })}>Show all profiles</button>',
      '<ApprovedButton actionSize="small" finish="clear" contentSpec={{text:"Show all profiles"}} onclick={() => update({ profileId: undefined })}/>');
  }else if(file.endsWith('/analytics/ReportView.svelte')){
    replace("import ReviewButton from '#lib/ui/components/Button.svelte';",`import ReviewButton from '${buttonPath}';`);
    replace('<ReviewButton actionSize="small" onclick={retry}>Try again</ReviewButton>',
      '<ReviewButton actionSize="small" finish="clear" contentSpec={{text:"Try again"}} onclick={retry}/>');
  }else if(file.endsWith('/components/Header.svelte')){
    use('ApprovedButton',buttonPath);
    replace(/<button type="button" class="icon-button" aria-label="Open browse menu" aria-haspopup="dialog"\s+aria-expanded=\{browseOpen\} aria-controls=\{browseId\} onclick=\{\(\) => browseOpen = true\}>\s*<Icon name="menu" \/>\s*<\/button>/,
      '<ApprovedButton actionSize="regular" finish="clear" iconShape="circle" contentSpec={{icon:"menu",label:"Open browse menu"}} active={browseOpen} popup="dialog" controls={browseId} onclick={() => browseOpen = true}/>');
  }else if(file.endsWith('/components/Pagination.svelte')){
    replace("import Button from './Button.svelte';",`import Button from '${buttonPath}';`);
    for(const title of ['Previous','Next']){
      replace(new RegExp(`>${title}</Button\\s*>`),` actionSize="regular" finish="glass" contentSpec={{text:"${title}"}}/>`);
    }
  }else if(file.endsWith('/components/FormActions.svelte')){
    replace("import Button from './Button.svelte';",`import Button from '${buttonPath}';`);
    replace('onclick={cancel}>{cancelLabel}</Button>', 'onclick={cancel} contentSpec={{text:cancelLabel}}/>');
  }else if(file.endsWith('/components/NextEpisodeScreen.svelte')){
    use('ApprovedButton',buttonPath);
    replace('<Button actionSize="small" finish="clear" onclick={onretry}>Retry</Button>',
      '<ApprovedButton actionSize="small" finish="clear" contentSpec={{text:"Retry"}} onclick={onretry}/>');
  }else if(file.endsWith('/components/RequestDialog.svelte')){
    use('ApprovedFieldItem',fieldPath);
    replace('<label class="check"><input type="checkbox" bind:checked={watchlist} />Add to my watchlist</label>',
      '<ApprovedFieldItem toggle label="Add to my watchlist" bind:checked={watchlist}/>');
  }else if(file.endsWith('/components/SubtitleSearchDialog.svelte')){
    use('ApprovedFieldItem',fieldPath);
    for(const [binding, label] of [['exact','Exact matches only'],['fullDialogue','Hide forced tracks']]){
      replace(`<label class="check"><input type="checkbox" bind:checked={${binding}} />${label}</label>`,
        `<ApprovedFieldItem toggle label="${label}" bind:checked={${binding}}/>`);
    }
  }
  return code;
}
