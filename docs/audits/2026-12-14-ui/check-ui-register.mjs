
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
const browser=await(process.env.BROWSER==='webkit'?webkit:chromium).launch({executablePath:process.env.BROWSER_EXECUTABLE});
const review='http://127.0.0.1:4359/docs/audits/2026-12-14-ui/';
try{
  const page=await browser.newPage({viewport:{width:1400,height:950}});
  page.setDefaultTimeout(6500);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(review+'index.html?view=inventory#Button');
  await page.getByRole('link',{name:'Register',exact:true}).click();
  await page.getByRole('heading',{name:'UI register',exact:true}).waitFor();
  const filter=page.getByLabel('Show',{exact:true});
  await filter.selectOption('Approved');
  assert.equal(await page.locator('#register-results > section > ul > li').count(),7);
  await filter.selectOption('Reusable candidate');
  await page.getByRole('searchbox',{name:'Find an item'}).fill('CountdownDigits');
  assert.equal(await page.locator('#register-results > section > ul > li').count(),1);
  await page.getByRole('searchbox',{name:'Find an item'}).fill('Rating');
  await filter.selectOption('Merge');
  const rating=page.locator('#register-results > section > ul > li').filter({has:page.getByText('Rating',{exact:true})});
  await rating.getByRole('link',{name:'Destination: Field Item',exact:true}).waitFor();
  assert.ok((await page.request.get(review+'UI-REGISTER.json')).ok());
  const data=await (await page.request.get(review+'UI-REGISTER.json')).json();
  assert.equal(data.active.length,44);
  assert.equal(data.historical.length,109);
  assert.deepEqual(data.active.find(item=>item.id==='Toast').replaces,['PlainToast']);
  await page.goto(review+'migrations.html#PlainToast');
  await page.locator('#merge #PlainToast iframe').contentFrame().locator('.toast-standard-copy').waitFor();
  await page.goto(review+'migrations.html#NotificationToasts');
  await page.locator('#keep #NotificationToasts iframe').contentFrame().locator('.toast-deck .toast-head').waitFor();
  const destinations=[
    ['Toast','.toast-deck .toast-head'],
    ['editor.separator','[data-glass-separator]'],
    ['Header','header'],
    ['MetadataEditor','dialog[open]','Dialog'],
    ['ActivityHeader','[data-identity=activity] [data-label-size]','account.identity'],
    ['FactList','[data-display=rows] [data-label-size]','MetricGrid'],
    ['FriendsPanel','[role=dialog]','Panel'],
    ['NotificationInbox','[role=dialog]','Panel'],
    ['RequestDialog','dialog[open]','Dialog'],
    ['StreamsPanel','[role=dialog]','Panel']
  ];
  for(const [id,selector,owner=id] of destinations){
    await page.goto(review+'index.html?view=inventory#'+id);
    await page.locator('#component-picker option[value="'+owner+'"]').waitFor({state:'attached'});
    assert.doesNotMatch(await page.locator('#component-picker option[value="'+owner+'"]').textContent(),/Approved$/);
    assert.equal(await page.locator('#component-picker').inputValue(),owner);
    const iframe=page.locator('#compare .preview-pane:not([hidden]) iframe'+(owner!==id?'[src*="'+id+'"]':'')).first();
    await iframe.scrollIntoViewIfNeeded();
    const preview=iframe.contentFrame();
    const rendered=preview.locator(selector).first();
    if(['NotificationInbox','StreamsPanel'].includes(id)){
      await rendered.waitFor({state:'attached'});
      if(!await rendered.isVisible())await preview.getByRole('button',{name:id==='NotificationInbox'?'Open notification example':'Open streams example',exact:true}).click();
    }
    try{await rendered.waitFor({state:'visible'});}catch(error){throw Error(id+': '+error.message+' · '+errors.join('; '));}
  }
  // A grouped workflow must return from Before to the same live example.
  await page.goto(review+'index.html?view=inventory#JobsSettings');
  const usage=page.locator('#compare [data-pane=usage]:not([hidden])');
  await usage.locator('iframe[src*="reference=JobsSettings"]').waitFor();
  await usage.getByRole('link',{name:'View original'}).click();
  const original=page.locator('#original iframe');
  await original.waitFor();
  const before=new URL(await original.evaluate(el=>el.src));
  assert.equal(before.searchParams.get('reference'),'JobsSettings');
  assert.equal(before.searchParams.has('after'),false);
  await page.getByRole('link',{name:'Back to New UI'}).click();
  await usage.locator('iframe[src*="reference=JobsSettings"]').waitFor();
  assert.equal(await page.locator('#component-picker').inputValue(),'settings.sidebar');
  assert.deepEqual(errors,[]);
  console.log('UI register: search, seven approvals, migration links, plain and rich toasts, and restored previews verified.');
}finally{await browser.close();}
