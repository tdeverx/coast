// Run alongside preview.mjs. The test never touches the user's saved review.
import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';

const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
try {
  const page = await browser.newPage({viewport:{width:520,height:560}});
  const errors = [];
  page.on('pageerror',error=>errors.push(error.message));
  async function sample(id, state, after=true) {
    await page.goto(`http://127.0.0.1:${Number(process.argv[2] ?? 4359)}/sample.html?id=${id}&state=${state}${after?'&after':''}`);
    await page.locator('body[data-mounted=true]').waitFor();
    await page.evaluate(async()=>{await document.fonts.ready; await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});
    if (!after) await expect(page.locator('link[href="/proposal.css"], [data-action], .pin-hover')).toHaveCount(0);
  }

  // The legacy form should only exist on the checked-in side.
  await sample('reading',0,false);
  await expect(page.locator('dialog select')).toBeVisible();
  await sample('reading',0);
  await expect(page.locator('dialog select')).toHaveCount(0);
  await expect(page.locator('dialog .credential-fields.glass label.menu-row[data-field]')).toHaveCount(2);
  await page.locator('dialog .current').click();
  await page.getByText('Completed',{exact:true}).click();
  await expect(page.locator('dialog .current')).toContainText('Completed');

  // Preserve the reference row geometry through the Field and Toggle merges.
  for (const state of [0,1,2]) {
    const rows = () => page.locator('label.menu-row').evaluateAll(labels=>labels.map(label=>[
      label.offsetHeight, label.querySelector('input').offsetWidth, getComputedStyle(label).paddingInlineStart
    ]));
    await sample('materials',state,false);
    // AccountFields animates validation in. Compare the settled rows.
    await page.evaluate(()=>Promise.allSettled(document.getAnimations()
      .filter(animation=>Number.isFinite(animation.effect.getComputedTiming().endTime))
      .map(animation=>animation.finished)));
    const baseline = await rows();
    assert.ok(baseline.length);
    await sample('materials',state);
    await expect.poll(rows).toEqual(baseline);
  }
  // Exercise the same route, editor and owner on each side. Test resolved CSS
  // because several app selectors override the width passed to Icon.
  for (const after of [false,true]) {
    await sample('onboarding',3,after);
    const action = page.locator('.auth-card [aria-label="Continue"]');
    await expect(action).toHaveCSS('font-size','12px');
    await expect(action).toHaveCSS('font-weight','800');
    await expect(action).toHaveCSS('line-height','19.2px');
    await expect(action.locator('svg').first()).toHaveCSS('width','16px');
    await sample('sidebars',0,after);
    await expect(page.locator('.browse-drawer .settings-page-controls')).toHaveCount(after?1:0);
    await sample('personalise',0,after);
    await expect(page.getByLabel('Show title and metadata',{exact:true})).not.toBeChecked();
    await expect(page.getByRole('button',{name:'Save',exact:true})).toBeEnabled();
    await sample('dialogs',1,after);
    await expect(page.locator('dialog[open]')).toContainText('Remove this entry?');
    await sample('menus',1,after);
    await page.locator(after?'button[aria-label="Weekend list actions"]':'button[aria-label^="Filters"]').first().click();
    await expect(page.getByRole('menuitem',{name:'Delete list',exact:true})).toBeVisible();
    await sample('badges',0,after);
    await page.locator('.card-metric').click();
    await expect(page.locator('[role=menu]').first()).toBeVisible();
  }
  // The shared spring must retain both the peak and rebound of the original badge.
  await sample('badges',0,false);
  const badgeTransition=()=>page.locator('.artwork-badge:has(.card-metric)').first().evaluate(el=>
    getComputedStyle(el).transition.replace('--card-glass-scale','transform'));
  // Sample the browser's actual easing at the turns and 8 ms to either side.
  const springSamples=()=>page.locator('.artwork-badge:has(.card-metric)').first().evaluate(el=>{
    const easing=getComputedStyle(el).transitionTimingFunction;
    const effect=new KeyframeEffect(null,[],{duration:320,easing,fill:'both'});
    const animation=new Animation(effect);
    return [.47,.81,1].map(turn=>{
      const at=offset=>{
        animation.currentTime=320*turn+offset;
        return effect.getComputedTiming().progress;
      };
      const value=at(0);
      return {value,step:Math.max(Math.abs(at(-8)-value),Math.abs(at(8)-value))};
    });
  });
  const original=await springSamples();
  await sample('badges',0);
  const badgeMotion=await badgeTransition();
  const proposedSpring=await springSamples();
  for(const [i,turn] of proposedSpring.entries()){
    assert.ok(Math.abs(turn.value-original[i].value)<.0001,'Keep badge travel at turn '+i);
    assert.ok(turn.step<original[i].step,'Ease through turn '+i);
  }
  assert.match(badgeMotion,/^transform 0\.32s linear\(/);
  await sample('buttons',0,false);
  await expect(page.locator('.matrix .button.segment, .matrix .button.hero')).toHaveCount(4);
  await sample('buttons',1,false);
  const play=page.getByRole('button',{name:'Play',exact:true});
  const highlight=button=>button.locator('.glass-button-content').evaluate(el=>{
    const style=getComputedStyle(el,'::before');
    return [style.backgroundColor,style.opacity];
  });
  await play.hover();
  await expect.poll(async()=>(await highlight(play))[1]).toEqual('1');
  assert.deepEqual(await highlight(play),['color(srgb 1 1 1 / 0.08)','1']);
  const tint='color(srgb 1 1 1 / 0.05)';
  const edges=button=>button.evaluate(el=>Array.from(
    getComputedStyle(el,'::before').boxShadow.matchAll(/\/ ([\d.]+)\)/g),match=>Number(match[1])
  ));
  const rest=[.3,.2,.8,.8];
  const lifted=[.4,.3,.9,.9];
  await sample('interactions',0);
  const segment=page.locator('[data-index="1"]').first();
  await segment.hover();
  await expect.poll(()=>segment.evaluate(el=>{
    const overlay=getComputedStyle(el,'::before');
    return [overlay.backgroundColor,overlay.opacity];
  })).toEqual([tint,'1']);
  await segment.click();
  await expect.poll(()=>segment.evaluate(el=>getComputedStyle(el,'::before').opacity)).toBe('0');
  const row=page.locator('.settings-switch').first();
  await row.hover();
  await expect(row).toHaveCSS('background-color',tint);
  await sample('buttons',9);
  const buttons = page.locator('.all-actions [data-action]');
  await expect(buttons).toHaveCount(12);
  for (const button of await buttons.all()) {
    await expect(button).toHaveCSS('font-weight','800');
    await expect(button).toHaveCSS('line-height','19.2px');
    const size = await button.getAttribute('data-action');
    const height = {badge:28,small:32,regular:40,large:58}[size];
    await expect(button).toHaveCSS('height',height+'px');
    if (await button.getAttribute('data-glyph')!==null) {
      await expect(button).toHaveCSS('width',(size==='large'?height:height+8)+'px');
      await expect(button).toHaveCSS('border-radius','999px');
    }
    const glyph = button.locator('svg').first();
    if (await glyph.count()) await expect(glyph).toHaveCSS('width',size==='large'?'28px':'16px');
    const fill = await button.evaluate(el=>getComputedStyle(el).backgroundColor);
    await button.hover();
    await expect(button).toHaveCSS('transform','matrix(1.08, 0, 0, 1.08, 0, 0)');
    await expect(button).toHaveCSS('background-color',fill);
    assert.ok((await button.evaluate(el=>getComputedStyle(el).transition)).includes(badgeMotion));
    if(await button.getAttribute('data-finish')==='glass'){
      assert.deepEqual(await highlight(button),[tint,'1']);
      assert.deepEqual(await edges(button),lifted);
    }
    else await expect(button.locator('.glass-button-content')).toHaveCount(0);
  }

  await page.mouse.move(1,1);
  const glassAction=page.locator('.all-actions [data-finish=glass]').first();
  await expect.poll(()=>edges(glassAction)).toEqual(rest);
  await page.keyboard.press('Tab');
  await glassAction.focus();
  await expect.poll(()=>edges(glassAction)).toEqual(lifted);
  await glassAction.evaluate(el=>el.blur());
  await expect.poll(()=>edges(glassAction)).toEqual(rest);

  // Reverse mid-flight between neighbours. Seek the actual CSS transitions so
  // the test doesn't depend on pointer speed or the display's refresh rate.
  const pair=await buttons.evaluateAll(nodes=>nodes.slice(0,2).map(node=>{
    const rect=node.getBoundingClientRect();
    return [rect.x+rect.width/2,rect.y+rect.height/2];
  }));
  const seekScale=(button,progress)=>button.evaluate((el,fraction)=>{
    const animation=el.getAnimations().find(a=>a.transitionProperty==='transform');
    animation.pause();
    animation.currentTime=animation.effect.getTiming().duration*fraction;
    return new DOMMatrixReadOnly(getComputedStyle(el).transform).a;
  },progress);
  const first=buttons.first();
  await page.mouse.move(...pair[0]);
  const partial=await seekScale(first,.2);
  await page.mouse.move(...pair[1]);
  await expect.poll(()=>first.evaluate(el=>el.getAnimations()
    .find(a=>a.transitionProperty==='transform')?.effect.getTiming().duration)).toBe(320);
  const start=await seekScale(first,0);
  assert.ok(start>1 && start<1.08 && Math.abs(partial-start)<.0001);
  assert.ok(await seekScale(first,.47)<1);
  assert.ok(await seekScale(first,.81)>1);
  await page.mouse.move(...pair[0]);
  await expect(first).toHaveCSS('transform','matrix(1.08, 0, 0, 1.08, 0, 0)');
  await page.mouse.move(1,1);
  await expect(first).toHaveCSS('transform','none');
  await expect(buttons.nth(1)).toHaveCSS('transform','none');

  await sample('badges',4);
  const badges = page.locator('.artwork-badge :is([data-action=badge],[data-badge])');
  await expect(badges).toHaveCount(3);
  await page.evaluate(()=>document.body.style.setProperty('--action-small','44px'));
  for (const badge of await badges.all()) await expect(badge).toHaveCSS('height','28px');
  const more = page.locator('.card-menu-pill').first();
  await expect(more).toHaveAttribute('data-action','badge');
  await expect(more).toHaveCSS('width','36px');
  await expect(more).toHaveCSS('height','28px');
  const art = page.locator('.art').first();
  // Computed transform alone misses extra scaling and drift from ancestors.
  const bounds=el=>el.evaluate(node=>{
    const r=node.getBoundingClientRect();
    return [r.width,r.height,r.x+r.width/2,r.y+r.height/2];
  });
  await page.mouse.move(1,1);
  const pills=await art.locator('[data-action]').all();
  assert.equal(pills.length,5);
  const initial=await Promise.all(pills.map(bounds));
  const [,,cx,cy]=await bounds(art);
  const checkOverlay=async (i,scale)=>{
    const [w,h,x,y]=initial[i];
    const expected=[w*scale,h*scale,cx+(x-cx)*1.02,cy+(y-cy)*1.02];
    const actual=await bounds(pills[i]);
    assert.ok(actual.every((n,j)=>Math.abs(n-expected[j])<.01),'Overlay geometry '+actual+' vs '+expected);
  };
  // Everything rides the card spring. A direct hover reaches the standalone
  // size and keeps the sampled glass cutout aligned with the control.
  await art.hover({position:{x:45,y:110}});
  await expect(art).toHaveCSS('transform','matrix(1.02, 0, 0, 1.02, 0, 0)');
  await expect(art).toHaveCSS('transition',badgeMotion.replace('transform','--surface-zoom'));
  for(const i of pills.keys())await checkOverlay(i,1.02);
  for(const [i,pill] of pills.entries()){
    await pill.hover();
    await expect.poll(()=>pill.evaluate(el=>parseFloat(getComputedStyle(el.closest('.artwork-badge,.sampled-primary,.sampled-menu'))
      .getPropertyValue('--card-glass-scale')))).toBeCloseTo(1.08/1.02,5);
    await checkOverlay(i,1.08);
    assert.deepEqual(await edges(pill),lifted);
  }
  await expect(art.locator('span.slot-badge[data-badge]')).toHaveCount(2);
  await more.click();
  await expect(page.getByRole('menu').first()).toBeVisible();

  await sample('badges',11);
  await expect(page.locator('a.friend-badge')).toHaveAttribute('href',/section=activity/);
  for(const badge of await page.locator('.artwork-badge [data-action]').all()){
    await expect(badge).toHaveCSS('height','28px');
  }

  await page.emulateMedia({reducedMotion:'reduce'});
  await sample('cards',0);
  await art.hover();
  await expect(art).toHaveCSS('transform','none');
  await page.emulateMedia({reducedMotion:'no-preference'});

  // Prove that nested actions read the same variable as the element gallery.
  for (const [id,state,selector] of [
    ['badges',0,'.card-metric'],['cards',1,'.play'],['feedback',0,'.toast-action'],
    ['player',0,'.transport-primary'],['fields',2,'.field-info'],['sidebars',1,'.settings-chrome-button'],
    ['reading',0,'button[type=submit]'],['personalise',0,'button[aria-label="Reset Show title and metadata to default"]']
  ]) {
    await sample(id,state);
    if (id==='cards') await page.locator('.art').first().hover();
    const button = page.locator(selector).first();
    await expect(button).toHaveAttribute('data-action',id==='badges'?'badge':/^(small|regular|large)$/);
    const renderedScale=()=>button.evaluate(el=>el.getBoundingClientRect().height/el.offsetHeight);
    await button.hover();
    await expect.poll(renderedScale).toBeCloseTo(1.08,4);
    await page.evaluate(()=>document.body.style.setProperty('--action-hover-scale','1.14'));
    await expect.poll(renderedScale).toBeCloseTo(1.14,4);
  }
  for(const state of [0,1,2]){
    await sample('dialogs',state);
    await expect(page.locator('dialog[open] .form-actions [data-action=small]')).toHaveCount(2);
    await expect(page.locator('dialog[open] .form-actions button').first()).toHaveAttribute('data-finish','clear');
  }
  await sample('feedback',1);
  await expect(page.locator('.notice-actions button').first()).toHaveAttribute('data-action','small');
  await sample('player',0);
  await expect(page.locator('.transport-primary svg').first()).toHaveCSS('width','16px');

  // The inspector must operate both live switches without changing Before's motion preference.
  await page.goto(`http://127.0.0.1:${Number(process.argv[2] ?? 4359)}/docs/audits/2026-12-14-ui/index.html#animations`);
  await page.locator('#choose-state').selectOption({label:'Switch'});
  await page.locator('#reduce').check();
  await page.locator('#play-motion').click();
  for(const side of ['before','after']){
    const frame=page.frameLocator('.'+side+' iframe');
    await expect(frame.locator('.toggle input')).not.toBeChecked();
    await expect(frame.locator('body[data-reduce]')).toHaveCount(side==='after'?1:0);
    if(side==='after')await expect(frame.locator('.track')).toHaveCSS('transition-duration','0s');
  }
  await page.locator('#reduce').uncheck();
  await page.locator('#slow').check();
  await page.locator('#choose-state').selectOption({label:'Drawer'});
  const replay=page.locator('#play-motion');
  await expect(replay).toBeEnabled();
  const proposed=page.frameLocator('.after iframe');
  await proposed.locator('.sidebar-content').evaluate(async node=>{
    await new Promise(requestAnimationFrame);
    await Promise.allSettled(node.ownerDocument.getAnimations().map(a=>a.finished));
  });
  await replay.click();
  await expect.poll(()=>proposed.locator('body').evaluate(el=>el.ownerDocument.getAnimations()
    .map(animation=>animation.effect.getTiming().duration))).toEqual(expect.arrayContaining([240,160]));
  for(const [id,role,use,expected] of [
    ['spacing','Panel','Chart',['16','12','0','18']],
    ['typography','Button & selection','Rating',['12px','800','19.2px','normal']],
    ['iconography','Chevron','Media card',['12px','Outline','2 units','—']],
    ['iconography','Badge','More',['16px','Outline','2 units','36×28']],
    ['iconography','Badge','Taste badge',['16px','Filled','2 units',/^\d+×28$/]]
  ]){
    await page.evaluate(id=>location.hash=id,id);
    await page.locator('#compare.'+id).waitFor();
    await page.locator('#choose-role').selectOption({label:await page.locator('#choose-role option').filter({hasText:role}).first().textContent()});
    await page.locator('#uses').getByText(use,{exact:true}).click();
    await page.locator('.after iframe').scrollIntoViewIfNeeded();
    await expect(page.locator('.after .measurement b')).toHaveText(expected);
    await expect(page.locator('.before .measurement b')).toHaveCount(4);
    if(role==='Chevron')await expect(page.locator('.before .measurement b').nth(2)).toHaveText('3.5 units');
  }
  // Every earlier comparison has exactly one destination, including old deep links.
  assert.deepEqual(await page.evaluate(()=>examples.filter(example=>
    [...designs,...usages].filter(item=>item.changes.includes(example)).length!==1).map(e=>e.id)),[]);
  await page.evaluate(()=>{
    localStorage.setItem(key,JSON.stringify({
      'design.Button':{vote:'Go',note:'Keep the pill'},
      'buttons+badges+feedback+player':{vote:'No go',note:'Check the badge height'},
      spacing:{vote:'Go'},'fields+switches+choices':{vote:'Go',note:'Keep field validation'},
      reading:{vote:'No go',note:'Reading note'}
    }));
  });
  await page.goto(page.url().split('#')[0]+'?view=proposals#badges');
  await expect(page.locator('#modes a')).toHaveCount(2);
  await expect(page.locator('#title')).toHaveText('Button');
  await expect(page.locator('#parts [aria-current=true]')).toHaveText('Badges');
  await expect(page.locator('#count')).toHaveText('4 of 46 reviewed');
  await expect(page.locator('#previous')).toContainText('Check the badge height');
  await expect(page.locator('#previous')).toContainText('Keep the pill');
  await expect(page.locator('#yes')).toHaveAttribute('aria-pressed','false');
  await page.locator('#note').fill('Shared note');
  await page.locator('#yes').click();
  await page.locator('#parts a[href="#Button"]').click();
  await page.reload();
  await expect(page.locator('#count')).toHaveText('5 of 46 reviewed');
  await expect(page.locator('#note')).toHaveValue('Shared note');
  await expect(page.locator('#yes')).toHaveAttribute('aria-pressed','true');
  await page.locator('#pending').click();
  await expect(page).toHaveURL(/#SegmentedControl$/);
  await page.evaluate(()=>location.hash='fields');
  await expect(page.locator('#title')).toHaveText('Field');
  await expect(page.locator('#yes')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#previous')).toContainText('Keep field validation');
  await page.evaluate(()=>location.hash='cards');
  await expect(page.locator('#decision-label')).toHaveText('Approve Media Card?');
  await page.locator('#choose-state').selectOption({label:'Badge layout'});
  await page.locator('.after iframe').scrollIntoViewIfNeeded();
  await expect(page.frameLocator('.after iframe').locator('.artwork-badge [data-action]')).toHaveCount(3);
  await page.locator('#no').click();
  await page.evaluate(()=>location.hash='buttons');
  await expect(page.locator('#title')).toHaveText('Button');
  await expect(page.locator('#yes')).toHaveAttribute('aria-pressed','true');

  // Changing the presentation should preserve each live document independently.
  await page.setViewportSize({width:1366,height:820});
  const beforeButtons=page.frameLocator('.before iframe').locator('.paired button');
  const afterButtons=page.frameLocator('.after iframe').locator('.paired button');
  await expect(beforeButtons).toHaveCount(7);
  await expect(afterButtons).toHaveCount(7);
  const actions=buttons=>buttons.evaluateAll(nodes=>nodes.map(el=>el.ariaLabel||el.innerText));
  assert.deepEqual(await actions(beforeButtons),await actions(afterButtons));
  await page.evaluate(()=>location.hash='fields');
  const input=page.frameLocator('.after iframe').locator('input').first();
  await page.locator('#compare.fields').waitFor();
  await input.fill('Review sample');
  await page.locator('#views [data-view=before]').click();
  await expect(page.locator('.after')).toBeHidden();
  await page.locator('#expand').click();
  await expect(page.locator('.decision')).toBeHidden();
  await page.locator('#views [data-view=after]').click();
  await expect(input).toHaveValue('Review sample');
  await input.press('Escape');
  await expect(page.locator('.decision')).toBeVisible();
  await page.locator('#views [data-view=both]').click();
  await expect(input).toHaveValue('Review sample');
  await expect(page.frameLocator('.before iframe').locator('input').first()).toHaveValue('morgan');
  await page.setViewportSize({width:520,height:560});

  // Each owner has one home. Retired names still find the interactive example.
  const owners=new Set();
  const sections=[
    [13,'Option picker','Progress Bar','Operation Progress'],
    [23,'Form Actions','Social Controls','Media Card'],
    [32,'Detail Overlay','Job Schedule','Jobs Settings']
  ];
  for(const [index,[count,kept,retired,destination]] of sections.entries()){
    await sample('reference',index);
    const items=page.locator('.item-list[aria-label="Browse items"] .menu-row-copy');
    await expect(items).toHaveCount(count);
    const labels=await items.allTextContents();
    assert.ok(labels.includes(kept) && !labels.includes(retired));
    labels.forEach(name=>owners.add(name));
    await page.locator('.search input').last().fill(retired);
    await expect(items).toHaveText([destination]);
    if(index===0){
      await items.click();
      await page.getByRole('button',{name:'Controls',exact:true}).last().click();
      await page.locator('button.current').filter({hasText:'Preview'}).first().click();
      await page.getByText(retired,{exact:true}).last().click();
      await expect(page.getByText('Progress Bar · unapproved',{exact:true})).toBeVisible();
      await page.getByRole('button',{name:'Canvas',exact:true}).last().click();
      await expect(page.locator('progress.passive')).toHaveAttribute('aria-valuetext','42%');
    }
  }
  assert.equal(owners.size,68);
  await page.goto(`http://127.0.0.1:${Number(process.argv[2] ?? 4359)}/docs/audits/2026-12-14-ui/index.html#reference`);
  await page.locator('#moves').click();
  await expect(page.locator('#matches')).toHaveText('32 matches');
  for(const [value,count] of [['Merge',2],['Local',14],['Example',16],['Keep',68]]){
    await page.locator('#placement').selectOption(value);
    await expect(page.locator('#matches')).toHaveText(count+' matches');
  }
  await page.locator('#close').click();

  // Approve a design once across its variants. Usage is read-only.
  const reviewUrl=page.url();
  await page.setViewportSize({width:1440,height:900});
  await page.locator('#modes [data-mode=inventory]').click();
  await expect(page.locator('#count')).toHaveText('6 of 46 reviewed');
  await expect(page.locator('#title')).toHaveText('Button');
  await page.locator('#states').getByText('Passive badge',{exact:true}).click();
  await expect(page.frameLocator('.after iframe').locator('[data-action=badge]')).toHaveCount(2);
  await page.locator('#yes').click();
  await page.locator('#note').fill('Include passive labels');
  await page.locator('#states').getByText('Icon only',{exact:true}).click();
  await expect(page.locator('#count')).toHaveText('6 of 46 reviewed');
  await page.locator('#modes [data-mode=usage]').click();
  await expect(page.locator('#yes')).toBeHidden();
  await expect(page.locator('#decisions')).toBeHidden();
  await page.locator('#modes [data-mode=inventory]').click();
  await expect(page.locator('#note')).toHaveValue('Include passive labels');
  await expect(page.locator('#yes')).toHaveAttribute('aria-pressed','true');
  await page.setViewportSize({width:520,height:560});
  await page.goto(reviewUrl);

  // Reuse the review's state list. Spacing, type, icon and motion inspectors point
  // into the same scenes. Perturb tokens to catch matching local literals.
  const scenes=await page.evaluate(()=>examples
    .filter(({id})=>!scales[id]&&id!=='animations')
    .flatMap(({id,states})=>states.map((_,i)=>[id,i])));
  for (const [id,state] of scenes) {
    await sample(id,state);
    const failures=await page.evaluate(()=>{
      const root=document.documentElement.style;
      root.setProperty('--card-hover-duration','379ms');
      root.setProperty('--media-surface-hover-scale','1.015');
      root.setProperty('--fast','133ms');
      root.setProperty('--icon-inline','17px');
      root.setProperty('--icon-primary','29px');
      const sizes={badge:31,small:35,regular:43,large:61};
      const style=document.body.style;
      for(const [key,value] of Object.entries(sizes))style.setProperty('--action-'+key,value+'px');
      style.setProperty('--action-label','700 13px/21px Inter');
      style.setProperty('--row-label','500 13px/21px Inter');
      const mismatches=[];
      const nodes=document.querySelectorAll('[data-action],[data-badge],.menu-row,.menu-row-note,.artwork-badge,.sampled-primary,.sampled-menu,.media-card .art,.detail-card,.review-card,.achievement-icon,.controls a.artwork,.toast-avatar .avatar');
      for(const el of nodes){
        if(!el.offsetHeight)continue;
        const css=getComputedStyle(el);
        const check=(ok,property)=>{if(!ok)mismatches.push([el.className,property])};
        if(el.matches('.menu-row,.menu-row-note')){
          check(css.fontSize==='13px'&&css.fontWeight==='500'&&css.lineHeight==='21px','row label');
          continue;
        }
        const [x,y]=css.transformOrigin.split(' ').map(parseFloat);
        check(Math.abs(2*x-el.offsetWidth)<1 && Math.abs(2*y-el.offsetHeight)<1,'centred hover');
        if(el.matches('.media-card .art,.detail-card,.review-card,.achievement-icon')){
          check(css.getPropertyValue('--media-card-hover-scale').trim()==='1.015','surface scale');
        }
        check(css.transitionDuration.includes('0.379s'),'spring');
        const size=el.dataset.action;
        if(!size)continue;
        check(css.fontSize==='13px'&&css.fontWeight==='700'&&css.lineHeight==='21px','action label');
        check(el.offsetHeight===sizes[size],'height');
        if(el.hasAttribute('data-glyph'))check(el.offsetWidth===sizes[size]+(size==='large'?0:8),'icon pill width');
        if(el.dataset.action)check(css.transitionDuration.includes('0.133s'),'feedback');
        for(const svg of el.querySelectorAll('svg:not(.shimmer-definition)')){
          check(getComputedStyle(svg).width===(size==='large'?'29px':'17px'),'glyph');
        }
      }
      // Change the scale after checking the nominal icon widths. The segment
      // inset itself drives those widths. Device-snapped menu insets round to 3.
      root.setProperty('--space-unit','2.6px');
      root.setProperty('--radius-pill','755px');
      root.setProperty('--radius-circle','47%');
      root.setProperty('--radius-small','9px');
      root.setProperty('--glass-surface-radius','26px');
      for(const a of document.getAnimations())if(a instanceof CSSTransition)a.finish();
      function geometry(selector,expected){
        for(const el of document.querySelectorAll(selector)){
          if(!el.offsetHeight)continue;
          const css=getComputedStyle(el);
          for(const [prop,value] of Object.entries(expected)){
            if(css[prop]!==value)mismatches.push([el.className,prop,css[prop],value]);
          }
        }
      }
      geometry('[data-action],[data-badge],.segmented-control,.segmented-control>[data-index],.toggle .track',{borderRadius:'755px'});
      geometry('[data-action],[data-badge],.media-card,.auth-actions,.settings-chrome,.editor-header,.toast-actions,.form-actions',{columnGap:'10.4px'});
      geometry('.segmented-control',{paddingTop:'5.2px'});
      geometry('.segmented-control>[data-index],[data-action=small]:not([data-glyph])',{paddingTop:'6.5px',paddingLeft:'15.6px'});
      geometry('[data-action=regular]:not([data-glyph])',{paddingLeft:'20.8px'});
      geometry('.menu-surface,.detail-card,.stat-strip,.toast.glass,dialog.glass',{borderRadius:'26px'});
      geometry('.menu-surface .menu-row',{borderRadius:'22px'});
      geometry('.detail-card,.stat-strip,.toast.glass',{paddingTop:'20.8px'});
      geometry('.detail-card,.access-form',{gap:'15.6px'});
      geometry('.settings-sections,.rail:not(.compact)',{columnGap:'26px'});
      geometry('.caption,.toast-copy,.menu-row-copy',{rowGap:'2.6px'});
      geometry('.rating-star,.chart-legend-row,.report-row',{borderRadius:'9px'});
      geometry('.media-card .art.circle',{borderRadius:'47%'});
      geometry('.media-card .art:not(.circle,.fullscreen-artwork)',{borderRadius:'21.8px'});
      return mismatches;
    });
    assert.deepEqual(failures,[],id+' state '+state+' has local overrides '+JSON.stringify(failures));
  }
  console.log('Shared token inheritance passed for '+scenes.length+' After scenes.');
  assert.deepEqual(errors,[]);
  console.log('Composition parity, spacing, type and icons, Before isolation, reference rows, reading picker and shared button feedback passed.');
} finally {
  await browser.close();
}
