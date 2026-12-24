import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
const browser=await(process.env.BROWSER==='webkit'?webkit:chromium).launch({executablePath:process.env.BROWSER_EXECUTABLE});
const root='http://127.0.0.1:4359';
const sample=(state,after=true)=>root+'/sample.html?id=library&design=Dialog&state='+state+(after?'&after':'');
try{
  const page=await browser.newPage({viewport:{width:1200,height:800},reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
  page.setDefaultTimeout(7000);
  await page.goto(root+'/docs/audits/2026-12-14-ui/index.html?view=inventory#Dialog');
  const frame=page.locator('#compare iframe').first().contentFrame();
  await frame.getByRole('dialog',{name:'Delete this list?'}).waitFor();
  const inspect=el=>{
    const style=getComputedStyle(el);
    return {variant:el.dataset.coastDialog,material:el.dataset.coastGlassVariant,renderer:el.dataset.coastGlassRenderer,
      width:el.getBoundingClientRect().width,radius:style.borderRadius,
      title:!!el.querySelector('h2 [data-label-size=heading]'),actions:[...el.querySelectorAll('footer button')].map(b=>b.textContent.trim()),
      focus:document.activeElement?.getAttribute('aria-label')};
  };
  await page.goto(sample(0));
  const standard=page.getByRole('dialog',{name:'Delete this list?'});
  await standard.waitFor();
  const normal=await standard.evaluate(inspect);
  const backdrop=el=>getComputedStyle(el,'::backdrop').backgroundColor;
  const standardBackdrop=await standard.evaluate(backdrop);
  assert.match(standardBackdrop,/(?:[/,]\s*)0\.2\)$/);
  assert.deepEqual(normal,{variant:'standard',material:'glassDark',renderer:'css',width:512,radius:'18px',title:true,
    actions:['Cancel','Delete list'],focus:'Close dialog'});
  assert.ok(await standard.getByRole('button',{name:'Delete list'}).evaluate(el=>el.classList.contains('control-danger')));
  const opener=page.getByRole('button',{name:'Open dialog'});
  for(let attempt=0;attempt<4;attempt++){
    await page.keyboard.press('Escape');
    await standard.waitFor({state:'hidden'});
    await opener.focus();
    await page.keyboard.press('Enter');
    await standard.waitFor();
  }
  await standard.getByRole('button',{name:'Cancel'}).click();
  await standard.waitFor({state:'hidden'});
  assert.ok(await opener.evaluate(el=>el===document.activeElement));
  await page.goto(sample(1));
  const wide=page.getByRole('dialog',{name:'Find subtitles'});
  await wide.waitFor();
  const sheet=await wide.evaluate(inspect);
  assert.equal(sheet.variant,'wide');
  assert.equal(sheet.width,864);
  assert.equal(sheet.radius,normal.radius);
  assert.equal(sheet.material,normal.material);
  assert.equal(await wide.evaluate(backdrop),standardBackdrop);
  assert.equal(sheet.renderer,normal.renderer);
  assert.equal(await wide.locator('[data-field-row]').count(),2);
  await wide.getByRole('textbox',{name:'Title'}).fill('New title');
  await wide.getByRole('button',{name:'Search',exact:true}).click();
  await wide.getByRole('status').filter({hasText:'No new subtitle matches'}).waitFor();
  await page.goto(sample(2));
  const alert=page.getByRole('alertdialog',{name:'Remove from history?'});
  await alert.waitFor();
  const compact=await alert.evaluate(inspect);
  assert.ok(compact.width < normal.width);
  assert.equal(compact.material,normal.material);
  assert.equal(await alert.evaluate(backdrop),standardBackdrop);
  assert.deepEqual(compact.actions,['Cancel','Continue']);
  assert.deepEqual(await alert.getByRole('button').evaluateAll(nodes=>nodes.map(node=>node.dataset.finish)),['glass','glass']);
  assert.equal(await alert.getByRole('button',{name:'Close dialog'}).count(),0);
  assert.ok(await alert.getByRole('button',{name:'Cancel'}).evaluate(el=>el===document.activeElement));
  await page.keyboard.press('Escape');
  await alert.waitFor({state:'hidden'});

  await page.setViewportSize({width:390,height:440});
  await page.goto(sample(3));
  const long=page.getByRole('dialog',{name:'Review import changes'});
  await long.waitFor();
  const scroll=long.locator('[data-coast-dialog-body]');
  assert.ok(await scroll.evaluate(el=>el.scrollHeight>el.clientHeight));
  const footer=long.locator('[data-coast-dialog-footer]');
  const before=await footer.boundingBox();
  await scroll.evaluate(el=>el.scrollTop=el.scrollHeight);
  assert.deepEqual(await footer.boundingBox(),before);
  assert.ok(before.y+before.height<=440);
  await page.goto(sample(0,false));
  await page.locator('dialog[open]').waitFor();
  assert.equal(await page.locator('[data-coast-dialog]').count(),0);
  assert.deepEqual(errors,[]);
  console.log('Dialog: Standard and Wide share the shell; focus, form, long content, mobile, and Before verified.');
}finally{await browser.close();}
