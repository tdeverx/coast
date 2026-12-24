import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import sharp from 'sharp';

const browser = await (process.env.BROWSER === 'webkit' ? webkit : chromium).launch({
  executablePath: process.env.BROWSER_EXECUTABLE
});
try {
  const page = await browser.newPage({viewport:{width:1400,height:900}});
  await page.goto('http://127.0.0.1:4359/docs/audits/2026-12-14-ui/index.html?view=inventory#Button');
  const picker = page.locator('#component-picker');
  assert.match(await picker.locator('option[value=Button]').textContent(), / · Approved$/);
  assert.equal(await picker.locator('option:is([value=Icon],[value=Brand],[value=TextLink],[value=Heading])').count(),0);
  assert.equal(await picker.locator('option[value=Label]').textContent(),'Label · Approved');
  const frame = page.frameLocator('#compare iframe');
  const actions = frame.locator('[data-owned-button]');
  const first = actions.first();
  const sizes = () => actions.evaluateAll(elements => elements.map(el => [el.offsetWidth, el.offsetHeight]));
  await first.waitFor();
  const rest = await sizes();
  assert.equal(rest.length, 10);
  const iconSizes = await frame.locator('[data-owned-button][data-glyph]').evaluateAll(els => els.map(el => {
    const svg = el.querySelector('svg:not(.shimmer-definition)');
    const style = getComputedStyle(svg);
    return [Number.parseFloat(style.width),el.offsetHeight,svg.getAttribute('data-icon-size')];
  }));
  assert.deepEqual(iconSizes,[[14,28,'badge'],[16,32,'small'],[18,40,'regular'],[28,58,'large']]);
  const contentsGaps = await frame.locator('[data-owned-button] [data-label-content=both]').evaluateAll(els=>els.map(el=>getComputedStyle(el).columnGap));
  assert.deepEqual(contentsGaps,['3px','4px','5px']);
  const inkOpacity = () => first.evaluate(el=>Number(getComputedStyle(el).getPropertyValue('--button-ink-opacity')));
  assert.equal(await inkOpacity(),.7);
  assert.equal(await first.locator('.content-shimmer-ink').evaluate(el=>Number(getComputedStyle(el).opacity)),.7);
  const state = name => page.getByRole('button',{name,exact:true}).click();
  const hoverStart = await first.evaluate(el=>new Promise(resolve=>{
    const ink = el.querySelector('.content-shimmer-ink');
    el.dispatchEvent(new PointerEvent('pointerenter',{pointerType:'mouse'}));
    requestAnimationFrame(()=>{
      const style=getComputedStyle(ink);
      resolve({ same:ink===el.querySelector('.content-shimmer-ink'), filtered:style.filter!=='none', opacity:Number(style.opacity) });
      el.dispatchEvent(new PointerEvent('pointerleave',{pointerType:'mouse'}));
    });
  }));
  assert.ok(hoverStart.same && (hoverStart.filtered || hoverStart.opacity <= .8),'Unfiltered first hover frame must not flash at full opacity');
  async function tintAlpha(name, expected) {
    await state(name);
    return expectTint(expected);
  }
  async function expectTint(expected) {
    const paint = first.locator('.glass-button-content');
    await paint.evaluate((el, alpha) => new Promise((resolve, reject) => {
      const start = performance.now();
      function check() {
        const color = getComputedStyle(el, '::before').backgroundColor;
        const actual = Number(color.match(/(?:[/,]\s*)([\d.]+)\)$/)?.[1]);
        if (Math.abs(actual - alpha) < .0001) resolve();
        else if (performance.now() - start > 1200) reject(Error('Unexpected tint: '+color));
        else requestAnimationFrame(check);
      }
      check();
    }),expected);
  }
  await tintAlpha('Hover', .05);
  assert.equal(await inkOpacity(),.8);
  const hoverSweep = first.locator('.shimmer-definition animate');
  await first.locator('.content-shimmer-ink.sweeping').waitFor({timeout:3000});
  assert.equal(await hoverSweep.getAttribute('repeatCount'),'indefinite');
  const flood = () => first.locator('.shimmer-definition').evaluate(el=>[...el.querySelectorAll('feFlood')].map(node=>Number(getComputedStyle(node).floodOpacity)));
  assert.deepEqual(await flood(),[.8,.2]);
  const sweepTiming = locator => locator.evaluate(el=>['begin','dur','keyTimes','keySplines'].map(key=>el.getAttribute(key)));
  const hoverTiming = await sweepTiming(hoverSweep);
  assert.ok(parseFloat(hoverTiming[0]) < 0);
  const parkedTime = async locator=>1.95 + parseFloat(await locator.getAttribute('begin'));
  assert.deepEqual(await sizes(),rest);
  const hoverSvg = first.locator('.shimmer-definition');
  const hoverInk = first.locator('.content-shimmer-ink');
  async function hoverPixels(time) {
    await hoverSvg.evaluate((el,t) => { el.pauseAnimations(); el.setCurrentTime(t); },time);
    return sharp(await hoverInk.screenshot()).removeAlpha().raw().toBuffer();
  }
  const startingPixels = await hoverPixels(0);
  const parkedPixels = await hoverPixels(await parkedTime(hoverSweep));
  assert.ok(startingPixels.some((value,i) => value > parkedPixels[i]+10),'Soft shimmer must be visible at the start');
  const movingPixels=await hoverPixels(.075);
  assert.ok(startingPixels.some((value,i)=>Math.abs(value-movingPixels[i])>3),'The highlight must move in its first frames');
  await tintAlpha('Pressed', .15);
  await first.locator('.content-shimmer-ink:not(.sweeping)').waitFor({timeout:3000});
  assert.equal(await inkOpacity(),.6);
  await first.locator('.button-ink').evaluate(el => new Promise((resolve, reject) => {
    const start = performance.now();
    function check() {
      if (getComputedStyle(el).filter === 'blur(1.25px)' && Math.abs(Number(getComputedStyle(el.querySelector('.content-shimmer-ink')).opacity)-.6)<.002) resolve();
      else if (performance.now() - start > 1000) reject(Error('No pressed ink treatment'));
      else requestAnimationFrame(check);
    }
    check();
  }));
  const glassSwitch = page.getByRole('switch',{name:'Glass finish'});
  await glassSwitch.click();
  await first.and(frame.locator('[data-finish=clear]')).waitFor();
  const clearInk = await first.evaluate(el=>new Promise((resolve,reject)=>{
    const start=performance.now();
    function check(){
      const surface=getComputedStyle(el);
      const ink=getComputedStyle(el.querySelector('.button-ink'));
      if(surface.backgroundColor==='rgba(0, 0, 0, 0)' && ink.filter==='blur(1.25px)') resolve(Number(surface.getPropertyValue('--button-ink-opacity')));
      else if(performance.now()-start > 1000) reject(Error('Clear press should blur ink without adding a surface tint'));
      else requestAnimationFrame(check);
    }
    check();
  }));
  assert.equal(clearInk,.6);
  await glassSwitch.click();
  await first.and(frame.locator('[data-finish=glass]')).waitFor();
  await state('Focus');
  assert.equal(await inkOpacity(),.8);
  await state('Busy');
  const ink = first.locator('.content-shimmer-ink');
  const svg = first.locator('.shimmer-definition');
  const sweep = svg.locator('animate');
  await first.locator('.content-shimmer-ink.sweeping').waitFor({timeout:3000});
  assert.equal(await sweep.getAttribute('dur'), '2s');
  assert.deepEqual(await flood(),[.4,.2]);
  assert.deepEqual((await sweepTiming(sweep)).slice(1),hoverTiming.slice(1));
  await frame.locator('.content-shimmer feImage').last().waitFor({state:'attached'});
  const bands = await actions.evaluateAll(els => els.map(el =>
    Number(el.querySelector('feImage')?.getAttribute('width')) * el.querySelector('.content-shimmer-ink').clientWidth));
  assert.ok(bands.every(value => Math.abs(value - 64) < .1), 'Shimmer width should not scale with the label');
  const strips = await actions.evaluateAll(els=>els.map(el=>el.querySelector('feImage')?.getAttribute('href')));
  assert.equal(new Set(strips).size,1,'All button sizes should reuse one decoded strip');
  assert.deepEqual(await sizes(), rest);
  assert.equal(await actions.evaluateAll(els => els.every(el => el.disabled && el.getAttribute('aria-busy')==='true')),true);
  async function pixels(time) {
    await svg.evaluate((el,t) => { el.pauseAnimations(); el.setCurrentTime(t); },time);
    return sharp(await ink.screenshot()).removeAlpha().raw().toBuffer();
  }
  // Assert the sweep actually changes painted ink, not just its SVG attributes.
  const restInk = await pixels(await parkedTime(sweep));
  const sweptInk = await pixels(0);
  assert.ok(sweptInk.some((value,i) => value > restInk[i]+15), 'No visible shimmer');
  await page.getByRole('switch',{name:'Circle icon buttons'}).click();
  const circles = await frame.locator('[data-owned-button][data-glyph]').evaluateAll(els => els.map(el => [el.offsetWidth,el.offsetHeight]));
  assert.equal(circles.length,4);
  assert.ok(circles.every(([width,height]) => width===height));
  const badges = frame.locator('[data-owned-button][data-action=badge]');
  assert.equal(await badges.count(), 3);
  await page.getByRole('switch',{name:'Glass finish'}).click();
  await frame.locator('[data-owned-button][data-finish=clear]').last().waitFor();
  assert.equal(await actions.evaluateAll(els => els.every(el => el.dataset.finish==='clear' && !el.classList.contains('glass'))),true);
  await page.getByRole('switch',{name:'Glass finish'}).click();
  await frame.locator('[data-owned-button][data-finish=glass]').last().waitFor();
  assert.equal(await badges.evaluateAll(els => els.every(el => el.dataset.finish==='glass' && el.classList.contains('glass'))),true);
  await page.getByRole('switch',{name:'Interaction feedback'}).click();
  await state('Rest');
  const play = frame.getByRole('button',{name:'Play',exact:true}).nth(1);
  assert.equal(await play.getAttribute('aria-pressed'),null);
  assert.equal(await page.getByRole('button',{name:'Toggled off',exact:true}).count(),0);
  assert.equal(await page.getByRole('button',{name:'Expanded',exact:true}).count(),0);
  await tintAlpha('Active',.05);
  const toggleSweep = first.locator('.shimmer-definition animate');
  await first.locator('.content-shimmer-ink.sweeping').waitFor({timeout:3000});
  assert.equal(await toggleSweep.getAttribute('repeatCount'),'indefinite');
  assert.deepEqual((await sweepTiming(toggleSweep)).slice(1),hoverTiming.slice(1));
  await play.locator('.coast-icon-filled').waitFor();
  const activePlayGlyph = await play.locator('svg:not(.shimmer-definition)').evaluate(el=>el.innerHTML);
  assert.equal(await inkOpacity(),.8);
  assert.equal(await actions.evaluateAll(els => els.every(el => el.getAttribute('aria-pressed')==='true' && getComputedStyle(el).transform==='none')),true);
  await page.getByRole('switch',{name:'Interaction feedback'}).click();
  await first.hover();
  await expectTint(.10);
  await page.mouse.down();
  await expectTint(.15);
  await page.mouse.move(0,0);
  await page.mouse.up();
  await expectTint(.05);
  await page.getByRole('switch',{name:'Interaction feedback'}).click();
  await page.getByRole('switch',{name:'Destructive intent'}).click();
  await frame.locator('[data-owned-button].control-danger[aria-pressed=true]').last().waitFor();
  assert.equal(await play.getAttribute('aria-label'),'Play');
  await first.locator('.glass-button-content').evaluate(el=>new Promise((resolve,reject)=>{
    const start=performance.now();
    function check(){
      const tint=getComputedStyle(el,'::before').backgroundColor;
      const channels=tint.match(/^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+) \/ ([\d.]+)\)$/)?.slice(1).map(Number);
      if(channels && channels[0]>.99 && channels[1]<.73 && Math.abs(channels[3]-.05)<.001) resolve();
      else if(performance.now()-start>1200) reject(Error('Expected held destructive tint, got '+tint));
      else requestAnimationFrame(check);
    }
    check();
  }));
  await page.getByRole('switch',{name:'Destructive intent'}).click();
  await page.getByRole('switch',{name:'Glass finish'}).click();
  await frame.locator('[data-owned-button][data-finish=clear][aria-pressed=true]').last().waitFor();
  assert.notEqual(await first.evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)');
  const feedbackSwitch=page.getByRole('switch',{name:'Interaction feedback'});
  await feedbackSwitch.click();
  await first.hover();
  await page.waitForTimeout(350);
  const clearActiveHover=await first.evaluate(el=>getComputedStyle(el).backgroundColor);
  assert.match(clearActiveHover,/\/ 0\.1\)/);
  await page.mouse.down();
  await page.waitForTimeout(350);
  assert.equal(await first.evaluate(el=>getComputedStyle(el).backgroundColor),clearActiveHover);
  await page.mouse.move(0,0);
  await page.mouse.up();
  await feedbackSwitch.click();
  const contents = () => actions.evaluateAll(els => els.map(el => [el.textContent,el.getAttribute('aria-label'),el.querySelector('svg:not(.shimmer-definition)')?.innerHTML]));
  const optionsBefore = await contents();
  await page.getByRole('switch',{name:'Destructive intent'}).click();
  await frame.locator('[data-owned-button][aria-pressed=true].control-danger').last().waitFor();
  assert.deepEqual(await contents(),optionsBefore);
  assert.equal(await actions.evaluateAll(els => els.every(el => el.classList.contains('control-danger') && el.getAttribute('aria-pressed')==='true')),true);
  assert.equal(await first.evaluate(el => getComputedStyle(el).color),'rgb(255, 98, 110)');
  await page.getByRole('switch',{name:'Glass finish'}).click();
  await page.getByRole('switch',{name:'Interaction feedback'}).click();
  await tintAlpha('Hover',.05);
  const hoverTint = await first.locator('.glass-button-content').evaluate(el=>getComputedStyle(el,'::before').backgroundColor);
  assert.doesNotMatch(hoverTint,/srgb 1 1 1|255, 255, 255/);
  await tintAlpha('Pressed',.15);
  const pressTint = await first.locator('.glass-button-content').evaluate(el=>getComputedStyle(el,'::before').backgroundColor);
  assert.doesNotMatch(pressTint,/srgb 1 1 1|255, 255, 255/);
  await state('Disabled');
  await frame.locator('[data-owned-button]:disabled.control-danger').last().waitFor();
  assert.equal(await inkOpacity(),.4);
  await state('Static');
  await frame.locator('span[data-owned-button][data-static]').last().waitFor({timeout:3000});
  assert.ok(await actions.evaluateAll(els => els.every(el => el.tabIndex < 0 && !el.hasAttribute('aria-pressed') && !el.hasAttribute('aria-expanded'))));
  await page.emulateMedia({reducedMotion:'reduce'});
  await state('Busy');
  await frame.locator('[data-owned-button]:disabled[aria-busy=true]').last().waitFor({timeout:3000});
  assert.equal(await frame.locator('[data-owned-button] .shimmer-definition').count(),0);
  await page.goto('http://127.0.0.1:4359/sample.html?after&id=buttons&state=12');
  const playback = page.getByRole('button',{name:'Playback'});
  await playback.waitFor();
  assert.equal(await playback.getAttribute('aria-pressed'),'true');
  const svgIcon = await playback.locator('svg:not(.shimmer-definition)').evaluate(el=>el.innerHTML);
  assert.notEqual(svgIcon,activePlayGlyph);
  const pause = page.getByRole('button',{name:'Pause',exact:true});
  assert.equal(await pause.getAttribute('aria-pressed'),null);
  assert.notEqual(await pause.getAttribute('data-button-active'),null);
  const saving = page.getByRole('button',{name:'Saving',exact:true});
  assert.equal(await saving.count(),2);
  assert.ok(await saving.evaluateAll(els=>els.every(el=>el.disabled && el.getAttribute('aria-busy')==='true')));
  const savingPaths = await saving.evaluateAll(els=>els.map(el=>el.querySelector('svg:not(.shimmer-definition) path').getAttribute('d')));
  assert.equal(savingPaths[0],savingPaths[1]);
  await pause.click();
  await page.getByRole('button',{name:'Play',exact:true}).waitFor();
  await page.getByRole('button',{name:'Play',exact:true}).click();
  const disclosure = page.getByRole('button',{name:'Options'});
  assert.equal(await disclosure.getAttribute('aria-expanded'),'true');
  assert.equal(await disclosure.getAttribute('aria-pressed'),null);
  assert.equal(await disclosure.getAttribute('aria-controls'),'button-check-disclosure');
  await disclosure.click();
  assert.equal(await disclosure.getAttribute('aria-expanded'),'false');
  await page.emulateMedia({reducedMotion:'no-preference'});
  const root='http://127.0.0.1:4359/docs/audits/2026-12-14-ui/';
  await page.goto(root+'index.html?view=inventory#Icon');
  assert.equal(new URL(page.url()).hash,'#Label');
  const labelFrame=page.frameLocator('#compare iframe');
  const labelGrid=labelFrame.getByRole('table',{name:'Label sizes and content'});
  await labelGrid.waitFor({timeout:5000});
  for(const [scale,size,stroke,gap,font,weight] of [
    ['badge',14,3,4,11,700],['small',16,2.7,5,11.5,750],
    ['regular',18,2.7,6,12,800],['large',28,2.5,6,14,850],['heading',28,2.5,8,20,800]
  ]) {
    const row=labelGrid.locator('[data-label-row='+scale+']');
    const alone=row.locator('[data-label-content=icon] svg[data-icon-size]');
    await alone.locator('path').first().waitFor();
    assert.deepEqual(await alone.evaluate(el=>[parseFloat(getComputedStyle(el).width),parseFloat(getComputedStyle(el.querySelector('path')).strokeWidth)]),[size,stroke]);
    const text=row.locator('[data-label-content=both]');
    const measured=await text.evaluate(el=>[parseFloat(getComputedStyle(el).columnGap),
      parseFloat(getComputedStyle(el.querySelector('[data-label-text]')).fontSize),
      parseFloat(getComputedStyle(el.querySelector('[data-label-text]')).fontWeight)]);
    assert.deepEqual(measured,[gap,font,weight]);
  }
  for(const [index, expected] of [[0,['badge',14,3,4]],[1,['small',16,2.7,5]],[2,['regular',18,2.7,6]],[3,['large',28,2.5,6]]]) {
    await page.goto('http://127.0.0.1:4359/sample.html?after&id=icons&state='+index);
    const sample=page.locator('.icon-scale-sample');
    const outline=sample.locator('svg').first();
    await outline.locator('path').first().waitFor();
    const measured=await outline.evaluate(el=>[el.getAttribute('data-icon-size'),
      parseFloat(getComputedStyle(el).width),parseFloat(getComputedStyle(el.querySelector('path')).strokeWidth),
      parseFloat(getComputedStyle(el.parentElement).columnGap)]);
    assert.deepEqual(measured,expected);
    assert.equal(await sample.locator('.coast-icon-filled').count(),1);
  }
  await page.goto(root+'migrations.html#Brand');
  assert.equal(await page.locator('#Brand').locator('summary').textContent(),'Brand');
  assert.match(await page.locator('#Brand').locator('.migration-specimen iframe').getAttribute('src'),/reference=Brand/);
  assert.equal(await page.locator('#merge .migration-destination:has(#Brand) .destination-heading').getByRole('link').getAttribute('href'), 'index.html?view=inventory#Label');
  await page.goto('http://127.0.0.1:4359/sample.html?after&id=library&design=Brand&state=0');
  await page.locator('[data-label-content=both] .coast-mark').waitFor({timeout:5000});
  assert.equal(await page.locator('[data-label-text]').first().textContent(),'Coast');
  await page.goto('http://127.0.0.1:4359/sample.html?after&id=library&design=TextLink&state=1');
  const external=page.locator('a[href="https://example.org"]');
  await external.and(page.locator('[data-label-content=both]')).waitFor({timeout:5000});
  assert.equal(await external.getAttribute('target'),'_blank');
  assert.equal(await external.getAttribute('rel'),'noreferrer');
  await page.goto(root+'index.html?view=inventory#Heading');
  assert.equal(new URL(page.url()).hash,'#Label');
  await labelFrame.getByRole('heading',{name:'Heading',exact:true}).first().waitFor({timeout:5000});
  await page.goto(root+'migrations.html#Heading');
  const headingVariants=page.locator('#Heading').getByRole('combobox');
  await headingVariants.waitFor();
  assert.deepEqual(await headingVariants.locator('option').allTextContents(),['Row','Page','Title']);
  await headingVariants.selectOption({label:'Page'});
  assert.match(await page.locator('#Heading iframe').getAttribute('src'),/design=Heading/);
  await page.goto('http://127.0.0.1:4359/sample.html?after&id=library&design=Heading&state=1');
  await page.locator(':is(h1,h2,h3) [data-label-size=heading]').first().waitFor({timeout:5000});
  await page.goto('http://127.0.0.1:4359/sample.html?after&id=library&reference=Heading');
  const migratedHeadingLink=page.getByRole('heading',{name:'View all Row heading'}).getByRole('link',{name:'View all Row heading'});
  await migratedHeadingLink.waitFor({timeout:5000});
  assert.equal(await migratedHeadingLink.getAttribute('data-detail-section'),'');
  assert.equal(await migratedHeadingLink.getAttribute('data-label-size'),'heading');
  await page.goto('http://127.0.0.1:4359/sample.html?id=library&reference=Heading');
  const originalHeadingLink=page.getByRole('link',{name:'View all Row heading'});
  await originalHeadingLink.waitFor({timeout:5000});
  assert.equal(await originalHeadingLink.getAttribute('data-label-size'),null);
  assert.equal(await originalHeadingLink.getAttribute('data-detail-section'),'');

  await page.goto(root+'index.html?view=inventory#Label');
  await labelGrid.waitFor();
  const paneFrame=page.locator('#compare iframe');
  assert.equal(await paneFrame.count(),1);
  const frameHandle=await paneFrame.elementHandle();
  const outlineRows=labelGrid.locator('[data-label-row]');
  const rowBounds=()=>outlineRows.evaluateAll(els=>els.map(el=>[el.offsetWidth,el.offsetHeight]));
  const plainBounds=await rowBounds();
  const [{x:controlsX},{x:previewX,width:previewWidth}]=await Promise.all([
    page.locator('.review-controls').boundingBox(),page.locator('#viewer').boundingBox()
  ]);
  assert.ok(controlsX>=previewX+previewWidth,'Label controls should sit right of the desktop preview');
  const mode=page.getByRole('group',{name:'Label mode'});
  const placement=page.getByRole('group',{name:'Icon placement'});
  const spacing=page.getByRole('group',{name:'Icon–text spacing'});
  const measuredGaps=()=>labelGrid.locator('[data-label-content=both]').evaluateAll(els=>els.map(el=>parseFloat(getComputedStyle(el).columnGap)));
  for(const [name,gaps] of [['Button',[3,4,5,5,7]],['Field',[7,8,9,9,11]],['Default',[4,5,6,6,8]]]){
    await spacing.getByRole('button',{name,exact:true}).click();
    assert.deepEqual(await measuredGaps(),gaps);
  }
  assert.equal(await paneFrame.elementHandle().then(el=>el.evaluate((node,original)=>node===original,frameHandle)),true);
  const firstGlyphOrder=()=>labelGrid.locator('[data-label-content=both]').first().evaluate(el=>el.querySelector('.content-shimmer-ink')?.firstElementChild?.matches('[data-label-text]')?'trailing':'leading');
  assert.equal(await firstGlyphOrder(),'leading');
  await placement.getByRole('button',{name:'Trailing',exact:true}).click();
  await labelGrid.locator('[data-label-content=both] .content-shimmer-ink > [data-label-text]:first-child').first().waitFor();
  assert.equal(await firstGlyphOrder(),'trailing');
  const headingFits=()=>labelGrid.locator('tr[data-label-row=heading] span[data-label-content=both]').evaluate(el=>{
    const text=el.querySelector('[data-label-text]');
    const range=el.ownerDocument.createRange();
    range.selectNodeContents(text);
    const drawnText=range.getBoundingClientRect();
    const svg=el.querySelector('svg[data-icon-size]').getBoundingClientRect();
    return drawnText.right<=svg.left && svg.right<=el.closest('td').getBoundingClientRect().right &&
      svg.right<=el.ownerDocument.documentElement.clientWidth;
  });
  assert.equal(await headingFits(),true,'Heading text must not overlap its trailing icon on desktop');
  const headingPair=labelGrid.locator('tr[data-label-row=heading] span[data-label-content=both]');
  const constrained=await headingPair.evaluate(el=>{
    el.style.maxInlineSize='84px';
    try {
      const text=el.querySelector('[data-label-text]');
      const icon=el.querySelector('svg[data-icon-size]').getBoundingClientRect();
      return [getComputedStyle(text).textOverflow,text.scrollWidth>text.clientWidth,
        icon.width,icon.right<=el.getBoundingClientRect().right+.05,text.textContent];
    } finally { el.style.removeProperty('max-inline-size'); }
  });
  assert.deepEqual(constrained,['ellipsis',true,28,true,'Heading']);
  const dangerInk=page.getByRole('switch',{name:'Danger ink',exact:true});
  assert.deepEqual(await labelGrid.locator('.content-shimmer-ink').evaluateAll(els=>[...new Set(els.map(el=>getComputedStyle(el).opacity))]),['0.8']);
  const shimmer=page.getByRole('switch',{name:'Shimmer',exact:true});
  assert.equal(await shimmer.count(),0);
  await mode.getByRole('button',{name:'Link',exact:true}).click();
  assert.equal(await mode.getByRole('button',{name:'Link',exact:true}).getAttribute('aria-pressed'),'true');
  const headingLink=labelGrid.locator('h2 a[data-label-content=both]');
  await headingLink.waitFor();
  assert.equal(await headingLink.getAttribute('href'),'#label-preview');
  assert.equal(await headingLink.evaluate(el=>el.classList.contains('chevron-link')),true);
  const iconInk=()=>headingLink.evaluate(el=>Number(getComputedStyle(el.querySelector('.label-link-icon')).opacity)
    *Number(getComputedStyle(el.querySelector('.content-shimmer-ink')).opacity));
  assert.ok(Math.abs(await iconInk()-.4)<.001);
  assert.equal(await labelGrid.getByRole('columnheader',{name:'Text',exact:true}).count(),0);
  assert.equal(await placement.isVisible(),false);
  const gaps=await labelGrid.locator('a[data-label-content=both]').evaluateAll(els=>els.map(el=>getComputedStyle(el).columnGap));
  assert.deepEqual(gaps,['2px','2px','2px','2px','2px']);
  const linkMetrics=await labelGrid.locator('a[data-label-content=both]').evaluateAll(els=>els.map(el=>{
    const text=el.querySelector('[data-label-text]');
    const svg=el.querySelector('svg[data-icon-size]');
    const path=svg.querySelector('path');
    const x=path.getBBox().x-parseFloat(getComputedStyle(path).strokeWidth)/2;
    const paintedLeft=new DOMPoint(x,0).matrixTransform(path.getScreenCTM()).x;
    const width=svg.getBoundingClientRect().width;
    const paintedHeight=(path.getBBox().height+parseFloat(getComputedStyle(path).strokeWidth))*path.getScreenCTM().d;
    return [width,parseFloat(getComputedStyle(text).fontSize),paintedLeft-text.getBoundingClientRect().right,paintedHeight];
  }));
  assert.deepEqual(linkMetrics.at(-1).slice(0,2),[28,20]);
  const paintedRatio=linkMetrics.at(-1)[3]/20;
  assert.ok(linkMetrics.every(([,font,,paintedHeight])=>Math.abs(paintedHeight/font-paintedRatio)<.002),JSON.stringify(linkMetrics));
  const iconOnlyWidths=await labelGrid.locator('a[data-label-content=icon] svg[data-icon-size]')
    .evaluateAll(els=>els.map(el=>el.getBoundingClientRect().width));
  assert.deepEqual(iconOnlyWidths,[14,16,18,28,28]);
  assert.ok(linkMetrics.every(([, , visibleGap])=>Math.abs(visibleGap-4)<.08),JSON.stringify(linkMetrics));
  const chevrons=await labelGrid.locator('a[data-label-content=both] .label-link-icon svg')
    .evaluateAll(els=>els.map(el=>parseFloat(getComputedStyle(el.querySelector('path')).strokeWidth)));
  assert.deepEqual(chevrons,[3.5,3.5,3.5,3.5,2.5]);
  await headingLink.evaluate(el=>new Promise((resolve,reject)=>{
    const start=performance.now();
    function check(){
      if(el.style.getPropertyValue('--label-chevron-y'))resolve();
      else if(performance.now()-start>1500)reject(Error('Chevron alignment was not measured'));
      else requestAnimationFrame(check);
    }
    check();
  }));
  const alignments=await labelGrid.locator('a[data-label-content=both]').evaluateAll(els=>{
    const ctx=document.createElement('canvas').getContext('2d');
    return els.map(el=>{
      const label=el.querySelector('[data-label-text]');
      const baseline=label.querySelector('.label-baseline').getBoundingClientRect().top;
      const style=getComputedStyle(label);
      ctx.font=[style.fontStyle,style.fontWeight,style.fontSize,style.fontFamily].join(' ');
      const m=ctx.measureText(label.textContent);
      const target=baseline+(m.actualBoundingBoxDescent-m.actualBoundingBoxAscent)/2;
      const path=el.querySelector('.label-link-icon path');
      const point=new DOMPoint(15,12).matrixTransform(path.getScreenCTM());
      return Math.abs(target-point.y);
    });
  });
  assert.ok(alignments.every(value=>value<.08),JSON.stringify(alignments));
  await headingLink.locator('.label-link-icon:last-child').waitFor();
  assert.equal(await labelGrid.getByRole('link').count(),10);
  await dangerInk.check();
  await headingLink.and(labelFrame.locator('[data-label-tone=danger]')).waitFor();
  assert.equal(await labelGrid.locator('[data-label-tone=danger]').count(),10);
  await dangerInk.uncheck();
  await headingLink.and(labelFrame.locator(':not([data-label-tone])')).waitFor();
  await headingLink.focus();
  assert.equal(await headingLink.evaluate(el=>el === el.ownerDocument.activeElement),true);
  const restingInk=await headingLink.locator('.content-shimmer-ink').elementHandle();
  const linkFlood=()=>headingLink.locator('.shimmer-definition').evaluate(el=>
    [...el.querySelectorAll('feFlood')].map(node=>Number(getComputedStyle(node).floodOpacity)));
  const rowState=page.getByRole('group',{name:'States',exact:true});
  await headingLink.hover();
  await headingLink.locator('.content-shimmer-ink.sweeping').waitFor({timeout:3000});
  assert.deepEqual(await linkFlood(),[.8,.2]);
  assert.deepEqual(await headingLink.evaluate(el=>[
    getComputedStyle(el).backgroundColor, Number(getComputedStyle(el.querySelector('.label-link-icon')).opacity)
  ]),['rgba(0, 0, 0, 0)',1]);
  await rowState.getByRole('button',{name:'Pressed',exact:true}).click();
  await headingLink.locator('.content-shimmer-ink:not(.sweeping)').waitFor();
  assert.ok(Math.abs(await iconInk()-.6)<.001);
  await headingLink.locator('.content-shimmer').evaluate(el=>new Promise((resolve,reject)=>{
    const started=performance.now();
    function check(){
      if(getComputedStyle(el).filter==='blur(1.25px)')resolve();
      else if(performance.now()-started>1200)reject(Error('Pressed link did not use Button’s content blur'));
      else requestAnimationFrame(check);
    }
    check();
  }));
  await rowState.getByRole('button',{name:'Hover',exact:true}).click();
  await headingLink.locator('.content-shimmer-ink.sweeping').waitFor({timeout:3000});
  assert.deepEqual(await linkFlood(),[.8,.2]);
  assert.deepEqual(await rowBounds(),plainBounds);
  await rowState.getByRole('button',{name:'Rest',exact:true}).click();
  await headingLink.locator('.content-shimmer-ink:not(.sweeping)').waitFor();
  const headingTextBox=()=>headingLink.locator('[data-label-text]').evaluate(el=>{
    const {x,y,width,height}=el.getBoundingClientRect();return [x,y,width,height];
  });
  const textAtRest=await headingTextBox();
  await rowState.getByRole('button',{name:'Busy',exact:true}).click();
  await headingLink.locator('.label-link-icon').waitFor({state:'hidden'});
  assert.deepEqual(await headingTextBox(),textAtRest);
  assert.equal(await restingInk.evaluate(el=>el.isConnected&&el.classList.contains('sweeping')),true);
  assert.equal(await mode.getByRole('button',{name:'Link',exact:true}).getAttribute('aria-pressed'),'true');
  const rows=labelGrid.locator('tr[aria-busy=true]');
  await rows.first().locator('.content-shimmer-ink.sweeping').first().waitFor({timeout:3000});
  assert.equal(await rows.count(),5);
  assert.equal(await rows.getByRole('link').count(),10);
  assert.equal(await rows.locator('.content-shimmer').count(),10);
  assert.equal(await rows.first().locator('.shimmer-base-alpha').first().evaluate(el=>Number(getComputedStyle(el).floodOpacity)),.4);
  assert.equal(await rows.first().locator('.shimmer-colour').first().evaluate(el=>Number(getComputedStyle(el).floodOpacity)),.2);
  assert.equal(await rows.locator('[data-label-size][aria-busy]').count(),0);
  await mode.getByRole('button',{name:'Plain',exact:true}).click();
  await rows.first().locator('[data-label-content=text]').waitFor();
  assert.equal(await placement.isVisible(),true);
  assert.equal(await placement.getByRole('button',{name:'Trailing',exact:true}).getAttribute('aria-pressed'),'true');
  assert.equal(await rows.locator('.content-shimmer').count(),15);
  await mode.getByRole('button',{name:'Link',exact:true}).click();
  await rows.getByRole('link').first().waitFor();
  assert.deepEqual(await rowBounds(),plainBounds);
  assert.equal(await frameHandle.evaluate(el=>el===document.querySelector('#compare iframe')),true);
  await page.emulateMedia({ reducedMotion:'reduce' });
  const baseInk=rows.first().locator('.content-shimmer-ink:not(.sweeping)').first();
  await baseInk.waitFor({timeout:3000});
  await baseInk.evaluate(el=>new Promise((resolve,reject)=>{
    const started=performance.now();
    function check(){
      const style=getComputedStyle(el);
      if(Number(style.opacity)===.4 && style.filter==='none')resolve();
      else if(performance.now()-started>1200)reject(Error('Shimmer did not restore static 40% ink'));
      else requestAnimationFrame(check);
    }
    check();
  }));
  await page.emulateMedia({ reducedMotion:'no-preference',forcedColors:'active' });
  await baseInk.waitFor({timeout:3000});
  await rowState.getByRole('button',{name:'Rest',exact:true}).click();
  await rows.first().waitFor({state:'detached',timeout:3000});
  assert.equal(await labelGrid.getByRole('link').count(),10);
  assert.equal(await headingLink.locator('.content-shimmer-ink.sweeping').count(),0);
  await headingLink.locator('.label-link-icon').waitFor({state:'visible'});
  await page.setViewportSize({width:390,height:844});
  await mode.getByRole('button',{name:'Plain',exact:true}).click();
  await labelGrid.locator('tr[data-label-row=heading] span[data-label-content=both]').waitFor();
  assert.equal(await headingFits(),true,'Heading text must not overlap its trailing icon on mobile');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.ok(await labelGrid.evaluate(el=>el.scrollWidth<=el.ownerDocument.documentElement.clientWidth));
  console.log('Button and Label browser regression checks passed');
} finally {
  await browser.close();
}
