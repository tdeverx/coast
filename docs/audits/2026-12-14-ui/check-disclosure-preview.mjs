import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';

const browser=await (process.env.BROWSER==='webkit'?webkit:chromium).launch({executablePath:process.env.BROWSER_EXECUTABLE});
const base='http://127.0.0.1:4359';
try {
  const page=await browser.newPage({viewport:{width:360,height:680}});
  for(const [index,variant] of ['standard','grouped'].entries()){
    await page.goto(`${base}/sample.html?id=disclosure-grid&state=${index}&after`);
    const fixture=page.locator(`[data-disclosure="${variant}"]`);
    const trigger=fixture.getByRole('button',{name:'Artwork',exact:true});
    const plate=fixture.locator('.field-glass-plate').first();
    const original=await plate.elementHandle();
    const closed=await plate.evaluate(el=>el.getBoundingClientRect().height);
    assert.equal(await fixture.locator('details').count(),0);
    const child=fixture.getByRole('switch',{name:'Dim artwork',exact:true});
    assert.equal(await child.count(),0,'Collapsed content cannot receive keyboard focus');
    const top=await trigger.evaluate(el=>el.getBoundingClientRect().top);
    const badge=trigger.locator('[data-owned-button]').or(trigger.and(fixture.locator('[data-owned-button]'))).first();
    assert.equal(await badge.getAttribute('data-action'),'badge');
    async function verifyMidMotion(direction,closed,open){
      const sizes=await page.evaluate(async({variant,direction,closed,open})=>{
        const motion=document.querySelector('.reveal').getAnimations().find(a=>a.transitionProperty==='grid-template-rows');
        if(!motion)return null;
        await motion.ready;
        const duration=motion.effect.getTiming().duration;
        const stages=[];
        motion.pause();
        for(const fraction of [.15,.5,.85]){
          motion.currentTime=duration*fraction;
          const panels=[...document.querySelectorAll('[data-disclosure] .field-glass-plate')];
          const bounds=panels.map(e=>e.getBoundingClientRect());
          const clip=document.querySelector('.reveal').getBoundingClientRect();
          const nested=document.querySelector('.nested');
          const nestedStyle=getComputedStyle(nested);
          stages.push({height:bounds[0].height,clipHeight:clip.height,panels:panels.length,
            outerY:bounds[0].y,lowerY:bounds[1]?.y,opacity:nestedStyle.opacity,
            translate:nestedStyle.translate,visible:nestedStyle.visibility==='visible'});
        }
        await motion.play();
        return stages;
      },{variant,direction,closed,open});
      assert.ok(sizes,direction+' produces an animated reveal');
      for(const sample of sizes){
        assert.ok(sample.clipHeight>0);
        assert.equal(sample.outerY,sizes[0].outerY,'Opening and closing leave the trigger anchored');
        assert.equal(sample.opacity,'1','Never fade an ancestor of glass panels or controls');
        assert.equal(sample.translate,'none','Keep glass sampling coordinates stable');
        assert.equal(sample.visible,true);
        if(variant==='standard'){
          assert.equal(sample.panels,3);
          assert.equal(sample.lowerY,sizes[0].lowerY,'Individual glass panels stay in place');
          assert.equal(sample.height,closed);
        }else{
          assert.equal(sample.panels,1);
          assert.ok(sample.height>closed);
          if(open!==undefined)assert.ok(sample.height<open);
        }
      }
      const grows=direction==='open';
      for(let i=1;i<sizes.length;i++)
        assert.ok(grows?sizes[i].clipHeight>sizes[i-1].clipHeight:sizes[i].clipHeight<sizes[i-1].clipHeight);
    }
    await trigger.focus();
    await page.keyboard.press('Space');
    await child.waitFor();
    {
      assert.equal(await trigger.getAttribute('aria-expanded'),'true');
      await page.waitForFunction(()=>!!document.querySelector('.reveal')?.getAnimations().find(a=>a.transitionProperty==='grid-template-rows'));
      assert.equal(await fixture.locator('.reveal').evaluate(el=>getComputedStyle(el).transitionTimingFunction),'cubic-bezier(0.28, 0.76, 0.32, 1)');
    }
    await verifyMidMotion('open',closed);
    await page.waitForFunction(()=>!document.querySelector('.reveal')?.getAnimations().length);
    assert.ok(Math.abs(await trigger.evaluate(el=>el.getBoundingClientRect().top)-top)<1,'Opening keeps the trigger anchored');
    const open=await plate.evaluate(el=>el.getBoundingClientRect().height);
    assert.equal(await plate.evaluate((el,previous)=>el===previous,original),true);
    assert.ok(variant==='standard'?Math.abs(open-closed)<1:open>closed+40,variant+' glass grows only for shared frames');
    const fluid=await fixture.locator('[data-field-row]').evaluateAll(rows=>rows.slice(1).map((el,index)=>{
      const current=el.getBoundingClientRect(),prev=rows[index].getBoundingClientRect();
      return {x:current.x,height:current.height,gap:current.top-prev.bottom};
    }));
    assert.equal(fluid.length,2);
    assert.ok(Math.abs(fluid[0].x-fluid[1].x)<1);
    assert.ok(Math.abs(fluid[0].height-fluid[1].height)<1);
    if(variant==='standard'){
      const plates=await fixture.locator('.field-glass-plate').evaluateAll(all=>all.map(el=>{
        const area=el.getBoundingClientRect();
        return {top:area.top,bottom:area.bottom,x:area.x,width:area.width};
      }));
      assert.equal(plates.length,3);
      const frameInset=await fixture.locator('[data-field-row]').nth(1).evaluate(el=>el.getBoundingClientRect().top-el.closest('[data-field-surface]').getBoundingClientRect().top);
      assert.ok(frameInset>2);
      for(let i=1;i<plates.length;i++){
        assert.ok(Math.abs(plates[i].top-plates[i-1].bottom-frameInset)<1,JSON.stringify(plates));
        assert.ok(Math.abs(plates[i].x-plates[0].x)<1);
        assert.ok(Math.abs(plates[i].width-plates[0].width)<1);
      }
    }else{
      assert.equal(await fixture.locator('.field-glass-plate').count(),1);
      assert.ok(Math.abs(fluid[0].gap-2)<1);
      assert.ok(Math.abs(fluid[1].gap-2)<1);
    }
    assert.equal(await fixture.evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
    await child.click();
    await trigger.click();
    {
      assert.equal(await trigger.getAttribute('aria-expanded'),'false');
      await page.waitForFunction(()=>!!document.querySelector('.reveal')?.getAnimations().find(a=>a.transitionProperty==='grid-template-rows'));
    }
    await verifyMidMotion('close',closed,open);
    assert.equal(await fixture.locator('.reveal').evaluate(el=>el.inert && el.getAttribute('aria-hidden')==='true'),true);
    await trigger.click();
    await child.waitFor();
    await page.waitForFunction(()=>document.querySelector('[data-disclosure]')?.querySelector('[role=switch]')?.checked===false);
    await page.emulateMedia({reducedMotion:'reduce'});
    await trigger.click();
    await page.waitForFunction(()=>document.querySelector('.reveal')?.getBoundingClientRect().height===0);
    assert.equal(await fixture.locator('.reveal').evaluate(el=>el.getAnimations().length),0);
    await page.emulateMedia({reducedMotion:'no-preference'});
  }
  await page.goto(base+'/docs/audits/2026-12-14-ui/index.html?view=inventory#editor.disclosure');
  const frame=page.locator('#compare iframe');
  await frame.contentFrame().locator('[data-disclosure=standard]').waitFor();
  const originalFrame=await frame.elementHandle();
  const live=frame.contentFrame();
  const sharedPlate=live.locator('.field-glass-plate').first();
  const handle=await sharedPlate.elementHandle();
  const sharedTrigger=live.getByRole('button',{name:'Artwork',exact:true});
  const originalTrigger=await sharedTrigger.elementHandle();
  await sharedTrigger.click();
  const row=live.getByRole('switch',{name:'Dim artwork'});
  await row.waitFor();
  await row.click();
  const originalRow=await row.elementHandle();
  for(const variant of ['Grouped','Standard']){
    await page.getByRole('group',{name:'Variants'}).getByRole('button',{name:variant,exact:true}).click();
    await frame.contentFrame().locator('[data-disclosure='+variant.toLowerCase()+']').waitFor();
    assert.equal(await frame.count(),1);
    assert.equal(await sharedPlate.evaluate((el,old)=>el===old,handle),true);
    assert.equal(await sharedTrigger.evaluate((el,old)=>el===old,originalTrigger),true);
    assert.equal(await row.evaluate((el,old)=>el===old&&!el.checked,originalRow),true);
    assert.equal(await frame.evaluate((el,old)=>el===old,originalFrame),true);
  }
  console.log('Disclosure: One live preview; Standard and Grouped open and close with matching gaps.');
} finally {await browser.close();}
