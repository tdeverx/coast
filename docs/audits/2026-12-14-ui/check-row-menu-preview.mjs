import {menuType,menuManifest,pickMenu} from './menu-inventory-test.mjs';
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
const browser=await (process.env.BROWSER==='webkit'?webkit:chromium).launch({executablePath:process.env.BROWSER_EXECUTABLE});
const root='http://127.0.0.1:4359';
try {
  const page=await browser.newPage({viewport:{width:1024,height:820}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  for(const state of [0,1]){
    await page.goto(root+'/sample.html?id=row-menu-grid&after&state='+state);
    const menu=page.getByRole('menu',{name:'Options for Library'});
    const sort=menu.getByRole('menuitem',{name:'Sort by',exact:true});
    await sort.waitFor();
    for(const name of ['Media type','Genre','Watch status','Relationships','Availability','Sources','Sort by'])
      assert.equal(await menu.getByRole('menuitem',{name,exact:true}).getAttribute('data-field-row'),'true');
    assert.equal(await menu.getByRole('menuitem',{name:'Admin',exact:true}).count(),state);
    assert.ok(await menu.evaluate(el=>el.getBoundingClientRect().width<=244));
    assert.equal(await menu.locator('[data-field-surface]').count(),0);
    assert.equal(await menu.getAttribute('data-coast-glass-renderer'),'css');
    assert.equal(await menu.getAttribute('data-coast-glass-variant'),'glassDark');
    const rowStyle=el=>{
      const row=getComputedStyle(el), label=el.querySelector('[data-label-size]'),copy=el.querySelector('.choice-copy');
      return {height:el.getBoundingClientRect().height,padding:row.paddingInline,gap:row.columnGap,radius:row.borderRadius,
        scale:label?.getAttribute('data-label-size'),copy:!!copy,ink:copy&&getComputedStyle(copy).getPropertyValue('--label-standalone-opacity')};
    };
    await sort.click();
    const az=page.getByRole('menuitemradio',{name:'Title · A–Z',exact:true});
    await az.waitFor();
    const childMenu=page.getByRole('menu',{name:'Sort by',exact:true});
    await page.waitForFunction(()=>{
      const outer=document.querySelector('[role="menu"][aria-label="Options for Library"]');
      const inner=document.querySelector('[role="menu"][aria-label="Sort by"]');
      if(!inner||!outer)return false;
      const a=outer.getBoundingClientRect(),b=inner.getBoundingClientRect();
      const overlap=Math.min(a.right,b.right)-Math.max(a.left,b.left);
      return Math.abs(overlap-6)<1;
    });
    assert.equal(await childMenu.getAttribute('data-coast-glass-variant'),'glassDark');
    assert.equal(await az.getAttribute('data-field-choice'),'');
    const branchStyle=await sort.evaluate(rowStyle), optionStyle=await az.evaluate(rowStyle);
    for(const key of ['height','padding','gap','radius','scale','copy'])
      assert.equal(branchStyle[key],optionStyle[key],key+' comes from the same Field Item layout');
    await az.click();
    assert.ok((await sort.innerText()).includes('A–Z'));
    if(state){
      await menu.getByRole('menuitem',{name:'Admin',exact:true}).click();
      const admin=page.getByRole('menu',{name:'Admin',exact:true});
      await admin.getByRole('menuitem',{name:'Shape',exact:true}).click();
      const square=page.getByRole('menuitemradio',{name:'Square',exact:true});
      await square.click();
      assert.equal(await square.getAttribute('aria-checked'),'true');
      assert.equal(await admin.getByRole('menuitem',{name:'Reset artwork overrides',exact:true}).count(),1);
    }
  }
  for(const state of [0,3]){
    await page.goto(root+'/sample.html?id=library&design=WorkMenu&after&state='+state);
    const mediaMenu=page.getByRole('menu',{name:/^Actions for /});
    await mediaMenu.waitFor();
    assert.equal(await mediaMenu.getAttribute('popover'),null,'Media menu is shown inline, not hidden behind a launcher');
    assert.equal(await page.getByRole('button',{name:/^Actions for /}).count(),0);
  }
  await page.goto(root+'/docs/audits/2026-12-14-ui/index.html?view=inventory#WorkMenu');
  const picker=page.locator('#component-picker');
  await picker.locator('option[value=WorkMenu]').waitFor({state:'attached'});
  assert.equal(await picker.locator('option[value=WorkMenu]').textContent(),'Menu · Approved');
  assert.equal(await picker.locator('option[value=ChoiceGroup],option[value=RowFilter],option[value=RowStyleMenu]').count(),0);
  const chooser=menuType(page);
  await chooser.waitFor();
  assert.equal(await page.locator('#preview-controls select').count(),0);
  assert.equal(await page.locator('#compare iframe').count(),1);
  const frame=page.locator('#compare iframe');
  const sameFrame=await frame.elementHandle();
  const live=frame.contentFrame();
  await pickMenu(page,'row:watch');
  assert.equal(await page.locator('[data-menu-inventory-target="row:watch"]').getAttribute('aria-pressed'),'true');
  await live.locator('[data-menu-inventory="row:watch"]').waitFor();
  const rowMenu=live.getByRole('menu',{name:'Options for Library'});
  const genre=rowMenu.getByRole('menuitem',{name:'Genre',exact:true});
  await genre.waitFor();
  await page.getByRole('checkbox',{name:'Genre',exact:true}).uncheck();
  await genre.waitFor({state:'detached'});
  const artwork=page.getByRole('checkbox',{name:'Extra artwork choices',exact:true});
  assert.ok(await artwork.isDisabled());
  await page.getByRole('checkbox',{name:'Admin section',exact:true}).check();
  await rowMenu.getByRole('menuitem',{name:'Admin',exact:true}).waitFor();
  assert.equal(await artwork.isDisabled(),false);
  await pickMenu(page,'media:movie');
  const media=live.getByRole('menu',{name:/^Actions for /});
  await media.waitFor();
  const mediaAdmin=media.getByRole('menuitem',{name:'Admin',exact:true});
  await mediaAdmin.waitFor();
  await page.getByRole('checkbox',{name:'Admin view',exact:true}).uncheck();
  await mediaAdmin.waitFor({state:'detached'});
  assert.equal(await frame.evaluate((node,original)=>node===original,sameFrame),true);
  const phone=await browser.newPage({viewport:{width:375,height:750},hasTouch:true});
  await phone.goto(root+'/sample.html?id=row-menu-grid&after&state=0');
  const phoneRoot=phone.getByRole('menu',{name:'Options for Library'});
  await phoneRoot.getByRole('menuitem',{name:'Sort by',exact:true}).click();
  const phoneMenu=phone.getByRole('menu',{name:'Sort by',exact:true});
  await phoneMenu.getByRole('menuitemradio',{name:'Title · A–Z',exact:true}).waitFor();
  const parent=await phone.locator('[role="menu"][aria-label="Options for Library"]').evaluate(el=>({x:el.getBoundingClientRect().x,y:el.getBoundingClientRect().y}));
  const nested=await phoneMenu.evaluate(el=>({x:el.getBoundingClientRect().x,y:el.getBoundingClientRect().y}));
  assert.ok(Math.abs(parent.x-nested.x)<1&&Math.abs(parent.y-nested.y)<1,'Compact drill-in remains stacked, not offset');
  await phone.close();
  assert.deepEqual(errors,[]);
  console.log('Unified inventory Menu, compact Field rows, selection and admin gating verified.');
}finally{await browser.close();}
