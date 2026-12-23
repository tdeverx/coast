import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
const browser=await (process.env.BROWSER==='webkit'?webkit:chromium).launch({executablePath:process.env.BROWSER_EXECUTABLE});
const root='http://127.0.0.1:4359';
try{
  const page=await browser.newPage({viewport:{width:1440,height:950},reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(root+'/docs/audits/2026-12-14-ui/index.html?view=inventory#FieldItem');
  const frame=page.locator('#compare iframe');
  const originalFrame=await frame.elementHandle();
  const preview=frame.contentFrame();
  const {height:standardRowHeight}=await preview.locator('[data-field-grid] [data-field-row]').first().evaluate(el=>({height:el.getBoundingClientRect().height,inset:getComputedStyle(el).paddingInline}));
  await page.locator('[data-field-kind=actions]').click();
  const geometry=async label=>{
    const group=preview.getByRole('group',{name:label,exact:true});
    await group.waitFor();
    return group.evaluate(el=>{
      const row=el.getBoundingClientRect(),style=getComputedStyle(el);
      if([...el.querySelectorAll('[data-field-group-control]')].some(button=>button.dataset.action!=='regular'||button.dataset.finish!=='clear'||!button.hasAttribute('data-owned-button')))throw Error('Each group action must use its shared Clear Button size');
      const controls=[...el.querySelectorAll('[data-field-group-control]')].map(item=>item.getBoundingClientRect());
      const rail=el.querySelector('[data-field-action-rail]'), railStyle=getComputedStyle(rail);
      return {count:controls.length,height:row.height,start:row.left,end:row.right,railStart:rail.getBoundingClientRect().left,top:row.top,bottom:row.bottom,inset:style.paddingInline,gap:railStyle.columnGap,railInset:railStyle.paddingInline,fit:rail.scrollWidth<=rail.clientWidth+1,slots:controls.map(({x,y,width,height})=>({x,y,width,height}))};
    });
  };
  const baseline=await geometry('Rating');
  assert.equal(baseline.count,5);
  assert.equal(baseline.height,standardRowHeight);
  function evenlySpaced({slots,start,end}){
    const centres=slots.map(slot=>slot.x+slot.width/2);
    const pitch=centres[1]-centres[0];
    assert.ok(centres.slice(1).every((value,i)=>Math.abs((value-centres[i])-pitch)<.1));

  }
  evenlySpaced(baseline);
  function matchingInsets({start,end,top,bottom,slots},menu=true){
    const first=slots[0],last=slots.at(-1),topGap=first.y-top;
    assert.ok(Math.abs(end-last.x-last.width-(menu?2:1)*topGap)<.15);
    if(menu)assert.ok(Math.abs(first.x-start-2*topGap)<.15);
    else assert.ok(first.x-start>2*topGap);
    assert.ok(Math.abs(bottom-first.y-first.height-topGap)<.15);
  }
  function equalGaps({start,end,railStart,slots},menu){
    const first=slots[0],last=slots.at(-1);
    const gaps=[first.x-(menu?start:railStart),...slots.slice(1).map((slot,i)=>slot.x-slots[i].x-slots[i].width),end-last.x-last.width];
    assert.ok(gaps[0]>0&&gaps.every(gap=>Math.abs(gap-gaps[0])<.15),JSON.stringify(gaps));
  }
  matchingInsets(baseline,false);
  await preview.getByRole('group',{name:'Rating',exact:true}).locator('[data-field-action-caption]').waitFor();
  assert.ok(baseline.fit);
  assert.ok(baseline.slots[0].width===24&&baseline.height>=baseline.slots[0].height);
  const stars=preview.getByRole('group',{name:'Rating',exact:true}).locator('.star-mark');
  const clips=await stars.evaluateAll(nodes=>nodes.map(star=>({
    fraction:getComputedStyle(star).getPropertyValue('--fraction'),
    outline:getComputedStyle(star.querySelector('.star-outline')).clipPath,
    fill:getComputedStyle(star.querySelector('.star-fill')).clipPath
  })));
  assert.equal(clips[2].fraction.trim(),'50%');
  assert.match(clips[2].outline,/50%\)$/);
  assert.match(clips[2].fill,/50%/);
  assert.match(clips[0].outline,/100%\)$/);
  const outlineInk=await stars.nth(2).evaluate(star=>{
    const outline=getComputedStyle(star.querySelector('.star-outline'));
    const fill=getComputedStyle(star.querySelector('.star-fill'));
    const ink=getComputedStyle(star.closest('.content-shimmer-ink'));
    const note=document.createElement('span');note.style.opacity='var(--control-ink-inactive-opacity)';star.append(note);
    const noteOpacity=Number(getComputedStyle(note).opacity);note.remove();
    return {note:noteOpacity,
      outline:Number(outline.opacity)*Number(ink.opacity),fill:Number(fill.opacity)*Number(ink.opacity)};
  });
  assert.ok(Math.abs(outlineInk.outline-outlineInk.note)<.001);
  assert.ok(outlineInk.fill>outlineInk.outline);
  const strokes=await stars.nth(2).evaluate(star=>[...star.querySelectorAll('svg path')].map(path=>getComputedStyle(path).strokeWidth));
  assert.ok(strokes.length>=2 && strokes.every(stroke=>stroke==='2.7px'),JSON.stringify(strokes));
  const four=preview.getByRole('button',{name:'4 stars',exact:true});
  const fourthMark=await stars.nth(3).boundingBox();
  const fourthTarget=await four.boundingBox();
  await page.mouse.move(fourthMark.x+fourthMark.width/4,fourthMark.y+fourthMark.height/2);
  await preview.getByRole('status').filter({hasText:'3.5 stars'}).first().waitFor();
  assert.deepEqual(await preview.locator('[data-field-star-hover]').evaluateAll(items=>items.map(el=>el.getAttribute('aria-label'))),['1 stars','2 stars','3 stars','4 stars']);
  const emptyOutline=stars.nth(4).locator('.star-outline');
  assert.equal(await emptyOutline.evaluate(el=>getComputedStyle(el).opacity),'1');
  assert.equal(await emptyOutline.evaluate(el=>getComputedStyle(el.closest('.button-ink')).getPropertyValue('--button-ink-opacity').trim()),'.7');
  for(const [x,value] of [[fourthTarget.x-1,3],[fourthTarget.x+1,3.5],[fourthMark.x+fourthMark.width-1,4]]){
    await page.mouse.move(x,fourthMark.y+fourthMark.height/2);
    await preview.getByRole('status').filter({hasText:new RegExp('^'+String(value).replace('.','[.]')+' stars')}).first().waitFor();
    assert.equal(await stars.nth(3).evaluate(el=>getComputedStyle(el).getPropertyValue('--fraction').trim()),value===3?'0%':value===3.5?'50%':'100%');
    assert.equal(await four.getAttribute('data-field-star-hover'),value===3?null:'true');
  }
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.mouse.move(0,0);
  const liveShimmer=await four.evaluate(el=>new Promise(resolve=>{
    const samples=[];
    const r=el.getBoundingClientRect();
    el.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',bubbles:true,clientX:r.x+r.width/4,clientY:r.y+r.height/2}));
    function frame(){
      const svg=el.querySelector('.shimmer-definition');
      const band=svg?.querySelector('feImage');
      samples.push({moving:!!el.querySelector('.sweeping'),time:svg?.getCurrentTime()??0,x:band?.x.animVal.value??null});
      if(samples.length<8)requestAnimationFrame(frame);
      else {el.closest('.menu-rating').dispatchEvent(new PointerEvent('pointerleave',{pointerType:'mouse'}));resolve(samples);}
    }
    requestAnimationFrame(frame);
  }));
  const firstLive=liveShimmer.findIndex(frame=>frame.moving);
  assert.ok(firstLive>=0&&firstLive<=3,JSON.stringify(liveShimmer));
  assert.ok(liveShimmer.slice(firstLive+1).some(frame=>frame.time>liveShimmer[firstLive].time&&frame.x!==liveShimmer[firstLive].x),JSON.stringify(liveShimmer));

  await page.mouse.move(fourthTarget.x-1,fourthTarget.y+fourthTarget.height/2);
  assert.equal(await four.getAttribute('data-field-star-hover'),null);
  assert.equal(await four.evaluate(async el=>{
    await Promise.allSettled(el.getAnimations().map(animation=>animation.finished));
    return getComputedStyle(el).transform;
  }),'none');
  assert.equal(await four.evaluate(el=>getComputedStyle(el).getPropertyValue('--button-ink-opacity').trim()),'.7');
  await four.hover({position:{x:8,y:12}});
  assert.equal(await four.getAttribute('data-field-star-hover'),'true');
  for(let i=0;i<20&&await four.evaluate(el=>getComputedStyle(el).transform==='none');i++)await new Promise(r=>setTimeout(r,16));
  assert.notEqual(await four.evaluate(el=>getComputedStyle(el).transform),'none');
  await page.emulateMedia({reducedMotion:'reduce'});
  await preview.getByRole('button',{name:'2 stars',exact:true}).hover();
  assert.equal(await preview.locator('[data-field-star-hover]').count(),2);
  const secondGlyph=await stars.nth(1).boundingBox();
  const thirdGlyph=await stars.nth(2).boundingBox();
  await page.mouse.move((secondGlyph.x+secondGlyph.width+thirdGlyph.x)/2,secondGlyph.y+secondGlyph.height/2);
  await preview.getByRole('status').filter({hasText:/^2 stars/}).first().waitFor({timeout:3000});
  assert.equal(await preview.locator('[data-field-star-hover]').count(),2);
  await page.mouse.move(0,0);
  assert.equal(await preview.locator('[data-field-star-hover]').count(),0);
  assert.ok(Number(await emptyOutline.evaluate(el=>getComputedStyle(el).opacity))<1);

  const fieldHalf=preview.getByRole('button',{name:'3.5 stars',exact:true});
  const thirdWhole=preview.locator('[data-rating-choice="3"]');
  await thirdWhole.focus();
  await page.keyboard.press(process.env.BROWSER==='webkit'?'ArrowRight':'Tab');
  assert.ok(await fieldHalf.evaluate(el=>el===document.activeElement),'Keyboard must reach the 3.5-star target');
  await page.keyboard.press('ArrowRight');
  assert.ok(await four.evaluate(el=>el===document.activeElement),'Arrow can move from half to full');
  await page.keyboard.press('ArrowLeft');
  assert.ok(await fieldHalf.evaluate(el=>el===document.activeElement),'Arrow can focus the half again');
  await preview.getByRole('status').filter({hasText:'3.5 stars'}).first().waitFor();
  assert.equal(await four.getAttribute('data-field-star-hover'),'true');
  assert.equal(await stars.nth(3).evaluate(el=>getComputedStyle(el).getPropertyValue('--fraction').trim()),'50%');
  assert.equal(await emptyOutline.evaluate(el=>getComputedStyle(el).opacity),'1');


  await page.keyboard.press('Enter');
  await preview.getByRole('status').filter({hasText:'3.5 stars'}).first().waitFor();
  await page.emulateMedia({reducedMotion:'no-preference'});
  await stars.nth(3).locator('xpath=ancestor::button[1]').hover({position:{x:8,y:12}});
  await page.mouse.down();
  const readBlur=()=>stars.evaluateAll(nodes=>nodes.map(star=>{
    const filter=getComputedStyle(star.closest('.button-ink')).filter;
    return Number(filter.match(/blur\(([\d.]+)px\)/)?.[1]??0);
  }));
  let blurs=[];
  for(let i=0;i<30;i++){
    blurs=await readBlur();
    if(blurs.slice(0,4).every(amount=>amount>0))break;
    await new Promise(r=>setTimeout(r,16));
  }
  assert.ok(blurs.slice(0,4).every(amount=>amount>0)&&blurs[4]===0,JSON.stringify(blurs));
  await page.mouse.move(0,0);
  await page.mouse.up();

  await page.emulateMedia({reducedMotion:'reduce'});
  const starRow=await preview.getByRole('group',{name:'Rating',exact:true}).boundingBox();
  const secondAfter=await stars.nth(1).boundingBox(),thirdAfter=await stars.nth(2).boundingBox();
  const between=(secondAfter.x+secondAfter.width+thirdAfter.x)/2;
  await page.mouse.click(between,starRow.y+1);
  await preview.locator('[data-rating-choice="2"][aria-pressed=true]').waitFor({timeout:5000});
  await page.mouse.click(between,starRow.y+1);
  await preview.locator('[data-rating-choice="2"][aria-pressed=false]').waitFor({timeout:5000});

  await page.mouse.click(starRow.x+2,starRow.y+starRow.height/2);
  await preview.locator('[data-rating-choice="0.5"][aria-pressed=true]').waitFor({timeout:5000});
  await page.mouse.click(starRow.x+2,starRow.y+starRow.height/2);
  await preview.locator('[data-rating-choice="0.5"][aria-pressed=false]').waitFor({timeout:5000});
  await page.mouse.click(starRow.x+starRow.width-2,starRow.y+starRow.height/2);
  await preview.locator('[data-rating-choice="5"][aria-pressed=true]').waitFor({timeout:5000});
  await page.mouse.move(0,0);
  async function assertStaysScaled(locator){
    const scale=await locator.evaluate(async el=>{
      await Promise.allSettled(el.getAnimations().map(a=>a.finished));
      const transform=getComputedStyle(el).transform;
      return transform==='none'?1:new DOMMatrix(transform).a;
    });
    assert.ok(scale>1,JSON.stringify({scale}));
  }
  await page.emulateMedia({reducedMotion:'no-preference'});
  await assertStaysScaled(preview.locator('[data-rating-choice="5"]'));
  await page.emulateMedia({reducedMotion:'reduce'});
  for(const [key,label,length] of [['reaction','Reactions',5],['main','Main actions',4]]){
    await page.locator(`[data-field-action-example="${key}"]`).click();
    const current=await geometry(label);
    assert.equal(current.count,length);
    assert.equal(current.height,baseline.height);
    evenlySpaced(current);
    assert.equal(current.inset,baseline.inset);
    matchingInsets(current,false);
    if(key==='main')equalGaps(current,false);
    if(key!=='main')assert.equal(current.gap,baseline.gap);
    if(key!=='main')assert.equal(current.railInset,baseline.railInset);
    for(const [i,slot] of current.slots.entries()){
      assert.equal(slot.y,current.slots[0].y);
      assert.equal(slot.height,baseline.slots[0].height);
      assert.ok(Math.abs(slot.width-current.slots[0].width)<1);
      if(i)assert.ok(slot.x>=current.slots[i-1].x+current.slots[i-1].width);
    }
    const slots=preview.getByRole('group',{name:label,exact:true}).getByRole('button');
    await slots.first().focus();
    await page.keyboard.press('ArrowRight');
    assert.ok(await slots.nth(1).evaluate(el=>el===document.activeElement));
    await slots.nth(1).hover();
    const tint=await preview.getByRole('group',{name:label,exact:true}).evaluate(async el=>{
      await Promise.allSettled(el.getAnimations().map(animation=>animation.finished));
      return getComputedStyle(el).backgroundColor;
    });
    assert.notEqual(tint,'rgba(0, 0, 0, 0)');
    await slots.nth(1).click();
    assert.equal(await slots.nth(1).getAttribute('aria-pressed'),'true');
    await slots.nth(1).evaluate(el=>el.blur());
    await page.mouse.move(0,0);
    await page.emulateMedia({reducedMotion:'no-preference'});
    await assertStaysScaled(slots.nth(1));
    await page.emulateMedia({reducedMotion:'reduce'});
    if(key==='reaction'){
      const ink=which=>slots.nth(which).evaluate(el=>getComputedStyle(el).getPropertyValue('--button-ink-opacity').trim());
      assert.equal(await ink(0),'.4');
      assert.equal(await ink(1),'.8');
      await slots.nth(2).hover();
      assert.equal(await ink(0),'.7');
      await page.mouse.move(0,0);
      assert.equal(await ink(0),'.4');
      await slots.nth(1).focus();
      await page.keyboard.press('ArrowRight');
      assert.equal(await ink(0),'.7');
    }


    assert.equal(await slots.nth(1).evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
    const centres=await slots.evaluateAll(nodes=>nodes.map(node=>{
      const button=node.getBoundingClientRect();
      const mark=node.querySelector('[data-icon-size],.emoji-ink,svg:not(.shimmer-definition)');
      if(!mark)return {label:node.getAttribute('aria-label'),missing:true};
      const ink=mark.getBoundingClientRect();
      return {label:node.getAttribute('aria-label'),x:button.x+button.width/2-(ink.x+ink.width/2),
        y:button.y+button.height/2-(ink.y+ink.height/2)};
    }));
    assert.ok(centres.every(mark=>!mark.missing&&Math.abs(mark.x)<.2&&Math.abs(mark.y)<.2),JSON.stringify(centres));
  }
  const fieldPreview=preview.locator('[data-field-grid]');
  const wide=await fieldPreview.evaluate(el=>el.getBoundingClientRect().width);
  const beforeMenu=await geometry('Main actions');
  const layout=page.getByRole('group',{name:'Action group layout',exact:true});
  await layout.getByRole('button',{name:'Menu',exact:true}).click();
  await preview.locator('[data-field-action-preview-layout=menu]').waitFor();
  const readWidth=()=>fieldPreview.evaluate(el=>el.getBoundingClientRect().width);
  const until=async(check)=>{
    for(let i=0;i<60;i++){if(await check())return true;await new Promise(resolve=>setTimeout(resolve,16));}
    return false;
  };
  assert.ok(await until(async()=>await readWidth()<wide-10),'Menu should settle at a narrower width than Field');
  const menuLayout=await geometry('Main actions');
  assert.equal(menuLayout.slots[0].width,beforeMenu.slots[0].width);
  assert.equal(menuLayout.slots[0].height,beforeMenu.slots[0].height);
  assert.equal(menuLayout.height,standardRowHeight);
  evenlySpaced(menuLayout);
  equalGaps(menuLayout,true);
  await preview.getByRole('group',{name:'Main actions',exact:true}).locator('[data-field-action-caption]').waitFor({state:'hidden'});
  assert.ok(menuLayout.fit);
  assert.equal(await preview.getByRole('button',{name:'Collection',exact:true}).getAttribute('aria-pressed'),'true');
  await page.locator('[data-field-action-example=rating]').click();
  const compactRating=await geometry('Rating');
  evenlySpaced(compactRating);
  matchingInsets(compactRating);
  await page.locator('[data-field-action-example=main]').click();

  await layout.getByRole('button',{name:'Field',exact:true}).click();
  await preview.locator('[data-field-action-preview-layout=field]').waitFor();
  assert.ok(await until(async()=>Math.abs((await readWidth())-wide)<.1));
  assert.ok(await frame.evaluate((el,old)=>el===old,originalFrame));
  const readInk=el=>getComputedStyle(el).getPropertyValue('--button-ink-opacity').trim();
  const selectedFieldInk=await preview.getByRole('button',{name:'Collection',exact:true}).evaluate(readInk);
  await page.goto(root+'/sample.html?id=library&design=WorkMenu&state=0&after');
  const menu=page.getByRole('menu',{name:/^Actions for /});
  await menu.getByRole('group',{name:'Rating',exact:true}).waitFor();
  const liveMain=menu.getByRole('group',{name:'Main actions',exact:true});
  await liveMain.waitFor();
  const liveGaps=await liveMain.evaluate(el=>{
    const row=el.getBoundingClientRect();
    return {start:row.left,end:row.right,slots:[...el.querySelectorAll('[data-field-group-control]')].map(button=>{
      const {x,width}=button.getBoundingClientRect();return {x,width};
    })};
  });
  equalGaps(liveGaps,true);
  const reaction=menu.getByRole('menuitem',{name:'Reaction',exact:true});
  await reaction.click();
  const flyout=page.getByRole('menu',{name:'Reaction',exact:true});
  await flyout.getByRole('group',{name:'Reactions',exact:true}).waitFor();
  const reactionGroup=flyout.getByRole('group',{name:'Reactions',exact:true});
  const realControls=reactionGroup.locator('[data-field-group-control]');
  assert.equal(await realControls.count(),5);
  assert.deepEqual(await realControls.evaluateAll(nodes=>[...new Set(nodes.map(node=>node.dataset.action))]),['regular']);
  const readRealLayout=()=>reactionGroup.evaluate(el=>{
    const rail=el.querySelector('[data-field-action-rail]'), css=getComputedStyle(rail);
    return {gap:css.columnGap,inset:css.paddingInline,fit:rail.scrollWidth<=rail.clientWidth+1,railWidth:rail.clientWidth,scrollWidth:rail.scrollWidth,menuWidth:el.closest('.menu-surface').getBoundingClientRect().width};
  });
  assert.ok(await until(async()=>(await readRealLayout()).fit),JSON.stringify(await readRealLayout()));
  const {gap,inset,menuWidth}=await readRealLayout();
  assert.equal(await reactionGroup.evaluate(el=>el.getBoundingClientRect().height),standardRowHeight);
  assert.ok(menuWidth<=244.5);
  const actualReactionInsets=await reactionGroup.evaluate(el=>{
    const r=el.getBoundingClientRect();
    return {start:r.left,end:r.right,top:r.top,bottom:r.bottom,slots:[...el.querySelectorAll('[data-field-group-control]')].map(button=>{
      const {x,y,width,height}=button.getBoundingClientRect();return {x,y,width,height};
    })};
  });
  evenlySpaced(actualReactionInsets);
  matchingInsets(actualReactionInsets);
  assert.ok(await realControls.evaluateAll(nodes=>nodes.every(node=>{
    const css=getComputedStyle(node),icon=node.querySelector('[data-icon-size]')??node.querySelector('.emoji-ink');
    return css.padding==='0px'&&node.offsetWidth===24&&node.offsetHeight===24&&!!icon;
  })));
  const clipping=await reactionGroup.evaluate(el=>{
    const menu=el.closest('.menu-surface').getBoundingClientRect(),rail=el.querySelector('[data-field-action-rail]');
    return getComputedStyle(rail).overflowX!=='visible'||[...el.querySelectorAll('[data-field-group-control]')].some(button=>{
      const r=button.getBoundingClientRect();
      return r.left<menu.left||r.right>menu.right||r.top<menu.top||r.bottom>menu.bottom;
    });
  });
  assert.equal(clipping,false);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await realControls.last().hover();
  const visibleAtHover=()=>realControls.last().evaluate(button=>{
    const row=button.closest('[data-field-action-group]').getBoundingClientRect(),r=button.getBoundingClientRect();
    const scaled=getComputedStyle(button).transform!=='none';
    const edge=document.elementFromPoint(r.right-2,(r.top+r.bottom)/2);
    return scaled&&r.right<=row.right&&r.top>=row.top&&button.contains(edge);
  });
  assert.ok(await until(visibleAtHover),'Trailing icon hover must stay visible and clickable');
  await page.emulateMedia({reducedMotion:'reduce'});


  assert.deepEqual({gap,inset},{gap:baseline.gap,inset:baseline.railInset});
  const ratingMenu=menu.getByRole('group',{name:'Rating',exact:true});
  await flyout.press('Escape');
  const menuStar=ratingMenu.locator('[data-field-group-control]').nth(3);
  await menuStar.hover({position:{x:2,y:12}});
  await menuStar.focus();
  assert.equal(await menuStar.getAttribute('data-field-star-hover'),'true');
  assert.equal(await menuStar.locator('[data-rating-star-mark]').evaluate(el=>getComputedStyle(el).getPropertyValue('--fraction').trim()),'50%');
  await page.mouse.move(0,0);
  await reaction.focus();

  await menuStar.focus();
  await page.keyboard.press('ArrowLeft');
  const menuHalf=ratingMenu.getByRole('menuitemradio',{name:'3.5 stars',exact:true});
  assert.ok(await menuHalf.evaluate(el=>el===document.activeElement),'The actual Menu must focus the half-star choice');
  await page.keyboard.press('Enter');
  await menuHalf.and(ratingMenu.locator('[aria-checked=true]')).waitFor({timeout:5000});
  const activeStar=ratingMenu.locator('[data-button-active]').first();
  await activeStar.waitFor({timeout:5000});
  await page.mouse.move(0,0);
  await ratingMenu.locator('[data-field-group-control]').last().focus();
  assert.equal(await activeStar.evaluate(readInk),selectedFieldInk);
  assert.equal(await activeStar.evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
  const actualMenuOutline=ratingMenu.locator('.star-outline').last();
  await reaction.focus();
  assert.ok(Number(await actualMenuOutline.evaluate(el=>getComputedStyle(el).opacity))<1);
  await ratingMenu.locator('[data-field-group-control]').last().hover();
  assert.equal(await actualMenuOutline.evaluate(el=>getComputedStyle(el).opacity),'1');
  await page.mouse.move(0,0);
  assert.ok(Number(await actualMenuOutline.evaluate(el=>getComputedStyle(el).opacity))<1);
  const actualStarBounds=await menuStar.boundingBox(),actualRowBounds=await ratingMenu.boundingBox();
  await page.mouse.click(actualStarBounds.x+actualStarBounds.width/4,actualRowBounds.y+1);
  await menuHalf.and(ratingMenu.locator('[aria-checked=false]')).waitFor({timeout:5000});

  assert.deepEqual(errors,[]);
  console.log('Horizontal Field Item: consistent slots, half-star rating, state, keyboard and real menu use verified.');
} finally {await browser.close();}
