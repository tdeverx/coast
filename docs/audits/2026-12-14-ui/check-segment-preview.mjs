import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';

const engine = process.env.BROWSER === 'webkit' ? webkit : chromium;
const browser = await engine.launch({ executablePath:process.env.BROWSER_EXECUTABLE });
try {
  const page = await browser.newPage({viewport:{width:1350,height:850}});
  const errors = [];
  page.on('pageerror', error => { console.error(error.stack); errors.push(error.message); });
  await page.goto('http://127.0.0.1:4359/docs/audits/2026-12-14-ui/index.html?view=inventory#SegmentedControl');
  const iframe = page.locator('#compare iframe');
  await iframe.scrollIntoViewIfNeeded();
  const sample = iframe.contentFrame(), segment = sample.locator('[data-segment]');
  const track = segment.locator('[data-segment-track]'), viewport = segment.locator('.segment-viewport');
  const all = track.locator('[data-index]:not([data-segment-clone])'), library = track.getByRole('button',{name:'Library'});
  const discover = track.getByRole('button',{name:'Discover'});
  const next = segment.getByRole('button',{name:'Next · Sections'});
  const previous = segment.getByRole('button',{name:'Previous · Sections'});
  const overflow = page.getByLabel('Simulate overflow');
  const arrows = page.getByLabel('Show arrows on overflow');
  const state = label => page.locator('#preview-controls').getByRole('button',{name:label,exact:true}).click();
  async function waitForValue(node, fn, expected) {
    const until=Date.now()+2200;
    while(Date.now()<until){
      const current=await node.evaluate(fn);
      if(current===expected) return;
      await page.waitForTimeout(32);
    }
    assert.equal(await node.evaluate(fn),expected);
  }
  const opacity = el => {
    const ink = el.querySelector('.button-ink');
    const shimmerInk = ink.querySelector('.content-shimmer-ink');
    if (!shimmerInk) return getComputedStyle(ink).opacity;
    if (shimmerInk.matches('.sweeping')) return String(Number(getComputedStyle(ink.querySelector('.shimmer-base-alpha')).floodOpacity));
    return getComputedStyle(shimmerInk).opacity;
  };
  const alpha = el => {
    const ctx = document.createElement('canvas').getContext('2d',{willReadFrequently:true});
    ctx.fillStyle=getComputedStyle(el).backgroundColor;
    ctx.fillRect(0,0,1,1);
    return Math.round(ctx.getImageData(0,0,1,1).data[3]/255*100);
  };
  await segment.waitFor();
  assert.equal(await all.count(),4);
  assert.deepEqual(await all.evaluateAll(items=>items.map(item=>[item.dataset.action,item.dataset.finish])),
    Array.from({length:4},()=>['small','clear']));
  assert.equal(await next.count(),0);
  assert.equal(await segment.getAttribute('data-overflow'),'false');
  await waitForValue(library,opacity,'0.6');
  await waitForValue(discover,opacity,'0.8');
  const shimmer=track.locator('.content-shimmer-ink.sweeping');
  await discover.locator('.content-shimmer-ink.sweeping').waitFor();
  assert.equal(await shimmer.count(),1);
  assert.equal(await discover.getAttribute('aria-busy'),null);
  const pill=track.locator('.sliding-pill-indicator');
  await waitForValue(pill,alpha,0);
  const surface=segment.locator('[data-segment-group]');
  const lead=()=>track.locator('[data-indicator]').getAttribute('aria-label');
  const paintedScale=el=>parseFloat(getComputedStyle(el).scale)>1.05;
  await waitForValue(pill,el=>el.getAnimations().length,0);
  const dimensions=el=>[el.getBoundingClientRect().width,el.getBoundingClientRect().height];
  const itemSize=await library.evaluate(dimensions);
  const viewportSize=await viewport.evaluate(dimensions);
  const pillHeight=await pill.evaluate(el=>el.getBoundingClientRect().height);
  await library.hover();
  await waitForValue(library,opacity,'0.8');
  await waitForValue(surface,paintedScale,true);
  const groupSize=await surface.evaluate(el=>{
    const item=el.querySelector('[data-index="1"]');
    const viewport=el.querySelector('.segment-viewport');
    const pill=el.querySelector('.sliding-pill-indicator');
    return {scale:parseFloat(getComputedStyle(el).scale), item:item.getBoundingClientRect().width,
      viewport:viewport.getBoundingClientRect().width,pillHeight:pill.getBoundingClientRect().height,
      itemScale:getComputedStyle(item).scale,itemTransform:getComputedStyle(item).transform};
  });
  assert.ok(Math.abs(groupSize.item/itemSize[0]-groupSize.scale)<.01);
  assert.ok(Math.abs(groupSize.viewport/viewportSize[0]-groupSize.scale)<.01);
  assert.ok(Math.abs(groupSize.pillHeight/pillHeight-groupSize.scale)<.01);
  assert.equal(groupSize.itemScale,'none');
  assert.equal(groupSize.itemTransform,'none');
  // Moving within one button does not move the pill off its anchor.
  await waitForValue(surface,el=>el.getAnimations().length,0);
  const libBox=await library.boundingBox();
  const pillCenter=async()=>{const box=await pill.boundingBox();return box.x+box.width/2;};
  const x1=libBox.x+libBox.width*.30, x2=libBox.x+libBox.width*.70;
  const y=libBox.y+libBox.height/2;
  await page.mouse.move(x1,y);
  await waitForValue(pill,el=>el.getAnimations().length,0);
  const anchored=libBox.x+libBox.width/2;
  assert.ok(Math.abs(await pillCenter()-anchored)<1.5);
  await page.mouse.move(x2,y);
  await page.waitForTimeout(90);
  assert.ok(Math.abs(await pillCenter()-anchored)<1.5);
  assert.equal(await lead(),'Library');

  await waitForValue(pill,alpha,5);
  const insetPoint=async button=>{
    const [rail,item]=await Promise.all([viewport.boundingBox(),button.boundingBox()]);
    return {x:item.x+item.width/2,y:rail.y+1.5};
  };
  const activity=track.getByRole('button',{name:'Activity'});
  await waitForValue(activity,opacity,'0.7');
  const inset=await insetPoint(activity);
  await page.mouse.move(inset.x,inset.y);
  assert.equal(await lead(),'Activity');
  for (let frame=0; frame<8; frame++){
    assert.equal(await pill.evaluate(alpha),5,'hover tint must not dip while moving');
    await page.waitForTimeout(20);
  }
  assert.equal(await activity.getAttribute('aria-pressed'),'false','padding hover does not commit');
  await page.mouse.down();
  await waitForValue(pill,alpha,15);
  await page.mouse.up();
  assert.equal(await activity.getAttribute('aria-pressed'),'true','padding click activates its item');
  await activity.locator('.content-shimmer-ink.sweeping').waitFor();
  assert.equal(await shimmer.count(),1);
  await discover.click();
  await discover.hover();
  await discover.locator('.content-shimmer-ink.sweeping').waitFor();
  await waitForValue(discover,opacity,'0.8');
  await waitForValue(pill,alpha,5);
  await page.mouse.down();
  await waitForValue(discover,opacity,'0.6');
  await waitForValue(pill,alpha,15);
  await waitForValue(discover,
    el=>String(Number(getComputedStyle(el.querySelector('.shimmer-base-alpha')).floodOpacity)),'0.6');
  assert.equal(await discover.locator('.shimmer-colour').evaluate(el=>Number(getComputedStyle(el).floodOpacity)),.2);
  await page.mouse.up();
  await library.hover();
  assert.equal(await lead(),'Library');
  assert.equal(await discover.getAttribute('aria-pressed'),'true');
  await page.mouse.down();
  await waitForValue(pill,alpha,15);
  await waitForValue(library,el=>getComputedStyle(el.querySelector('.button-ink')).filter,'blur(1.25px)');
  await waitForValue(discover,el=>getComputedStyle(el.querySelector('.button-ink')).filter,'none');
  assert.equal(await pill.evaluate(el=>getComputedStyle(el).filter),'none');
  await page.mouse.move(0,0);
  await page.mouse.up();
  await waitForValue(surface,paintedScale,false);
  // WebKit's default macOS Tab setting skips buttons; set keyboard modality
  // then focus this specific button without activating it.
  await page.keyboard.press('Tab');
  await library.focus();
  await waitForValue(library,el=>el.matches(':focus-visible'),true);
  await waitForValue(surface,paintedScale,true);
  assert.equal(await library.evaluate(el=>getComputedStyle(el).transform),'none');
  assert.equal(await lead(),'Library');
  assert.equal(await discover.getAttribute('aria-pressed'),'true');
  assert.equal(await library.locator('.content-shimmer-ink.sweeping').count(),0);
  await waitForValue(pill,alpha,5);
  await page.locator('#component-picker').focus();
  assert.equal(await lead(),'Discover');
  await waitForValue(pill,alpha,0);
  await waitForValue(library,opacity,'0.6');
  await state('Focus');
  assert.equal(await lead(),'Library');
  await waitForValue(pill,alpha,5);
  await waitForValue(library,opacity,'0.8');
  await state('Pressed');
  await waitForValue(library,opacity,'0.6');
  await waitForValue(pill,alpha,15);
  await waitForValue(library,el=>getComputedStyle(el.querySelector('.button-ink')).filter,'blur(1.25px)');
  await waitForValue(discover,el=>getComputedStyle(el.querySelector('.button-ink')).filter,'none');
  assert.equal(await pill.evaluate(el=>getComputedStyle(el).filter),'none');
  await state('Disabled');
  await waitForValue(library,opacity,'0.4');
  assert.equal(await library.isDisabled(),true);
  await waitForValue(library,alpha,0);

  await overflow.check();
  try { await next.waitFor({timeout:2500}); } catch(error) {
    console.error(await segment.evaluate(el=>({ width:el.clientWidth, track:el.querySelector('[data-segment-track]').offsetWidth,
      overflow:el.dataset.overflow, stage:el.parentElement.outerHTML.slice(0,200), buttons:[...el.querySelectorAll('button')].map(b=>b.getAttribute('aria-label')) })));
    throw error;
  }
  assert.equal(await all.count(),4);
  assert.equal(await previous.isDisabled(),false);
  assert.equal(await segment.getAttribute('data-loop'),'true');
  assert.equal(await track.getByRole('button').count(),4,'Visual copies do not add accessible buttons');
  assert.equal(await track.locator('[data-segment-clone][tabindex="-1"][aria-hidden="true"]').count(),16);
  assert.equal(await next.getAttribute('data-finish'),'glass');
  for (const arrow of [previous,next]) {
    const metrics=await arrow.evaluate(button=>{
      const svg=button.querySelector('.button-ink svg:not(.shimmer-definition)');
      const outer=button.getBoundingClientRect(), inner=svg.getBoundingClientRect();
      const mark=svg.getBBox(), vb=svg.viewBox.baseVal;
      return {pill:outer.width>outer.height, offset:[
        inner.left+inner.width*(mark.x+mark.width/2-vb.x)/vb.width-outer.left-outer.width/2,
        inner.top+inner.height*(mark.y+mark.height/2-vb.y)/vb.height-outer.top-outer.height/2
      ]};
    });
    assert.equal(metrics.pill,true);
    assert.ok(metrics.offset.every(value=>Math.abs(value)<1.25),JSON.stringify(metrics));
  }
  await previous.click();
  const settings=track.getByRole('button',{name:'Settings'});
  assert.equal(await settings.getAttribute('aria-pressed'),'true','First wraps backward to last');
  await next.click();
  assert.equal(await discover.getAttribute('aria-pressed'),'true','Last wraps forward to first');
  await next.click();
  assert.equal(await activity.getAttribute('aria-pressed'),'true','Arrows skip a disabled segment');
  await next.click();
  assert.equal(await settings.getAttribute('aria-pressed'),'true');
  assert.equal(await next.isDisabled(),false);
  await next.click();
  assert.equal(await discover.getAttribute('aria-pressed'),'true');
  await page.locator('#component-picker').focus();
  await viewport.evaluate(el=>{
    const start=el.querySelector('[data-index="0"]').offsetLeft;
    const next=el.querySelector('[data-index="4"]').offsetLeft;
    el.scrollTo({left:Math.abs(next-start)/2,behavior:'instant'});
    el.dispatchEvent(new Event('scrollend'));
  });
  await waitForValue(viewport,el=>el.scrollLeft>el.clientWidth,true);
  assert.equal(await discover.getAttribute('aria-pressed'),'true','Scrolling the loop does not activate an item');
  await discover.press('ArrowLeft');
  assert.equal(await settings.getAttribute('aria-pressed'),'true','Keyboard navigation wraps as well');
  await settings.press('ArrowRight');
  assert.equal(await discover.getAttribute('aria-pressed'),'true');

  await arrows.uncheck();
  await next.waitFor({state:'detached'});
  assert.equal(await segment.getAttribute('data-overflow'),'true');
  assert.equal(await viewport.evaluate(el=>el.scrollWidth>el.clientWidth),true);
  await arrows.check();
  await next.waitFor();
  await overflow.uncheck();
  await next.waitFor({state:'detached'});
  assert.equal(await segment.getAttribute('data-overflow'),'false');
  assert.equal(await segment.getAttribute('data-loop'),'false');
  assert.equal(await track.locator('[data-segment-clone]').count(),0);
  await state('Rest');
  const firstFrame=await library.evaluate(el=>new Promise(resolve=>{
    const svg=el.querySelector('.shimmer-definition');
    const ink=el.querySelector('.content-shimmer-ink');
    el.click();
    requestAnimationFrame(()=>{
      const firstTime=svg.getCurrentTime();
      const first={same:svg===el.querySelector('.shimmer-definition'),running:ink.matches('.sweeping')&&!svg.animationsPaused()};
      requestAnimationFrame(()=>resolve({...first,advancing:svg.getCurrentTime()>firstTime}));
    });
  }));
  assert.deepEqual(firstFrame,{same:true,running:true,advancing:true});
  await page.mouse.move(0,0);
  await waitForValue(pill,alpha,0);
  assert.equal(await library.getAttribute('aria-pressed'),'true');
  await page.emulateMedia({reducedMotion:'reduce'});
  await shimmer.waitFor({state:'detached'});
  assert.equal(await viewport.evaluate(el=>getComputedStyle(el).scrollBehavior),'auto');
  assert.equal(await pill.evaluate(el=>getComputedStyle(el).transitionDuration),'0s');
  await waitForValue(surface,el=>getComputedStyle(el).scale,'none');
  assert.deepEqual(errors,[]);
  console.log('Segment passed: fit, automatic overflow, optional shared arrows, input states, keyboard and reduced motion.');
} finally {
  await browser.close();
}
