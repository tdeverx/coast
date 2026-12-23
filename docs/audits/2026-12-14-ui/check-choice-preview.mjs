import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
const browser=await (process.env.BROWSER==='webkit'?webkit:chromium).launch({executablePath:process.env.BROWSER_EXECUTABLE});
const root='http://127.0.0.1:4359';
const sample=(design,state=0)=>root+'/sample.html?'+new URLSearchParams({id:'library',design,state,after:''});

try {
  const page=await browser.newPage({viewport:{width:840,height:760}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  for(const index of [0,1]){
    await page.goto(sample('ChoiceGroup',index));
    const group=page.getByRole('group',{name:'Status',exact:true});
    const options=group.getByRole('menuitemradio');
    await options.first().waitFor();
    assert.deepEqual(await options.evaluateAll(rows=>rows.map(row=>[row.getAttribute('aria-label'),row.getAttribute('aria-checked'),row.hasAttribute('data-field-row')])),
      [['All','true',true],['Saved','false',true],['Watching','false',true]]);
    assert.equal(await group.locator('.menu-label').count(),index?0:1);
    const width=await group.evaluate(el=>el.getBoundingClientRect().width);
    assert.ok(width>180&&width<=224);
    assert.equal(await group.locator('.glass').count(),0);
    await options.first().focus();
    await page.keyboard.press('ArrowDown');
    assert.equal(await options.nth(1).evaluate(el=>el===document.activeElement),true);
  }

  await page.goto(root+'/sample.html?id=library&reference=RowStyleMenu&after');
  await page.getByRole('button',{name:'Open style menu'}).click();
  await page.getByRole('menuitem',{name:'Shape',exact:true}).click();
  const shape=page.getByRole('group',{name:'Shape',exact:true});
  const defaults=shape.getByRole('menuitemradio',{name:'Use default'});
  const square=shape.getByRole('menuitemradio',{name:'Square'});
  assert.equal(await defaults.getAttribute('aria-checked'),'true');
  await square.click();
  assert.equal(await square.getAttribute('aria-checked'),'true');
  assert.ok(await square.isVisible(),'Appearance stays open for non-default selections');
  await defaults.click();
  await shape.waitFor({state:'hidden'});
  assert.deepEqual(errors,[]);
  console.log('Compact Field choices: visible radio options, keyboard navigation, and appearance default/dismissal verified.');
}finally{await browser.close();}
