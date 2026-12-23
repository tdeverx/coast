import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import sharp from 'sharp';

const browser = await (process.env.BROWSER === 'webkit' ? webkit : chromium).launch({
  executablePath: process.env.BROWSER_EXECUTABLE
});
const root = 'http://127.0.0.1:4359/docs/audits/2026-12-14-ui/';
const inventory = root+'index.html?view=inventory';
try {
  const page=await browser.newPage({viewport:{width:1400,height:900}});
  const uncaught = [];
  page.on('pageerror',error=>uncaught.push(error.message));
  await page.goto(inventory+'#Button');
  const picker=page.locator('#component-picker');
  await picker.locator('option[value=Button]').waitFor({state:'attached',timeout:5000});
  const groups=await picker.locator('optgroup').evaluateAll(items=>items.map(group=>({
    name:group.label, ids:[...group.querySelectorAll('option')].map(option=>option.value)
  })));
  assert.deepEqual(groups.map(group=>[group.name,group.ids.length]),[
    ['Elements',8],['Components',18],['Compositions',15],['Foundations',3]
  ]);
  assert.equal(await picker.locator('option').evaluateAll(options=>options.filter(option=>option.textContent.endsWith(' · Approved')).map(option=>option.value)).then(values=>values.sort().join(',')),'Button,Field,FieldItem,Label,SegmentedControl,WorkMenu,editor.disclosure');
  const ids=groups.flatMap(group=>group.ids);
  assert.ok(!ids.includes('editor.picker')&&!ids.includes('Toggle')&&!ids.includes('Rating'));
  assert.equal(new Set(ids).size,ids.length);
  const failures=[];
  const sampleIds=process.env.INVENTORY_SMOKE
    ? ['Button','Field','FieldItem','Label','SegmentedControl','Pagination','Dialog','Shelf','MediaPage','Motion'] : ids;
  for (const id of sampleIds) {
    try {
      const errorCount = uncaught.length;
      await picker.selectOption(id);
      await page.waitForFunction(expected=>document.getElementById('component-picker').value===expected &&
        location.hash === '#'+expected, id, {timeout:3000});
      const tier=groups.find(group=>group.ids.includes(id)).name.toLowerCase();
      assert.equal(await page.locator('body').getAttribute('data-layer'),tier);
      const frame=page.locator('#compare .preview-pane:not([hidden]) iframe').first();
      await frame.scrollIntoViewIfNeeded({timeout:3000});
      await frame.contentFrame().locator('body[data-mounted=true]').waitFor({timeout:5000});
      const statusColors=await frame.contentFrame().locator('html').evaluate(el=>['--success','--danger'].map(name=>getComputedStyle(el).getPropertyValue(name).trim()));
      assert.deepEqual(statusColors,['#34ee91','#ff626e']);
      assert.equal(await page.locator('.review-controls iframe').count(),0);
      assert.deepEqual(uncaught.slice(errorCount),[]);
    } catch (error) { failures.push(id+': '+String(error).split('\n')[0]+(uncaught.length?' · '+uncaught.at(-1):'')); }
  }
  assert.deepEqual(failures,[]);
  const retiredRating=await browser.newPage();
  await retiredRating.goto(inventory+'#Rating');
  await retiredRating.waitForFunction(()=>location.hash==='#FieldItem');
  await retiredRating.locator('#compare iframe').contentFrame().getByRole('group',{name:'Rating',exact:true}).waitFor();
  await retiredRating.close();
  await page.goto(inventory+'#account.surface');
  const glass=page.locator('#compare iframe').contentFrame().locator('.glass-specimen');
  await glass.waitFor();
  assert.equal(await page.locator('#compare iframe').count(),1);
  assert.equal(await glass.locator('.credential-fields.glass').count(),1);
  assert.equal(await glass.locator('button,a,input,hr,.menu-divider').count(),0);
  assert.equal(await page.locator('#changes').getByText(/Divider|divider/).count()>0,true);
  await page.goto(inventory+'#Pagination');
  const middlePage=page.locator('#compare .preview-pane:not([hidden]) iframe').first().contentFrame();
  const pageButtons=middlePage.locator('nav [data-owned-button]');
  await pageButtons.first().waitFor();
  assert.equal(await pageButtons.count(),2);
  assert.equal(await pageButtons.first().getAttribute('data-action'),'regular');
  await page.goto(inventory+'#Field');
  const specimen=page.locator('#compare iframe');
  const field=specimen.contentFrame();
  const grid=field.locator('[data-field-grid]');
  await grid.waitFor({timeout:3000});
  const originalFrame=await specimen.elementHandle();
  async function fieldFrame() {
    const shell=grid.locator('[data-field-surface]');
    assert.equal(await shell.count(),1,'Each field type should use exactly one Field-owned surface');
    return shell.evaluate(el=>{
      const child=el.querySelector('[data-field-row]');
      const {height,width}=el.getBoundingClientRect();
      const styles=getComputedStyle(el);
      const plate=el.querySelector(':scope > .field-glass-plate.glass');
      return {height,width,radius:styles.borderRadius,row:!!child,material:!!plate,
        separateBackdrop:!!plate && !plate.contains(child) && styles.backdropFilter==='none' &&
          getComputedStyle(plate).backdropFilter!=='none' && getComputedStyle(plate).pointerEvents==='none'};
    });
  }
  const fieldPlate=()=>grid.locator('[data-field-surface] > .field-glass-plate');
  const sameNode=async (locator,handle)=>locator.evaluate((el,previous)=>el===previous,handle);
  const originalPlate=await fieldPlate().elementHandle();
  const originalRenderer=await originalPlate.getAttribute('data-coast-glass-renderer');
  const singleLineFrame=await fieldFrame();
  assert.equal(singleLineFrame.row,true);
  assert.equal(singleLineFrame.material,true);
  assert.equal(singleLineFrame.separateBackdrop,true);
  const kinds=page.getByRole('group',{name:'Input type',exact:true});
  const textModes=['Text','Email','Password','URL','Search','Number'];
  assert.deepEqual(await kinds.getByRole('button').allTextContents(),['Text','Date','Time','Toggle','Picker','File','Action group','Range']);
  const pick=async kind=>{
    if(!textModes.includes(kind))return kinds.getByRole('button',{name:kind,exact:true}).click();
    await kinds.getByRole('button',{name:'Text',exact:true}).click();
    await page.getByRole('combobox',{name:'Text behavior',exact:true}).selectOption(kind.toLowerCase());
  };
  assert.equal(await kinds.getByRole('button',{name:'Select',exact:true}).count(),0);
  const validitySwitch=name=>page.getByRole('radiogroup',{name:'Validation',exact:true}).getByRole('radio',{name,exact:true});
  const state=name=>page.getByRole('group',{name:'States',exact:true}).getByRole('button',{name,exact:true}).click();
  assert.equal(await grid.locator('[data-field].menu-row').count(),1);
  assert.equal(await grid.getByRole('textbox',{name:'Username'}).getAttribute('autocomplete'),'username');
  assert.equal(await grid.locator('.field-caption [data-label-content=both][data-label-size=small]').count(),1);
  const fieldIcon=await grid.locator('.field-caption svg[data-icon-size=small]').evaluate(el=>[
    parseFloat(getComputedStyle(el).width),parseFloat(getComputedStyle(el.querySelector('path')).strokeWidth)
  ]);
  assert.deepEqual(fieldIcon,[16,2.7]);
  assert.equal(await grid.locator('.field-caption [data-label-spacing="field"]').evaluate(el=>getComputedStyle(el).columnGap),'8px');
  const fieldSpacing=()=>grid.evaluate(el=>{
    const caption=el.querySelector('.field-caption');
    const control=el.querySelector('[data-field] :is(input,textarea,select)');
    const status=el.querySelector('.field-status-control');
    const field=control.getBoundingClientRect();
    const name=caption.getBoundingClientRect();
    const trailing=status?.getBoundingClientRect();
    return {caption:name.right<=field.left+.5 || name.bottom<=field.top+.5,
      status:!trailing || field.right<=trailing.left+.5};
  });
  assert.deepEqual(await fieldSpacing(),{caption:true,status:true});
  const fieldRow=grid.locator('[data-field]');
  const rowMetrics=locator=>locator.evaluate(el=>{
    const style=getComputedStyle(el), r=el.getBoundingClientRect();
    const glyph=el.querySelector('.field-caption svg:not(.shimmer-definition)')?? (!el.querySelector('.field-caption') ? el.querySelector('svg:not(.shimmer-definition)') : null);
    const c=glyph?.getBoundingClientRect();
    return {
      width:r.width,height:r.height,radius:style.borderRadius,
      insetStart:style.paddingInlineStart,insetEnd:style.paddingInlineEnd,gap:style.gap,
      glyphX:c ? Math.round((c.left-r.left)*100)/100 : null,
      glyphY:c ? Math.round((c.top+c.height/2-r.top)*100)/100 : null,
      expectedHeight:Number.parseFloat(getComputedStyle(el.ownerDocument.documentElement).getPropertyValue('--control-height'))
    };
  });
  const readPadding=(locator,kind)=>locator.evaluate((row,kind)=>{
    const r=row.getBoundingClientRect();
    const css=getComputedStyle(row);
    const find=selector=>row.querySelector(selector)?.getBoundingClientRect();
    const label=find('.field-caption,[data-field-picker] .field-label,.field-label,.menu-row-copy');
    const glyph=find('.field-caption svg:not(.shimmer-definition),.field-label svg:not(.shimmer-definition),.menu-row-copy svg:not(.shimmer-definition)');
    const target=find(kind==='Range'?'.range-track':kind==='File'?'.field-file-value button':kind==='Picker'?'.picker-badge':kind==='Toggle'?'.track':'input:not([type=hidden]),textarea');
    const status=row.parentElement.querySelector('.field-status-control button');
    const hit=status?.getBoundingClientRect();
    const statusIcon=status?.querySelector('svg')?.getBoundingClientRect();
    const rail=row.closest('[data-field-surface]')?.getBoundingClientRect();
    return {
      padding:[css.paddingInlineStart,css.paddingInlineEnd,css.gap],
      labelLeft:label?.left-r.left,
      labelGap:(target?.left??0)-(label?.right??0),
      iconInset:glyph?.left-r.left,
      end:r.right-target?.right,
      top:target?.top-r.top,
      bottom:r.bottom-target?.bottom,
      height:target?.height,
      width:target?.width,
      rowHeight:r.height,
      status:hit?{gap:hit.left-target.right,width:hit.width,height:hit.height,
        iconInset:r.right-statusIcon?.right,withinSurface:!rail||hit.right<=rail.right+.6,
        iconCenter:(statusIcon?.top+statusIcon?.height/2)-(r.top+r.height/2)}:null
    };
  },kind);
  const visualRight=async locator=>{const {x,width}=await locator.boundingBox();return x+width;};
  async function verifyPointerDeparture(row){
    await page.mouse.move(8,8);
    await row.evaluate(el=>new Promise((resolve,reject)=>{
      const start=performance.now();
      const read=()=>{
        const paint=getComputedStyle(el).backgroundColor;
        if(!el.contains(document.activeElement)&&!el.matches(':hover')&&(paint==='transparent'||paint==='rgba(0, 0, 0, 0)'))resolve();
        else if(performance.now()-start>1200)reject(Error('Field still highlighted after pointer departure: '+paint));
        else requestAnimationFrame(read);
      };
      read();
    }));
  }
  const closeTo=(actual,expected,message)=>assert.ok(Math.abs(actual-expected)<=.65,message+': '+actual+' vs '+expected);
  async function checkPadding(row,kind) {
    const base=await readPadding(row,kind);
    assert.ok(base.width>0,kind+' value must have nonzero width');
    assert.deepEqual(base.padding,['10px','10px','8px'],kind+' row insets');
    assert.equal(base.status,null,kind+' must not reserve an empty validation slot');
    closeTo(base.labelLeft,10,kind+' label start');
    assert.ok(base.labelGap>=7.35,kind+' label gap: '+base.labelGap);
    if(['Range','File','Picker','Toggle'].includes(kind)){
      closeTo(base.top,base.bottom,kind+' value top/bottom inset');
      closeTo(base.end,base.top,kind+' badge-height trailing inset');
    }
    if(['Picker','File','Range','Toggle'].includes(kind)){
      assert.equal(await page.getByRole('radiogroup',{name:'Validation',exact:true}).count(),0);
      assert.equal(await grid.locator('.field-status-control').count(),0);
      return;
    }
    for(const name of ['Valid','Invalid']){
      const control=validitySwitch(name);
      if(await control.isDisabled())continue;
      await control.check();
      await grid.locator('.field-status-control').waitFor();
      const withStatus=await readPadding(row,kind);
      assert.deepEqual(withStatus.padding,base.padding,kind+' '+name+' row insets');
      closeTo(withStatus.rowHeight,base.rowHeight,kind+' stable row height');
      closeTo(withStatus.labelLeft,base.labelLeft,kind+' stable caption');
      closeTo(withStatus.status.gap,2,kind+' '+name+' value-to-hitbox gap');
      closeTo(withStatus.status.iconCenter,0,kind+' '+name+' vertical icon alignment');
      assert.ok(withStatus.status.width>=39.5&&withStatus.status.height>=31.5&&withStatus.status.withinSurface,kind+' '+name+' usable hitbox '+JSON.stringify(withStatus.status));
      if(Number.isFinite(base.iconInset))closeTo(withStatus.status.iconInset,base.iconInset,kind+' '+name+' optical icon inset');
      await validitySwitch('Off').check();
      await grid.locator('.field-status-control').waitFor({state:'detached'});
      assert.deepEqual(await readPadding(row,kind),base,kind+' releases the status slot');
    }
  }
  const rowBaseline=await rowMetrics(fieldRow);
  assert.equal(rowBaseline.height,rowBaseline.expectedHeight);
  assert.equal(rowBaseline.radius,'15px');
  const checkItemStates=async(row,base,names)=>{
    for(const name of names){
      const option=page.getByRole('group',{name:'States',exact:true}).getByRole('button',{name,exact:true});
      if(!await option.isEnabled())continue;
      await option.click();
      assert.deepEqual(await rowMetrics(row),base,name+' must not move or resize the Field Item');
    }
    await state('Rest');
  };

  const fieldInk=(opacity,row=fieldRow)=>row.evaluate((el,opacity)=>{
    const probe=el.ownerDocument.createElement('span');
    probe.style.backgroundColor=`color-mix(in srgb,var(--white) ${opacity}%,transparent)`;
    el.append(probe);
    const styles=getComputedStyle(el);
    const result=[styles.backgroundColor===getComputedStyle(probe).backgroundColor,styles.outlineStyle];
    probe.remove();
    return result;
  },opacity);
  const checkContentInk=async opacity=>assert.deepEqual(await fieldRow.evaluate((el,opacity)=>{
    const label=el.querySelector('.field-caption .coast-label');
    const input=el.querySelector('input');
    const probe=el.ownerDocument.createElement('span');
    probe.style.color='color-mix(in srgb,var(--white) '+opacity+'%,transparent)';
    el.append(probe);
    const result=[Number(getComputedStyle(label.querySelector('.content-shimmer-ink')??label).opacity),getComputedStyle(input).color===getComputedStyle(probe).color,Number(getComputedStyle(el).opacity)];
    probe.remove();
    return result;
  },opacity),[opacity/100,true,1]);
  await checkContentInk(70);
  const noStatusValue=grid.getByRole('textbox',{name:'Username'});
  assert.equal(await noStatusValue.evaluate(el=>getComputedStyle(el).paddingInlineEnd),'4px');
  await noStatusValue.fill('');
  const optionalNote=page.getByRole('switch',{name:'Optional note'});
  await optionalNote.check();
  await grid.getByText('Optional',{exact:true}).waitFor();
  const secondaryStyle=()=>noStatusValue.evaluate(el=>{
    const label=el.closest('label');
    const styles=style=>[style.color,style.opacity,style.fontSize,style.fontWeight,style.letterSpacing,style.webkitTextFillColor];
    return [styles(getComputedStyle(el,'::placeholder')),styles(getComputedStyle(label.querySelector('.menu-row-note')))];
  });
  let [placeholderStyle,noteStyle]=await secondaryStyle();
  assert.deepEqual(placeholderStyle,noteStyle);
  await fieldRow.hover();
  [placeholderStyle,noteStyle]=await secondaryStyle();
  assert.deepEqual(placeholderStyle,noteStyle);
  await optionalNote.uncheck();
  await noStatusValue.fill('morgan');
  await noStatusValue.evaluate(el=>el.blur());

  await state('Hover');
  await page.waitForTimeout(250);
  assert.deepEqual(await fieldInk(5),[true,'none']);
  await checkContentInk(80);
  await state('Rest');
  await fieldRow.hover();
  await page.waitForTimeout(250);
  assert.deepEqual(await fieldInk(5),[true,'none']);
  await checkContentInk(80);
  await state('Focused');
  await page.waitForTimeout(250);
  assert.deepEqual(await fieldInk(10),[true,'none']);
  await checkContentInk(80);
  await page.emulateMedia({contrast:'more'});
  assert.deepEqual(await fieldInk(10),[true,'solid']);
  await page.emulateMedia({contrast:'no-preference'});
  await state('Rest');
  const username=grid.getByRole('textbox',{name:'Username'});
  await username.focus();
  await page.waitForTimeout(250);
  assert.deepEqual(await fieldInk(10),[true,'none']);
  await username.evaluate(el=>el.blur());
  await state('Disabled');
  await grid.locator('input:disabled').waitFor();
  await checkContentInk(40);
  await state('Rest');
  let chooserBadgeHeight,badgeHoverRatio;
  const samples=[
    ['Text','input[type=text]'],['Email','input[type=email]'],['Password','input[type=password]'],
    ['URL','input[type=url]'],['Search','input[type=search]'],['Number','input[type=number]'],
    ['Date','input[data-field-temporal="date"]'],['Time','input[data-field-temporal="time"]'],
    ['File','input[type=file]'],['Range','input[type=range]']
  ];
  for(const [kind,selector] of samples){
    await pick(kind);
    await grid.locator(selector).waitFor({timeout:3000});
    assert.equal(await grid.locator('[data-field].menu-row').count(),1);
    assert.deepEqual(await fieldRow.evaluate(el=>{
      const styles=getComputedStyle(el);
      return [styles.paddingInlineStart,styles.paddingInlineEnd,styles.gap];
    }),['10px','10px','8px']);
    assert.deepEqual(await fieldSpacing(),{caption:true,status:true});
    await checkPadding(fieldRow,kind);
    const textInset=await fieldRow.evaluate((el,kind)=>{
      const rowBounds=el.getBoundingClientRect();
      const value=el.querySelector(kind==='File'?'.field-file-value':kind==='Range'?'[data-field-range]':':is(input,textarea)');
      const valueBounds=value.getBoundingClientRect();
      return rowBounds.right-valueBounds.right+Number.parseFloat(getComputedStyle(value).paddingInlineEnd);
    },kind);
    assert.ok(Math.abs(textInset-(['File','Range'].includes(kind)?4:14))<1,kind+' trailing inset: '+textInset);
    if(kind==='File'){
      const chooserBadge=fieldRow.getByRole('button',{name:'Choose file',exact:true});
      assert.equal(await chooserBadge.getAttribute('data-action'),'badge');
      assert.equal(await chooserBadge.getAttribute('data-finish'),'glass');
      const bounds=await chooserBadge.boundingBox(),row=await fieldRow.boundingBox();
      chooserBadgeHeight=bounds.height;
      const top=bounds.y-row.y;
      const bottom=row.y+row.height-bounds.y-bounds.height;
      const right=row.x+row.width-bounds.x-bounds.width;
      assert.ok(Math.abs(top-bottom)<1 && Math.abs(top-right)<1 && Math.abs(right-4)<1,
        JSON.stringify({top,bottom,right}));
      const fileInput=grid.locator('input[type=file]');
      await fileInput.setInputFiles({name:'a-very-long-profile-image-filename-that-must-not-push-the-badge-outside-the-row.png',mimeType:'image/png',buffer:Buffer.from('fixture')});
      await grid.locator('.file-copy').waitFor();
      assert.equal(await chooserBadge.evaluate(el=>el.offsetHeight),chooserBadgeHeight,'A long filename must not resize the badge');
      assert.equal(await grid.locator('.file-copy').evaluate(el=>el.scrollWidth>el.clientWidth),true,'Long filenames truncate instead of squeezing the badge');
      await checkPadding(fieldRow,'File');
      await fileInput.setInputFiles([]);
      await grid.locator('.file-copy').waitFor({state:'detached'});
      const restRight=await visualRight(chooserBadge);
      await chooserBadge.hover();
      await page.waitForTimeout(420);
      badgeHoverRatio=(await chooserBadge.boundingBox()).height/chooserBadgeHeight;
      assert.ok(badgeHoverRatio>1);
      closeTo((await visualRight(chooserBadge))-restRight,.96,'File hover has limited outward travel');
      await kinds.getByRole('button',{name:'File',exact:true}).hover();
      await page.waitForTimeout(420);
    }
    if(['Date','Time'].includes(kind)){
      const fixture=grid.locator(selector);
      const leading=fieldRow.locator('.field-caption svg:not(.shimmer-definition)');
      assert.equal(await leading.count(),1,kind+' shows a leading icon');
      closeTo((await rowMetrics(fieldRow)).glyphX,rowBaseline.glyphX,kind+' icon shares the standard leading inset');
      const original=await fixture.inputValue();
      const values={'Date':'21 December 2026','Time':'04:30'};
      await fixture.fill(values[kind]);
      assert.equal(await fixture.inputValue(),values[kind]);
      assert.equal(await fixture.getAttribute('type'),'text');
      assert.equal(await fixture.evaluate(el=>getComputedStyle(el).textAlign),'end');
      const submission=()=>fieldRow.locator('input[type=hidden][name=field-preview]').inputValue();
      assert.equal(await submission(),kind==='Date'?'2026-12-21':'04:30');
      await fixture.evaluate((el,position)=>el.setSelectionRange(position,position),kind==='Date'?4:3);
      await fixture.press('ArrowUp');
      assert.equal(await submission(),kind==='Date'?'2027-01-21':'04:31');
      await fixture.press('ArrowDown');
      assert.equal(await submission(),kind==='Date'?'2026-12-21':'04:30');
      await fixture.fill('not a date');
      assert.equal(await fixture.evaluate(el=>el.validity.valid),false);
      assert.equal(await submission(),'');
      await fixture.fill(original);
    }
    if(kind==='Range'){
      const range=grid.getByRole('slider',{name:'Vertical position'});
      const fill=grid.locator('.range-fill');
      assert.equal(await fill.evaluate(el=>getComputedStyle(el).mixBlendMode),'overlay');
      const track=grid.locator('.range-track[data-coast-glass-variant=clear]');
      const rangeRight=await visualRight(track);
      await track.waitFor();
      assert.equal(await track.evaluate(el=>el.offsetHeight),chooserBadgeHeight);
      assert.equal(await grid.locator('.range-thumb').count(),0);
      assert.deepEqual(await fill.evaluate(el=>{
        const ctx=document.createElement('canvas').getContext('2d');
        ctx.fillStyle=getComputedStyle(el).backgroundColor;
        ctx.fillRect(0,0,1,1);
        return [...ctx.getImageData(0,0,1,1).data];
      }),[255,255,255,153]);
      await range.press('Home');
      assert.equal(await range.inputValue(),'0');
      assert.equal(await fill.evaluate(el=>el.getBoundingClientRect().width),0);
      const area=await range.boundingBox();
      const paintWidth=async()=>fill.evaluate(el=>parseFloat(getComputedStyle(el).inlineSize));
      const cursorX=area.x+area.width*.74,y=area.y+area.height/2;
      await range.fill('50');
      await range.evaluate(el=>el.blur());
      await fieldRow.locator('.field-caption').hover();
      await page.waitForTimeout(330);
      closeTo((await track.boundingBox()).height,chooserBadgeHeight,'Range label hover leaves glass still');
      const savedWidth=await paintWidth();
      await page.mouse.move(cursorX,y);
      assert.equal(await range.inputValue(),'50','Hover must not change the saved value');
      closeTo(await paintWidth(),savedWidth,'Hover does not move the fill');
      await page.waitForTimeout(220);
      const hoverAlpha=await fill.evaluate(el=>{
        const ctx=document.createElement('canvas').getContext('2d');
        ctx.fillStyle=getComputedStyle(el).backgroundColor;
        ctx.fillRect(0,0,1,1);
        return ctx.getImageData(0,0,1,1).data[3];
      });
      assert.equal(hoverAlpha,204);
      await page.waitForTimeout(330);
      assert.ok((await track.boundingBox()).height>chooserBadgeHeight,'Range uses the shared hover spring');
      assert.equal(await track.evaluate(el=>getComputedStyle(el).transitionProperty),'transform');
      assert.ok(Math.abs((await track.boundingBox()).height/chooserBadgeHeight-badgeHoverRatio)<.025);
      closeTo((await visualRight(track))-rangeRight,.96,'Range hover has limited outward travel');
      await page.mouse.move(area.x+area.width*.2,y);
      await page.mouse.down();
      assert.equal(await range.inputValue(),'50','Pressing away from the fill edge must not jump');
      await page.mouse.move(area.x+area.width*.44,y,{steps:8});
      assert.ok(Math.abs(Number(await range.inputValue())-74)<=1,'Drag delta is applied to the value at press time');
      await page.mouse.up();
      const draggedWidth=await paintWidth();
      await page.mouse.move(area.x+area.width*.25,y);
      closeTo(await paintWidth(),draggedWidth,'Hover after dragging must not move the fill');
      await page.mouse.click(area.x+area.width*.25,y);
      assert.ok(Math.abs(Number(await range.inputValue())-25)<=1,'A click seeks on release');
      assert.ok(await fill.evaluate(el=>getComputedStyle(el).transitionProperty.split(',').map(property=>property.trim()).includes('inline-size')));
      await page.waitForTimeout(360);
      closeTo(await paintWidth(),area.width*.25,'Click animation settles at the clicked position');
      await range.press('End');
      assert.equal(await range.inputValue(),'100');
      assert.equal((await fill.boundingBox()).width,(await track.boundingBox()).width);
      await range.fill('50');
    }
    if(kind==='Password'){
      const password=grid.locator('input[type=password]');
      await password.fill('example-password');
      const mask=page.getByRole('switch',{name:'Hide characters',exact:true});
      assert.equal(await mask.isChecked(),true);
      await mask.uncheck();
      const revealed=grid.getByRole('textbox',{name:'Password',exact:true});
      assert.equal(await revealed.inputValue(),'example-password');
      assert.equal(await revealed.getAttribute('type'),'text');
      await mask.check();
      assert.equal(await password.inputValue(),'example-password');
      await password.fill('');
    }
    if(kind==='Number'){
      const number=grid.getByRole('spinbutton');
      await number.press('ArrowUp');
      assert.equal(await number.inputValue(),'25.1');
      await number.press('ArrowDown');
    }
    const frame=await fieldFrame();
    const metrics=await rowMetrics(fieldRow);
    assert.deepEqual(frame,singleLineFrame);
    assert.deepEqual(metrics,rowBaseline,kind+' should use the shared Field Item geometry');
    await checkItemStates(fieldRow,metrics,['Hover','Focused','Disabled','Read-only','Busy']);
  }
  await pick('Text');
  const multiline=page.getByRole('switch',{name:'Allow multiple lines'});
  assert.equal(await multiline.isChecked(),false);
  assert.equal(await grid.locator('textarea').count(),0);
  assert.equal(await page.locator('[data-field-layout],[data-field-kind=textarea]').count(),0);
  await grid.locator('input[type=text]').fill('a short line');
  await multiline.check();
  const wrapped=grid.locator('textarea');
  assert.equal(await wrapped.inputValue(),'a short line');
  assert.equal((await rowMetrics(fieldRow)).height,rowBaseline.height);
  await checkPadding(fieldRow,'Text');
  const valueX=(await wrapped.boundingBox()).x;
  await wrapped.fill('a longer note that wraps inside the value column '.repeat(9));
  await wrapped.evaluate(el=>document.fonts.ready.then(()=>true));
  await grid.locator('textarea').evaluate(el=>new Promise(resolve=>requestAnimationFrame(()=>resolve(true))));
  assert.ok((await rowMetrics(fieldRow)).height>rowBaseline.height,'Text should grow when its content wraps');
  assert.equal((await wrapped.boundingBox()).x,valueX);
  await wrapped.fill('short again');
  await multiline.uncheck();
  assert.equal(await grid.locator('input[type=text]').inputValue(),'short again');
  assert.equal((await rowMetrics(fieldRow)).height,rowBaseline.height);
  const pickerSecondaryStyle=locator=>locator.evaluate(el=>{
    const {fontFamily,fontSize,fontWeight,lineHeight,letterSpacing,color,opacity}=getComputedStyle(el);
    return {fontFamily,fontSize,fontWeight,lineHeight,letterSpacing,color,opacity};
  });
  await optionalNote.check();
  const optionalStyle=await pickerSecondaryStyle(grid.getByText('Optional',{exact:true}));
  await optionalNote.uncheck();
  const restPlaceholderInk=await grid.locator('input[type=text]').evaluate(el=>{
    const {fontFamily,fontSize,fontWeight,letterSpacing,color,opacity}=getComputedStyle(el,'::placeholder');
    return {fontFamily,fontSize,fontWeight,letterSpacing,color,opacity};
  });
  // Single-line native text boxes can report a UA line-height for the placeholder.
  const {lineHeight:_noteLineHeight,...optionalInk}=optionalStyle;
  assert.deepEqual(restPlaceholderInk,optionalInk);
  await pick('Picker');
  assert.ok(await sameNode(fieldPlate(),originalPlate),'Switching the preview type should keep the same glass plate');
  assert.equal(await fieldPlate().getAttribute('data-coast-glass-renderer'),originalRenderer);
  const customPicker=grid.locator('[data-field-picker]');
  await customPicker.waitFor();
  assert.deepEqual(await pickerSecondaryStyle(customPicker.locator('.field-value')),optionalStyle);
  assert.equal(await grid.locator('.field-status-control').count(),0);
  await checkPadding(customPicker,'Picker');
  const pickerBadge=customPicker.getByRole('button',{name:'Playback quality',exact:true});
  assert.equal(await pickerBadge.getAttribute('data-action'),'badge');
  assert.equal(await pickerBadge.getAttribute('data-finish'),'glass');
  assert.equal(await pickerBadge.getAttribute('data-icon-shape'),'circle');
  const chevronCenter=()=>pickerBadge.evaluate(button=>{
    const glyph=button.querySelector('svg:not(.shimmer-definition)');
    const bbox=glyph.getBBox(), matrix=glyph.getScreenCTM();
    const p=new DOMPoint(bbox.x+bbox.width/2,bbox.y+bbox.height/2).matrixTransform(matrix);
    const {x,y,width,height}=button.getBoundingClientRect();
    const row=button.closest('[data-field-picker]').getBoundingClientRect();
    return [p.x-x-width/2,p.y-y-height/2,y+height/2-row.top-row.height/2,width-height];
  });
  const checkChevronCenter=async()=>assert.ok((await chevronCenter()).every(delta=>Math.abs(delta)<.2),JSON.stringify(await chevronCenter()));
  await checkChevronCenter();
  const leadingPickerIcon=await customPicker.evaluate(row=>{
    const glyph=row.querySelector('.field-label svg:not(.shimmer-definition)');
    const ink=glyph.getBBox();
    const center=new DOMPoint(ink.x+ink.width/2,ink.y+ink.height/2).matrixTransform(glyph.getScreenCTM());
    const {left,top,height}=row.getBoundingClientRect();
    return {vertical:center.y-top-height/2,start:glyph.getBoundingClientRect().left-left};
  });
  assert.ok(Math.abs(leadingPickerIcon.vertical)<.6,JSON.stringify(leadingPickerIcon));
  closeTo(leadingPickerIcon.start,10,'Picker leading icon uses the Field Item inset');
  const badgeBounds=await pickerBadge.boundingBox();
  const pickerRight=await visualRight(pickerBadge);
  const pickerInk=()=>customPicker.evaluate(el=>[
    Number(getComputedStyle(el).getPropertyValue('--field-ink-opacity')),
    Number(getComputedStyle(el.querySelector('.field-value')).opacity)
  ]);
  assert.deepEqual(await pickerInk(),[.7,.45]);
  await customPicker.locator('.field-label').hover();
  await page.waitForTimeout(330);
  closeTo((await pickerBadge.boundingBox()).height,badgeBounds.height,'Picker label hover leaves the badge still');
  assert.deepEqual(await fieldInk(5,customPicker),[true,'none'],'Picker trigger uses Field Item hover');
  assert.deepEqual(await pickerInk(),[.8,.55]);
  await pickerBadge.hover();
  await page.waitForTimeout(330);
  assert.ok(Math.abs((await pickerBadge.boundingBox()).height/badgeBounds.height-badgeHoverRatio)<.025,'Picker matches the file Badge hover scale');
  closeTo((await visualRight(pickerBadge))-pickerRight,.96,'Picker hover has limited outward travel');
  assert.deepEqual(await pickerInk(),[.8,.55]);
  const badgeCenter=await pickerBadge.boundingBox();
  await page.mouse.move(badgeCenter.x+badgeCenter.width/2,badgeCenter.y+badgeCenter.height/2);
  await page.mouse.down();
  assert.deepEqual(await pickerInk(),[.8,.55],'Pressing the badge does not put the row into a separate pressed style');
  // Drag off the button before releasing so this opacity check does not open the menu.
  await page.mouse.move(badgeCenter.x,badgeCenter.y-26);
  await page.mouse.up();
  await page.getByRole('button',{name:'Picker',exact:true}).hover();
  await page.waitForTimeout(330);
  assert.equal(badgeBounds.width,badgeBounds.height);
  assert.deepEqual(await fieldFrame(),singleLineFrame);
  assert.deepEqual(await rowMetrics(customPicker),rowBaseline);
  await checkItemStates(customPicker,rowBaseline,['Hover','Focused','Busy','Disabled']);
  await state('Busy');
  assert.equal(await customPicker.getAttribute('aria-busy'),'true');
  await customPicker.locator('.content-shimmer-ink.sweeping').waitFor();
  assert.equal(await grid.locator('.field-status-control').count(),0);
  await state('Rest');
  assert.deepEqual(await customPicker.evaluate(el=>[getComputedStyle(el).paddingInlineStart,getComputedStyle(el).paddingInlineEnd,getComputedStyle(el).gap]),['10px','10px','8px']);
  assert.equal(await pickerBadge.getAttribute('aria-expanded'),'false');
  const pickerPlate=await fieldPlate().elementHandle();
  const pickerBadgeNode=await pickerBadge.elementHandle();
  async function tracePickerOpen(){
    return pickerBadge.evaluate(button=>new Promise(resolve=>{
      const panel=button.closest('.select-panel');
      const wrapper=button.closest('.picker-badge');
      const icon=button.querySelector('svg:not(.shimmer-definition)');
      const original=button.getBoundingClientRect();
      const plate=panel.querySelector('.field-glass-plate');
      const closedHeight=plate.getBoundingClientRect().height;
      const frames=[];
      const started=performance.now();
      button.click();
      const frame=()=>{
        const style=getComputedStyle(panel);
        const rect=button.getBoundingClientRect();
        const option=panel.querySelector('[data-field-choice]');
        const optionStyle=option&&getComputedStyle(option);
        frames.push({
          travel:optionStyle?.translate??'none',elapsed:performance.now()-started,
          plate:plate.getBoundingClientRect().height,closedHeight,
          visible:style.opacity==='1'&&style.visibility==='visible'&&style.clipPath==='none',
          anchor:Math.abs(rect.right-original.right), drift:Math.abs((rect.top+rect.bottom-original.top-original.bottom)/2),
          wrapper:getComputedStyle(wrapper).rotate, button:getComputedStyle(button).rotate, scale:getComputedStyle(button).transform, angle:parseFloat(getComputedStyle(icon).rotate)
        });
        if(performance.now()-started<340)requestAnimationFrame(frame);else resolve(frames);
      };
      requestAnimationFrame(frame);
    }));
  }
  // Keyboard focus can tint the control, but cannot scale the glass.
  await pickerBadge.focus();
  await page.waitForTimeout(250);
  assert.equal(await pickerBadge.evaluate(el=>getComputedStyle(el).transform),'none');
  assert.deepEqual(await fieldInk(10,customPicker),[true,'none'],'Picker trigger uses Field Item focus');
  const opening=await tracePickerOpen();
  assert.ok(opening.every(frame=>frame.visible && frame.anchor<1.65 && frame.drift<2 &&
    frame.wrapper==='none' && frame.button==='none' && frame.scale==='none'),JSON.stringify(opening));
  assert.ok(opening.some(frame=>frame.angle>0 && frame.angle<89),'Only the chevron animates through intermediate rotation');
  assert.equal(opening.at(-1).angle,90);
  function checkGlassGrowth(frames){
    const closed=frames[0].closedHeight, open=frames.at(-1).plate;
    assert.ok(open>closed+20,'Open Picker glass fits the options');
    assert.ok(frames.some(frame=>frame.elapsed>=45&&frame.plate>closed+8&&frame.plate<open-5),
      'Picker glass must visibly pass through intermediate sizes: '+JSON.stringify(frames));
  }
  checkGlassGrowth(opening);
  const travel=frame=>parseFloat(frame.travel.split(' ')[1]??'0');
  assert.ok(opening.some(frame=>frame.elapsed>=60 && frame.elapsed<160 && travel(frame)<-2),
    'The opening slide must still be visible after the first frames: '+JSON.stringify(opening));
  assert.ok(Math.abs(travel(opening.at(-1)))<.1,'Choices settle without a leftover offset');
  await checkChevronCenter();
  assert.ok(await sameNode(fieldPlate(),pickerPlate),'Opening Picker should resize the existing glass plate');
  assert.ok(await sameNode(pickerBadge,pickerBadgeNode),'Opening Picker should keep its glass badge');
  await grid.getByRole('button',{name:'High',exact:true}).waitFor();
  const selectedChoice=grid.getByRole('button',{name:'Automatic',exact:true});
  assert.equal(await selectedChoice.getAttribute('aria-current'),'true');
  const selectedNote=selectedChoice.getByText('Selected',{exact:true});
  assert.deepEqual(await pickerSecondaryStyle(selectedNote),optionalStyle,'Picker selection uses the shared secondary note');
  assert.equal(await grid.getByText('Selected',{exact:true}).count(),1);

  const highItem=grid.getByRole('button',{name:'High',exact:true});
  assert.ok(await highItem.evaluate(el=>el.hasAttribute('data-field-row')&&el.hasAttribute('data-field-choice')&&!!el.querySelector('.coast-label')),
    'Picker choices must render through the shared Field Item row and Label');
  closeTo((await rowMetrics(highItem)).height,rowBaseline.height,'Picker choice uses shared Field Item height');
  await highItem.hover();
  await page.waitForTimeout(240);
  assert.deepEqual(await fieldInk(5,highItem),[true,'none'],'Picker choices use Field Item hover');
  assert.equal(await highItem.evaluate(el=>getComputedStyle(el).getPropertyValue('--field-ink-opacity').trim()),'.8');
  await highItem.focus();
  await page.waitForTimeout(240);
  assert.deepEqual(await fieldInk(10,highItem),[true,'none'],'Picker choices use Field Item focus');

  await grid.getByRole('button',{name:'High',exact:true}).click();
  await customPicker.getByText('High',{exact:true}).waitFor();
  await verifyPointerDeparture(customPicker);
  assert.ok(await sameNode(fieldPlate(),pickerPlate),'Choosing a Picker value should keep the same glass plate');
  assert.ok(await sameNode(pickerBadge,pickerBadgeNode),'Choosing a Picker value should keep its glass badge');
  await pickerPlate.dispose();
  await pickerBadgeNode.dispose();
  const resetSelection=grid.getByRole('button',{name:'Reset Playback quality to default',exact:true});
  const fieldShell=grid.locator('[data-field-surface]');
  const shellBox=await fieldShell.boundingBox();
  const resetBox=await resetSelection.boundingBox();
  closeTo(resetBox.x-(shellBox.x+shellBox.width),2,'Desktop reset sits snug outside the glass');
  assert.ok(Math.abs((await visualRight(pickerBadge))-pickerRight)<1.65,'Showing reset does not shift chevron layout');
  assert.ok(await resetSelection.evaluate(el=>!el.closest('[data-field-surface]')));
  assert.deepEqual(await rowMetrics(customPicker),rowBaseline,'Changing the selection must not shrink the picker');
  assert.deepEqual(await fieldFrame(),singleLineFrame);
  await grid.getByRole('button',{name:'Reset Playback quality to default',exact:true}).click();
  await customPicker.getByText('Automatic',{exact:true}).waitFor();
  assert.ok(Math.abs((await visualRight(pickerBadge))-pickerRight)<1.65,'Reset does not shift chevron layout');
  assert.deepEqual(await rowMetrics(customPicker),rowBaseline);

  await page.getByRole('button',{name:'Centred',exact:true}).click();
  assert.equal(await pickerBadge.locator('svg:not(.shimmer-definition) path').count(),2,'Centred uses the up/down chevrons');
  assert.equal(await pickerBadge.getAttribute('data-disclosure-motion'),null);
  await checkChevronCenter();
  const centred=await tracePickerOpen();
  assert.ok(centred.every(frame=>frame.visible&&frame.anchor<1.65&&frame.drift<2),JSON.stringify(centred));
  checkGlassGrowth(centred);
  assert.ok(centred.every(frame=>Number.isNaN(frame.angle)),'Centred double chevron stays still during opening');
  await checkChevronCenter();
  assert.equal(await grid.getByText('Selected',{exact:true}).count(),0,'Centred Picker needs no trailing selection text');
  assert.equal(await customPicker.locator('.picker-check').count(),0);
  await grid.getByRole('button',{name:'Low',exact:true}).waitFor();
  const closing=await pickerBadge.evaluate(button=>new Promise(resolve=>{
    const panel=button.closest('.select-panel'), plate=panel.querySelector('.field-glass-plate');
    const glassMotion=plate.getAnimations().find(a=>a.animationName?.endsWith('picker-glass-reveal'));
    const openHeight=plate.getBoundingClientRect().height;
    const frames=[];
    button.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
    const start=performance.now();
    const sample=()=>{
      const height=plate.getBoundingClientRect().height;
      frames.push({height,openHeight,remaining:plate.getAnimations().includes(glassMotion),rate:glassMotion?.playbackRate});
      if(performance.now()-start<340)requestAnimationFrame(sample);
      else resolve(frames);
    };
    requestAnimationFrame(sample);
  }));
  assert.equal(await pickerBadge.getAttribute('aria-expanded'),'false');
  assert.ok(closing.some(frame=>frame.remaining&&frame.rate===-1&&frame.height<frame.openHeight-5&&frame.height>singleLineFrame.height+5),
    'Closing should reverse the exact opening animation through intermediate glass sizes: '+JSON.stringify(closing));
  closeTo(closing.at(-1).height,singleLineFrame.height,'Closing returns to the original glass height');
  await grid.getByRole('button',{name:'Low',exact:true}).waitFor({state:'detached'});
  const interrupted=await pickerBadge.evaluate(async button=>{
    const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    const plate=button.closest('.select-panel').querySelector('.field-glass-plate');
    const motion=()=>plate.getAnimations().find(a=>a.animationName?.endsWith('picker-glass-reveal'));
    button.click();
    await pause(100);
    const animation=motion();
    button.click();
    await pause(35);
    const tippingHeight=plate.getBoundingClientRect().height;
    const reverse=animation?.playbackRate;
    button.click();
    await pause(65);
    return {
      reverse,
      forward:animation?.playbackRate,
      reused:motion()===animation,
      grew:plate.getBoundingClientRect().height>tippingHeight+2
    };
  });
  assert.deepEqual(interrupted,{reverse:-1,forward:1,reused:true,grew:true});
  await pickerBadge.press('Escape');
  await grid.locator('.select-panel.closing').waitFor({state:'detached',timeout:1500});
  await page.getByRole('switch',{name:'Editable value'}).check();
  const pickerValue=grid.getByRole('textbox',{name:'Playback quality value'});
  assert.ok(await pickerValue.evaluate(el=>el.closest('.value-control')?.contains(el.closest('[data-field-row]'))),
    'Editable Picker value uses Field Item');
  await pickerValue.fill('Custom');
  assert.equal((await rowMetrics(customPicker)).width,rowBaseline.width,'Editing a picker value must not shrink the row');
  await grid.getByRole('button',{name:'Reset Playback quality value to default',exact:true}).click();
  assert.equal(await grid.getByRole('textbox',{name:'Playback quality value'}).inputValue(),'');

  await state('Disabled');
  assert.equal(await pickerBadge.isDisabled(),true);
  await state('Rest');
  await pick('Toggle');
  assert.ok(await sameNode(fieldPlate(),originalPlate),'Switching the preview type should keep the same glass plate');
  assert.equal(await fieldPlate().getAttribute('data-coast-glass-renderer'),originalRenderer);
  await checkPadding(grid.locator('[data-field-toggle]'),'Toggle');
  const switchControl=grid.getByRole('switch',{name:'Autoplay'});
  await switchControl.waitFor();
  assert.deepEqual(await fieldFrame(),singleLineFrame);
  const toggleRow=grid.locator('[data-field-toggle]');
  assert.deepEqual(await rowMetrics(toggleRow),rowBaseline);
  await checkItemStates(toggleRow,rowBaseline,['Hover','Focused','Busy','Disabled']);
  await state('Busy');
  assert.equal(await switchControl.getAttribute('aria-busy'),'true');
  assert.equal(await switchControl.isChecked(),false);
  await toggleRow.locator('.content-shimmer-ink.sweeping').waitFor();
  await state('Rest');
  assert.deepEqual(await grid.locator('[data-field-toggle]').evaluate(el=>[getComputedStyle(el).paddingInlineStart,getComputedStyle(el).paddingInlineEnd,getComputedStyle(el).gap]),['10px','10px','8px']);
  assert.equal(await switchControl.isChecked(),false);
  const track=toggleRow.locator('.track[data-coast-glass-variant=clear]');
  await track.waitFor();
  const togglePlate=await fieldPlate().elementHandle();
  const toggleTrack=await track.elementHandle();
  assert.equal(await track.evaluate(el=>el.offsetHeight),chooserBadgeHeight);
  const fillLayer=toggleRow.locator('.toggle-fill');
  const glassTint=track.locator('.toggle-tint');
  const rgba=locator=>locator.evaluate(el=>{
    const ctx=document.createElement('canvas').getContext('2d');
    ctx.fillStyle=getComputedStyle(el).backgroundColor;
    ctx.fillRect(0,0,1,1);
    return [...ctx.getImageData(0,0,1,1).data];
  });
  const toggleInk=()=>toggleRow.evaluate(el=>[
    Number(getComputedStyle(el.querySelector('.coast-label')).getPropertyValue('--label-standalone-opacity')),
    Number(getComputedStyle(el.querySelector('.toggle-thumb')).opacity),
    Number(getComputedStyle(el.querySelector('.toggle-visual')).opacity)
  ]);
  await page.waitForTimeout(220);

  assert.deepEqual(await toggleInk(),[.7,.7,1]);
  assert.equal((await rgba(fillLayer))[3],0,'Off track stays neutral at rest');
  await toggleRow.locator('.menu-row-copy').hover();
  await page.waitForTimeout(330);
  closeTo((await track.boundingBox()).height,chooserBadgeHeight,'Toggle label hover leaves glass still');
  assert.equal(await fillLayer.evaluate(el=>getComputedStyle(el).mixBlendMode),'normal');
  assert.equal(await fillLayer.evaluate(el=>el.nextElementSibling?.matches('.track.glass')),true);
  const toggleRight=await visualRight(track);
  await state('Hover');
  await page.waitForTimeout(220);
  closeTo((await visualRight(track))-toggleRight,.96,'Toggle hover has limited outward travel');
  assert.equal((await rgba(glassTint))[3],13,'Off hover uses the shared button tint');
  assert.deepEqual(await toggleInk(),[.8,.8,1]);
  assert.ok(Math.abs((await track.boundingBox()).height/chooserBadgeHeight-badgeHoverRatio)<.025,'Toggle matches the file Badge hover scale');
  assert.equal((await rgba(fillLayer))[3],0);
  await state('Rest');
  await switchControl.press('Space');
  assert.equal(await switchControl.isChecked(),true);
  assert.ok(await sameNode(fieldPlate(),togglePlate),'Toggling on should keep the same Field glass plate');
  assert.ok(await sameNode(track,toggleTrack),'Toggling on should keep the glass track');
  await page.waitForTimeout(220);
  let tint=await rgba(fillLayer);
  assert.ok(tint[1]>tint[0]&&tint[1]>tint[2]&&tint[3]===128&&Math.abs(tint[0]-52)<=2,JSON.stringify(tint));
  await state('Hover');
  await page.waitForTimeout(220);
  assert.deepEqual(await rgba(fillLayer),tint,'The green fill must stay fixed on hover');
  assert.equal((await rgba(glassTint))[3],13);
  await state('Rest');
  const switchBounds=await track.boundingBox();
  await page.mouse.move(switchBounds.x+switchBounds.width/2,switchBounds.y+switchBounds.height/2);
  await page.mouse.down();
  await page.waitForTimeout(220);
  assert.deepEqual(await rgba(fillLayer),tint,'The green fill must stay fixed while pressed');
  assert.equal((await rgba(glassTint))[3],38,'Pressed glass uses the shared button tint');
  assert.deepEqual(await toggleInk(),[.6,.6,1]);
  await page.mouse.up();
  assert.equal(await switchControl.isChecked(),false);
  assert.ok(await toggleRow.evaluate(el=>el.matches(':hover')&&getComputedStyle(el).backgroundColor!=='rgba(0, 0, 0, 0)'),
    'Pointer feedback remains while the cursor is over the changed row');
  await verifyPointerDeparture(toggleRow);
  assert.ok(await sameNode(fieldPlate(),togglePlate),'Toggling off should keep the same Field glass plate');
  assert.ok(await sameNode(track,toggleTrack),'Toggling off should keep the glass track');
  await togglePlate.dispose();
  await toggleTrack.dispose();
  await switchControl.press('Space');
  assert.ok(await switchControl.evaluate(el=>el===document.activeElement),'Keyboard change retains focus');
  await state('Disabled');
  assert.equal(await switchControl.isDisabled(),true);
  assert.equal(await switchControl.isChecked(),true);
  assert.equal(await grid.locator('[data-field-toggle] .coast-label .content-shimmer-ink').evaluate(el=>Number(getComputedStyle(el).opacity)),.4);
  await state('Rest');
  await pick('Range');
  assert.ok(await sameNode(fieldPlate(),originalPlate),'Switching the preview type should keep the same glass plate');
  assert.equal(await fieldPlate().getAttribute('data-coast-glass-renderer'),originalRenderer);
  const slider=grid.getByRole('slider',{name:'Vertical position'});
  await slider.focus();
  await slider.press('ArrowRight');
  assert.equal(await slider.inputValue(),'51');
  assert.equal(await page.getByRole('radiogroup',{name:'Validation',exact:true}).count(),0);
  await state('Disabled');
  await slider.and(grid.locator(':disabled')).waitFor();
  assert.equal(await slider.inputValue(),'51');
  await state('Rest');
  const seek=grid.locator('[data-range-drag-target]');
  const seekBounds=await seek.boundingBox();
  await page.mouse.click(seekBounds.x+seekBounds.width*.8,seekBounds.y+seekBounds.height/2);
  assert.ok(Number(await slider.inputValue())>=79);
  await verifyPointerDeparture(fieldRow);
  await pick('File');
  assert.ok(await sameNode(fieldPlate(),originalPlate),'Switching the preview type should keep the same glass plate');
  assert.equal(await fieldPlate().getAttribute('data-coast-glass-renderer'),originalRenderer);
  const file=grid.locator('input[type=file]');
  assert.equal(await file.getAttribute('aria-label'),'Profile image');
  const chooserEvent=page.waitForEvent('filechooser');
  await grid.getByRole('button',{name:'Choose file',exact:true}).click();
  const chooser=await chooserEvent;
  await chooser.setFiles({name:'profile.png',mimeType:'image/png',buffer:Buffer.from('preview')});
  assert.equal(await page.getByRole('radiogroup',{name:'Validation',exact:true}).count(),0);
  assert.equal(await grid.locator('.field-status-control').count(),0);
  assert.match(await file.inputValue(),/profile\.png$/);
  await grid.getByText('profile.png',{exact:true}).waitFor();
  await verifyPointerDeparture(fieldRow);
  assert.equal(await page.getByRole('button',{name:'Read-only',exact:true}).isDisabled(),true);
  await state('Rest');
  await pick('Email');
  const email=grid.getByRole('textbox',{name:'Email address'});
  assert.equal(await email.getAttribute('autocomplete'),'email');
  await email.fill('test@example.org');
  const inputGeometry=()=>email.evaluate(el=>{
    const row=el.closest('[data-field-row]');
    const {x,y,width,height}=el.getBoundingClientRect();
    const bounds=row.getBoundingClientRect();
    return [x-bounds.x,y-bounds.y,width,height];
  });
  const restInputGeometry=await inputGeometry();
  assert.equal(await email.evaluate(el=>getComputedStyle(el).paddingInlineEnd),'4px');
  await validitySwitch('Invalid').check();
  await email.and(grid.locator('[aria-invalid=true]')).waitFor({timeout:3000});
  const invalidInputGeometry=await inputGeometry();
  assert.equal(await email.evaluate(el=>getComputedStyle(el).paddingInlineEnd),'0px');
  assert.ok(invalidInputGeometry[0]+invalidInputGeometry[2]<restInputGeometry[0]+restInputGeometry[2],
    'The trailing action should only consume space when present');
  assert.equal(invalidInputGeometry[1],restInputGeometry[1]);
  assert.equal(invalidInputGeometry[3],restInputGeometry[3]);
  assert.equal(await email.evaluate(el=>el.ownerDocument.getElementById(el.getAttribute('aria-describedby')).textContent),'Enter a valid email address.');
  assert.equal(await email.inputValue(),'test@example.org');
  await state('Read-only');
  await email.and(grid.locator('[readonly][aria-invalid=true]')).waitFor();
  await validitySwitch('Off').check();
  await grid.locator('.field-caption .shimmer-definition feImage').waitFor({state:'attached'});
  const busyButton=page.getByRole('group',{name:'States',exact:true}).getByRole('button',{name:'Busy',exact:true});
  const firstSweepFrame=await busyButton.evaluate(button=>{
    const win=document.querySelector('#compare iframe').contentWindow;
    const caption=win.document.querySelector('.field-caption');
    const strip=caption.querySelector('.shimmer-definition');
    const ink=caption.querySelector('.content-shimmer-ink');
    button.click();
    return new Promise(resolve=>win.requestAnimationFrame(()=>{
      const firstTime=strip.getCurrentTime();
      const first={same:strip===caption.querySelector('.shimmer-definition'),running:ink.matches('.sweeping')&&!strip.animationsPaused()};
      win.requestAnimationFrame(()=>resolve({...first,advancing:strip.getCurrentTime()>firstTime}));
    }));
  });
  assert.deepEqual(firstSweepFrame,{same:true,running:true,advancing:true},'Busy starts moving on its first rendered frame');
  await email.and(grid.locator('[aria-busy=true]')).waitFor();
  const captionSweep=grid.locator('.field-caption .content-shimmer-ink.sweeping');
  await captionSweep.waitFor();
  assert.equal(await grid.locator('.field-status-control').count(),0);
  assert.equal(await email.inputValue(),'test@example.org');
  assert.equal(await page.getByRole('button',{name:'Checking',exact:true}).count(),0);
  await validitySwitch('Info').check();
  await grid.getByRole('button',{name:'Email address validation'}).waitFor();
  assert.equal(await grid.getByRole('button',{name:'Email address validation'}).getAttribute('title'),'Checking…');
  assert.equal(await grid.locator('.settings-field-help').count(),0);
  assert.deepEqual(await grid.locator('.field-caption .shimmer-definition').evaluate(el=>[...el.querySelectorAll('feFlood')].map(node=>Number(getComputedStyle(node).floodOpacity))),[.4,.2]);
  await validitySwitch('Valid').check();
  await grid.getByRole('button',{name:'Email address validation'}).waitFor();
  assert.equal(await grid.getByRole('button',{name:'Email address validation'}).getAttribute('title'),'Email address is valid.');
  assert.equal(await page.getByRole('button',{name:'Verified',exact:true}).count(),0);
  await grid.locator('.field-status-control.success').waitFor();
  assert.equal(await grid.locator('.field-status-control.success').evaluate(el=>getComputedStyle(el).getPropertyValue('--field-info-color').trim()),'#34ee91');
  assert.equal(await email.getAttribute('aria-busy'),'true');
  await state('Rest');
  await grid.locator('.field-status-control.success').waitFor();
  await validitySwitch('Invalid').check();
  assert.equal(await validitySwitch('Valid').isChecked(),false);
  await grid.locator('.field-status-control.invalid').waitFor();
  assert.equal(await grid.locator('.field-status-control.invalid').evaluate(el=>getComputedStyle(el).getPropertyValue('--field-info-color').trim()),'#ff626e');
  const statusPadding=await grid.locator('.field-status-control.invalid').evaluate(el=>{
    const button=el.querySelector('button');
    const row=el.parentElement.querySelector('[data-field]');
    const input=row.querySelector('input');
    const bounds=row.getBoundingClientRect();
    const action=button.getBoundingClientRect();
    const captionIcon=row.querySelector('.field-caption svg:not(.shimmer-definition)').getBoundingClientRect();
    const statusIcon=button.querySelector('svg').getBoundingClientRect();
    const frame=el.closest('.credential-fields').getBoundingClientRect();
    const probe=el.ownerDocument.elementFromPoint(action.right-2,action.top+action.height/2);
    return {
      leading:captionIcon.left-bounds.left,trailing:bounds.right-statusIcon.right,
      hitWidth:action.width,hitHeight:action.height,
      withinSurface:action.right<=frame.right+.5,
      clickReachesEdge:button.contains(probe),
      safeGap:input.getBoundingClientRect().right<=action.left-1.5
    };
  });
  assert.ok(Math.abs(statusPadding.leading-statusPadding.trailing)<1,JSON.stringify(statusPadding));
  assert.ok(statusPadding.hitWidth>=39.5 && statusPadding.hitHeight>=31.5 && statusPadding.withinSurface && statusPadding.clickReachesEdge && statusPadding.safeGap,JSON.stringify(statusPadding));
  assert.equal(await grid.locator('.settings-field-help').count(),0);
  assert.equal(await grid.getByRole('button',{name:'Email address validation'}).getAttribute('title'),'Enter a valid email address.');
  assert.equal(await grid.locator('[data-field]').evaluate(el=>getComputedStyle(el).boxShadow),'none');
  await validitySwitch('Off').check();
  await state('Rest');
  assert.deepEqual(await inputGeometry(),restInputGeometry);
  await page.getByLabel('Label text').fill('Account email');
  await grid.getByRole('textbox',{name:'Account email'}).waitFor();
  await page.getByRole('switch',{name:'Show label'}).uncheck();
  await grid.getByText('Account email',{exact:true}).and(grid.locator('.sr-only')).waitFor({state:'attached'});
  assert.equal(await page.getByRole('switch',{name:'Help text'}).count(),0);
  assert.equal(await grid.getByText('Use an address you can access.',{exact:true}).filter({visible:true}).count(),0);
  await validitySwitch('Info').check();
  await page.getByRole('switch',{name:'Show label'}).check();
  await page.getByLabel('Label text').fill('A very long email address label with an icon');
  await grid.getByRole('textbox',{name:'A very long email address label with an icon'}).waitFor();
  assert.deepEqual(await fieldSpacing(),{caption:true,status:true});
  await page.getByLabel('Label text').fill('Account email');
  await grid.getByRole('button',{name:'Account email validation'}).click();
  await field.getByRole('menuitem').filter({hasText:'Expected format'}).first().waitFor({timeout:5000});
  await field.getByRole('menuitem').filter({hasText:'Use an address you can access.'}).first().waitFor();
  await grid.getByRole('button',{name:'Account email validation'}).press('Escape');
  await page.getByRole('switch',{name:'Optional note'}).check();
  await grid.getByText('Optional',{exact:true}).waitFor();
  await page.getByRole('switch',{name:'Required'}).check();
  assert.equal(await grid.getByRole('textbox',{name:'Account email'}).getAttribute('required'),'');
  assert.equal(await grid.getByText('Optional',{exact:true}).count(),0);
  assert.equal(await originalFrame.evaluate(frame=>frame===document.querySelector('#compare iframe')),true);

  const grouping=page.getByRole('switch',{name:'Group rows'});
  await grouping.check();
  await grid.getByRole('switch',{name:'Remember preference'}).waitFor();
  assert.equal(await grid.locator('[data-field-surface]').count(),1);
  assert.equal(await grid.locator('[data-field-surface] [data-field-row]').count(),2);
  await grouping.uncheck();

  await page.goto(inventory+'#FieldItem');
  const bare=page.frameLocator('#compare iframe').locator('[data-field-grid]');
  await pick('Text');
  await page.getByLabel('Label text').fill('');
  await bare.getByRole('textbox',{name:'Username'}).waitFor();
  assert.equal(await bare.locator('[data-field-surface]').count(),0);
  const bareRow=await rowMetrics(bare.locator('[data-field-row]'));
  assert.equal(bareRow.height,rowBaseline.height);
  assert.equal(bareRow.radius,rowBaseline.radius);
  const renderedValueInset=async(name,selector)=>{
    await pick(name);
    const input=bare.locator(selector);
    await input.fill('25');
    await input.evaluate(el=>el.blur());
    await page.waitForTimeout(200);
    const {data,info:{width,height,channels}}=await sharp(await input.screenshot()).removeAlpha().raw().toBuffer({resolveWithObject:true});
    let right=-1;
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const offset=(y*width+x)*channels;
      if(Math.min(data[offset],data[offset+1],data[offset+2])>=160)right=Math.max(right,x);
    }
    assert.ok(right>=0,'Expected to measure visible value ink for '+name);
    return width-1-right;
  };
  const textValueInset=await renderedValueInset('Text','input[type=text]');
  assert.ok(Math.abs(await renderedValueInset('Search','input[type=search]')-textValueInset)<=1,'Search text must align optically with Text');
  assert.ok(Math.abs(await renderedValueInset('Number','input[type=number]')-textValueInset)<=1,'Number text must align optically with Text');

  assert.equal(await page.getByRole('switch',{name:'Group rows'}).count(),0);
  await page.getByRole('button',{name:'Picker',exact:true}).click();
  const pickerInput=bare.locator('[data-field-picker]');
  await pickerInput.waitFor();
  assert.equal(await page.getByRole('radiogroup',{name:'Validation',exact:true}).count(),0);
  assert.equal(await pickerInput.locator('[data-action=badge][data-finish=glass][data-icon-shape=circle]').count(),1);
  assert.equal(await pickerInput.getByRole('button').count(),0);
  assert.equal(await bare.locator('[data-field-surface]').count(),0);
  assert.equal(await page.getByRole('switch',{name:'Editable value'}).count(),0);
  assert.equal(await page.getByRole('switch',{name:'Help text'}).count(),0);
  assert.equal(await page.getByRole('group',{name:'Picker placement'}).count(),0);

  await page.getByRole('button',{name:'Toggle',exact:true}).click();
  await bare.getByRole('switch',{name:'Autoplay'}).press('Space');
  assert.equal(await bare.getByRole('switch',{name:'Autoplay'}).isChecked(),true);
  assert.equal(await bare.locator('[data-field-surface]').count(),0);

  await page.goto(root+'migrations.html#editor.picker');
  const oldSelect=page.locator('[id="editor.picker"]');
  await oldSelect.locator('iframe').contentFrame().locator('.select-field').first().waitFor({timeout:6000});
  assert.match(await page.locator('.migration-destination').filter({has:oldSelect}).locator('h3 a').getAttribute('href'),/#Field$/);
  await page.goto(root+'migrations.html#Toggle');
  const oldToggle=page.locator('[id="Toggle"]');
  await oldToggle.locator('iframe').contentFrame().getByRole('switch').first().waitFor({timeout:6000});
  assert.match(await page.locator('.migration-destination').filter({has:oldToggle}).locator('h3 a').getAttribute('href'),/#FieldItem$/);
  await page.goto(root+'index.html?view=inventory#editor.picker');
  assert.equal(new URL(page.url()).hash,'#Field');
  for(const [oldId,scenario,control] of [
    ['FieldSelect','select','select'],
    ['FieldFile','file','input[type=file]'],['FieldRange','range','input[type=range]'],['FieldInvalid','invalid','input[aria-invalid=true]']
  ]){
    await page.goto(root+'migrations.html#'+oldId);
    const card=page.locator('#'+oldId);
    const oldFrame=card.locator('iframe');
    await oldFrame.contentFrame().locator(control).waitFor({timeout:5000});
    assert.match(await oldFrame.getAttribute('src'),new RegExp('scenario='+scenario));
    assert.doesNotMatch(await oldFrame.getAttribute('src'),/after/);
    const dest=page.locator('.migration-destination').filter({has:card}).locator('h3 a');
    assert.match(await dest.getAttribute('href'),oldId==='FieldSelect'?/#Field$/:/#FieldItem$/);
  }
  await page.locator('.migration-destination').filter({has:page.locator('#FieldInvalid')}).locator('h3 a').click();
  await grid.waitFor({timeout:3000});

  // Existing account and setup previews still render real form fields.
  await page.goto('http://127.0.0.1:4359/sample.html?after&id=fields&state=2');
  await page.locator('label[data-field].menu-row input[autocomplete]').first().waitFor({timeout:5000});
  assert.ok(await page.locator('label[data-field].menu-row input[autocomplete]').count()>1);
  await page.goto('http://127.0.0.1:4359/sample.html?after&id=onboarding&state=3');
  await page.locator('form label[data-field].menu-row input[autocomplete="current-password"]').waitFor({timeout:5000});
  await page.goto('http://127.0.0.1:4359/sample.html?after&id=onboarding&state=0&step=profile');
  await page.locator('#onboarding-profile label[data-field].menu-row textarea').waitFor({timeout:5000});

  assert.equal(await page.locator('[data-field-kind=datetime-local], [data-field-kind=month]').count(),0);
  const planUrl='http://127.0.0.1:4359/sample.html?id=timestamp-test';
  await page.goto(planUrl);
  await page.locator('input[type=datetime-local]').fill('2026-12-21T19:30');
  await page.getByRole('button',{name:'Save',exact:true}).click();
  await page.waitForFunction(()=>window.coastTestPlan?.startsAt);
  const previousTimestamp=await page.evaluate(()=>window.coastTestPlan.startsAt);
  await page.goto(planUrl+'&after');
  const pair=page.getByRole('group',{name:'Date and time',exact:true});
  const dateInput=pair.getByRole('textbox',{name:'Date',exact:true});
  const timeInput=pair.getByRole('textbox',{name:'Time',exact:true});
  await dateInput.fill('21 December 2026');
  assert.equal(await pair.locator('[data-field-row]').count(),2);
  assert.equal(await timeInput.evaluate(el=>el.validity.valid),false);
  await timeInput.fill('19:30');
  for(const input of [dateInput,timeInput]){
    assert.equal(await input.evaluate(el=>getComputedStyle(el).textAlign),'end');
    assert.equal(await input.evaluate(el=>el.validity.valid),true);
  }
  await page.getByRole('button',{name:'Save',exact:true}).click();
  await page.waitForFunction(()=>window.coastTestPlan?.startsAt);
  assert.equal(await page.evaluate(()=>window.coastTestPlan.startsAt),previousTimestamp);

  await page.goto('http://127.0.0.1:4359/sample.html?after&id=onboarding&state=0&service-choices');
  const jellyfin=page.getByRole('region',{name:'Jellyfin',exact:true});
  const jellyfinPicker=jellyfin.getByRole('button',{name:'Jellyfin server',exact:true});
  const jellyfinHeader=jellyfin.locator('button[aria-controls="service-jellyfin"]');
  if(await jellyfinHeader.getAttribute('aria-expanded')!=='true')await jellyfinHeader.click();
  const jellyfinForm=jellyfin.locator('form[action="?/connect"]');
  const initialJellyfin=await jellyfinForm.evaluate(form=>new FormData(form).get('instanceId'));
  const onboardingGeometry=await jellyfinPicker.evaluate(button=>{
    const bounds=button.getBoundingClientRect();
    const segment=document.querySelector('[data-segment]');
    return {left:bounds.left,right:bounds.right,viewport:innerWidth,
      segmentWidth:segment?.getBoundingClientRect().width,documentWidth:document.documentElement.scrollWidth};
  });
  assert.ok(onboardingGeometry.left>=0&&onboardingGeometry.right<=onboardingGeometry.viewport,
    'The onboarding Picker must stay inside the viewport: '+JSON.stringify(onboardingGeometry));
  await jellyfinPicker.click();
  await jellyfin.getByRole('button',{name:'Second Jellyfin server',exact:true}).waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await jellyfinForm.evaluate(form=>new FormData(form).get('instanceId')),initialJellyfin);
  await jellyfinPicker.click();
  await jellyfin.getByRole('button',{name:'Second Jellyfin server',exact:true}).click();
  assert.equal(await jellyfinForm.evaluate(form=>new FormData(form).get('instanceId')),'second-jellyfin');
  await jellyfinPicker.click();
  await jellyfin.getByRole('button',{name:'Enter server URL',exact:true}).click();
  assert.equal(await jellyfinForm.evaluate(form=>new FormData(form).has('instanceId')),false);
  await jellyfin.getByRole('textbox',{name:'Jellyfin server URL',exact:true}).waitFor();
  const trakt=page.getByRole('region',{name:'Trakt',exact:true});
  await trakt.getByRole('button',{name:'Trakt service',exact:true}).click();
  await trakt.getByRole('button',{name:'Second Trakt service',exact:true}).click();
  assert.equal(await trakt.locator('form[action="?/trakt"]').evaluate(form=>new FormData(form).get('instanceId')),'second-trakt');
  assert.equal(await page.locator('select').count(),0);

  const touch=await browser.newPage({hasTouch:true,viewport:{width:390,height:844}});
  await touch.goto(inventory+'#FieldItem');
  await touch.getByRole('button',{name:'Time',exact:true}).click();
  const touchFrame=touch.frameLocator('#compare iframe');
  const touchTime=touchFrame.getByRole('textbox',{name:'Backup time',exact:true});
  await touchTime.waitFor();
  assert.equal(await touchFrame.getByRole('button',{name:'Increase hour'}).count(),0);
  if(await touchTime.evaluate(()=>matchMedia('(pointer:coarse)').matches)){
    await touchTime.focus();
    await touchFrame.getByRole('button',{name:'Increase hour'}).tap();
    assert.equal(await touchTime.inputValue(),'04:30');
    await touchFrame.getByRole('button',{name:'Decrease hour'}).tap();
    assert.equal(await touchTime.inputValue(),'03:30');
  }
  await touch.getByRole('button',{name:'Range',exact:true}).click();
  const touchRange=touchFrame.getByRole('slider',{name:'Vertical position'});
  await touchRange.waitFor();
  const touchRangeRow=touchFrame.locator('[data-field-row]');
  const touchPadding=await readPadding(touchRangeRow,'Range');
  closeTo(touchPadding.top,touchPadding.bottom,'Touch range vertical insets');
  closeTo(touchPadding.top,touchPadding.end,'Touch range trailing inset');
  if(await touchRange.evaluate(()=>matchMedia('(pointer:coarse)').matches)){
    const bounds=await touchRange.boundingBox();
    await touchFrame.locator('[data-range-drag-target]').tap({position:{x:bounds.width*.7,y:bounds.height/2}});
    assert.ok(Math.abs(Number(await touchRange.inputValue())-70)<=1,'A touch tap seeks on release');
  }
  await touch.close();

  await page.setViewportSize({width:390,height:844});
  await page.goto(inventory+'#Field');
  const states=page.getByRole('combobox',{name:'States'});
  await validitySwitch('Invalid').check();
  await states.selectOption({label:'Busy'});
  const mobile=grid.getByRole('textbox',{name:'Username'});
  await mobile.and(grid.locator('[aria-invalid=true]')).waitFor({timeout:3000});
  await states.selectOption({label:'Rest'});
  await validitySwitch('Off').check();
  await mobile.and(grid.locator(':not([aria-invalid])')).waitFor({timeout:3000});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
  assert.ok(await grid.evaluate(el=>el.scrollWidth <= el.ownerDocument.documentElement.clientWidth));
  for(const [name,selector] of samples){
    await pick(name);
    await grid.locator(selector).waitFor();
    await checkPadding(fieldRow,name);
  }
  await pick('Picker');
  await checkPadding(grid.locator('[data-field-picker]'),'Picker');
  await specimen.scrollIntoViewIfNeeded();
  await grid.getByRole('button',{name:'Playback quality',exact:true}).click({timeout:3000});
  await grid.getByRole('button',{name:'High',exact:true}).click({timeout:3500});
  const mobileReset=grid.getByRole('button',{name:'Reset Playback quality to default',exact:true});
  await mobileReset.waitFor();
  assert.ok(await mobileReset.evaluate(el=>{
    const {left,right,top,bottom}=el.getBoundingClientRect();
    const glass=el.closest('.select-field').querySelector('[data-field-surface]').getBoundingClientRect();
    return left>=0&&right<=innerWidth+.5&&
      (top>=glass.bottom+2||left>=glass.right+2||right<=glass.left-2)&&bottom>top;
  }),'Narrow reset must stay outside glass and inside the viewport');
  await mobileReset.click();
  await pick('Toggle');
  await checkPadding(grid.locator('[data-field-toggle]'),'Toggle');
  await pick('Text');
  await page.emulateMedia({reducedMotion:'reduce'});
  await pick('Picker');
  const reducedPicker=grid.getByRole('button',{name:'Playback quality',exact:true});
  await reducedPicker.press('Enter');
  const reducedChoice=grid.getByRole('button',{name:'High',exact:true});
  await reducedChoice.waitFor();
  assert.deepEqual(await reducedChoice.evaluate(el=>[getComputedStyle(el).translate,getComputedStyle(el).animationName]),['none','none']);
  await reducedPicker.press('Escape');
  assert.equal(await grid.locator('.select-panel.closing').count(),0);
  await reducedChoice.waitFor({state:'detached'});
  await pick('Range');
  const reducedRange=grid.getByRole('slider',{name:'Vertical position'});
  await reducedRange.waitFor();
  const reducedTrack=grid.locator('.range-track');
  await grid.locator('[data-range-drag-target]').hover();
  assert.equal(await reducedTrack.evaluate(el=>getComputedStyle(el).transform),'none');
  const reducedBounds=await reducedTrack.boundingBox();
  await page.mouse.click(reducedBounds.x+reducedBounds.width*.3,reducedBounds.y+reducedBounds.height/2);
  assert.ok(Math.abs(Number(await reducedRange.inputValue())-30)<=1);
  assert.ok(await grid.locator('.range-fill').evaluate(el=>getComputedStyle(el).transitionDuration.split(',').every(duration=>parseFloat(duration)<.001)));
  await page.emulateMedia({reducedMotion:'no-preference'});
  await pick('Text');
  await page.getByLabel('Label text').fill('A very long username label with an icon');
  await validitySwitch('Info').check();
  await grid.getByRole('textbox',{name:'A very long username label with an icon'}).waitFor();
  assert.deepEqual(await fieldSpacing(),{caption:true,status:true});
  assert.equal(await page.locator('#compare iframe').count(),1);
  console.log(`Inventory: ${sampleIds.length} entries checked; mobile states and Old UI round trip passed`);
} finally { await browser.close(); }
