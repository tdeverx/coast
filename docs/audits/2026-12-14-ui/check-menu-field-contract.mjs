import {menuType,menuManifest,pickMenu} from './menu-inventory-test.mjs';
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
const browser=await (process.env.BROWSER==='webkit'?webkit:chromium).launch({executablePath:process.env.BROWSER_EXECUTABLE});
const root='http://127.0.0.1:4359';
try{
  const page=await browser.newPage({viewport:{width:1440,height:950}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(root+'/docs/audits/2026-12-14-ui/index.html?view=inventory#WorkMenu');
  const picker=menuType(page);
  await picker.waitFor();
  const targets=(await menuManifest(page)).examples.map(item=>item.id);
  const frame=page.locator('#compare iframe').contentFrame();
  let rowCount=0; const failures=[], skipped=[];
  const standard=await (async()=>{await page.goto(root+'/sample.html?id=row-menu-grid&after&state=1');
    const row=page.getByRole('menuitem',{name:'Media type',exact:true});await row.waitFor();
    return row.evaluate(el=>{const css=getComputedStyle(el);return {h:el.getBoundingClientRect().height,p:css.paddingInline,r:css.borderRadius,g:css.columnGap};});})();
  await page.goto(root+'/docs/audits/2026-12-14-ui/index.html?view=inventory#WorkMenu');
  await picker.waitFor();
  let material;
  async function checkMaterial(menu){
    const current=await menu.evaluate(el=>{
      const pane=getComputedStyle(el), backdrop=getComputedStyle(el,'::backdrop');
      const content=getComputedStyle(el.querySelector(':scope > .menu-content'));
      return {preset:el.dataset.coastGlassVariant,renderer:el.dataset.coastGlassRenderer,
        opacity:pane.opacity,filter:pane.filter,blend:pane.mixBlendMode,fill:pane.backgroundColor,
        artwork:pane.backgroundImage,backdropFilter:pane.backdropFilter||pane.webkitBackdropFilter,
        shadow:pane.boxShadow,contentOpacity:content.opacity,contentFilter:content.filter,
        contentBackground:content.backgroundColor,scrim:backdrop.backgroundColor,
        scrimFilter:backdrop.backdropFilter||backdrop.webkitBackdropFilter};
    });
    assert.equal(current.preset,'glassDark');assert.equal(current.renderer,'css');
    assert.equal(current.opacity,'1');assert.equal(current.filter,'none');assert.equal(current.blend,'normal');
    assert.equal(current.artwork,'none');assert.equal(current.contentOpacity,'1');assert.equal(current.contentFilter,'none');
    assert.equal(current.contentBackground,'rgba(0, 0, 0, 0)');
    assert.equal(current.scrim,'rgba(0, 0, 0, 0)');assert.equal(current.scrimFilter,'none');
    if(material)assert.deepEqual(current,material,'All menu surfaces must paint the exact same dark glass');
    else material=current;
  }
  async function checkSurface(id,menu){
    await checkMaterial(menu);
    const rows=await menu.locator(':is([role="menuitem"],[role="menuitemradio"],[role="menuitemcheckbox"])').evaluateAll(nodes=>nodes.filter(n=>n.getClientRects().length>0&&getComputedStyle(n).visibility!=='hidden').map(el=>{
      const row=(el.hasAttribute('data-field-group-control')||el.hasAttribute('data-rating-choice'))?el.closest('[data-field-action-group]')??el:el;
      const css=getComputedStyle(row);
      return {label:el.getAttribute('aria-label')??el.innerText,h:row.getBoundingClientRect().height,p:css.paddingInline,r:css.borderRadius,g:css.columnGap,
        rating:!!row.querySelector('[data-field-star]'),group:row.hasAttribute('data-field-action-group'),hasField:row.hasAttribute('data-field-row'),hasCopy:row.hasAttribute('data-field-action-group')||!!el.querySelector('.choice-copy')};
    }));
    rowCount+=rows.length;
    for(const row of rows)if(!row.hasField||!row.hasCopy|| (row.group?['r','g']:['p','r','g']).some(key=>row[key]!==standard[key])||row.h!==standard.h)failures.push([id,row]);
  }
  for(const target of targets){
    await pickMenu(page,target);
    await frame.locator(`[data-menu-inventory="${target}"]`).waitFor({state:'attached'});
    const menu=frame.locator('[role=menu].inline-preview:visible').first();
    try {await menu.waitFor({timeout:1800});}catch{skipped.push(target);continue;}
    await checkSurface(target,menu);
  }
  await pickMenu(page,'row:watch');
  const libraryMenu=frame.getByRole('menu',{name:'Options for Library'});
  await libraryMenu.getByRole('menuitem',{name:'Sort by',exact:true}).click();
  const sort=frame.getByRole('menu',{name:'Sort by',exact:true});
  await sort.waitFor();
  await checkSurface('library:sort',sort);
  await sort.press('Escape');
  await pickMenu(page,'media:movie');
  const active=frame.getByRole('menu',{name:/^Actions for /});
  await active.waitFor();
  for(const name of ['Share','Admin','Manage']){
    const button=active.getByRole('menuitem',{name,exact:true});
    if(!await button.count())continue;
    await button.click();
    const flyout=frame.getByRole('menu',{name,exact:true});
    await flyout.waitFor();
    await checkSurface('movie:'+name,flyout);
    await flyout.press('Escape');
  }
  assert.deepEqual(failures,[]);
  assert.deepEqual(skipped,[],'Every Menu example renders an inline menu');
  assert.deepEqual(errors,[]);
  console.log(`Checked ${rowCount} rows across ${targets.length-skipped.length}/${targets.length} menu examples.`);
  if(skipped.length) console.log('No inline surface in: '+skipped.join(', '));
} finally {await browser.close();}
