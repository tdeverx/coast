import { chromium, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

// Deliberately targets an isolated local instance, never a real installation.
const origin = process.env.COAST_BROWSER_ORIGIN || 'http://127.0.0.1:5175';
if (origin !== 'http://127.0.0.1:5175')
  throw new Error('Run browser checks against the isolated localhost:5175 test instance.');
const output = process.env.COAST_BROWSER_EVIDENCE || '/tmp/coast-browser-evidence';
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
page.setDefaultTimeout(10_000);
const issues: { kind: string; message: string }[] = [];
page.on('pageerror', (error) => issues.push({ kind: 'pageerror', message: error.message }));
page.on('console', (message) => {
  if (message.type() === 'error' || message.type() === 'warning')
    issues.push({ kind: message.type(), message: message.text() });
});
const username = 'coast-browser-admin';
const password = 'Browser-local-passphrase-2026!';
const title = 'The Quiet Shore';
const listName = `Evening Stories ${Date.now().toString().slice(-5)}`;
let step = 'setup';
const checkPage = async () => {
  await expect(page.locator('h1')).toBeVisible();
  expect((await page.locator('body').innerText()).trim().length).toBeGreaterThan(40);
  await expect(page.locator('vite-error-overlay')).toHaveCount(0);
};
const screenshot = (name: string) =>
  page.screenshot({ path: `${output}/${name}.png`, fullPage: false, animations: 'disabled' });
const quickAccess = page.getByRole('dialog', { name: 'Quick access', exact: true });
const openQuickAccess = () => page.getByRole('link', { name: 'Quick access', exact: true }).click();
const openYourLists = () => page.goto(`${origin}/profile/${username}?section=lists`);
const checkSettingsBackdrop = async () => {
  const backdrop = page.locator('.sidebar-effect');
  await expect(backdrop.locator(':scope > :first-child > .blur-band')).toHaveCount(2);
  const tint = backdrop.locator(':scope > :last-child > .tint');
  await expect(tint).toHaveCount(1);
  await expect(tint).toHaveCSS('opacity', '0.9');
};

try {
  await page.goto(`${origin}/setup`);
  await checkPage();
  const isSetup = new URL(page.url()).pathname === '/setup';
  await screenshot(isSetup ? 'setup-desktop' : 'login-desktop');
  await page.getByLabel('Username', { exact: true }).fill(username);
  await page.locator('input[name="password"]').fill(password);
  if(isSetup){await page.locator('input[name="displayName"]').fill('Coast fixture');await page.locator('input[name="passwordConfirmation"]').fill(password);}
  await page
    .getByRole('button', { name: isSetup ? 'Create your Coast' : 'Continue', exact: true })
    .click();
  await expect(page).toHaveURL(/\/for-you$/);
  await checkPage();
  console.log('PASS setup / sign-in by pointer');

  step = 'main page handoff';
  const libraryLink = page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: 'Library' });
  const main = page.locator('#main-content');
  let releaseLibrary!: () => void;
  const libraryGate = new Promise<void>(resolve => { releaseLibrary = resolve; });
  const libraryData = '**/library/__data.json*';
  await page.route(libraryData, async route => {
    await libraryGate;
    await route.continue();
  });
  try {
    await libraryLink.click();
    await expect(libraryLink).toHaveAttribute('aria-current', 'page');
    await expect(main).toHaveAttribute('aria-busy', 'true');
    await expect(main).toHaveCSS('opacity', '1');
    await expect(page).toHaveTitle('For You · Coast');
  } finally {
    releaseLibrary();
  }
  await expect(page).toHaveTitle('Library · Coast');
  await expect(main).not.toHaveAttribute('aria-busy', 'true');
  await page.unroute(libraryData);
  console.log('PASS pending main navigation responds while the current page stays visible');

  step = 'reference preview ownership';
  await page.goto(origin + '/settings/developer');
  const referenceLink = page.getByRole('link', { name: 'UI reference', exact: true });
  const dock = page.locator('.sidebar-dialog[open] > .sidebar-preview');
  for (let visit = 0; visit < 2; visit++) {
    await referenceLink.click();
    await expect(dock.locator('.reference-stage .canvas-column')).toBeVisible();
    await expect(dock.locator('.reference-stage')).toHaveCount(1);
    await page.getByRole('link', { name: 'Back to developer tools' }).click();
    await expect(referenceLink).toBeVisible();
    await expect(dock.locator(':scope > *')).toHaveCount(0);
  }
  await page.keyboard.press('Escape');
  await expect(dock).toHaveCount(0);
  console.log('PASS reference preview cleanup on Back, reopen and dismiss');

  step = 'bookmarked reference item';
  await page.goto(origin + '/settings/ui-reference?section=charts&context=S&chart=14B');
  await expect(dock.locator('[data-chart-style="14B"]')).toBeVisible();
  const chosenStyle = page.getByRole('region', { name: 'Browse', exact: true }).locator('button[aria-pressed=true]');
  await expect.poll(() => chosenStyle.evaluate(node => {
    const list = node.closest('.editor-options-scroll')!.getBoundingClientRect();
    const row = node.getBoundingClientRect();
    return row.top >= list.top && row.bottom <= list.bottom + 1;
  })).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dock).toHaveCount(0);
  console.log('PASS bookmarked chart is visible in Browse');

  step = 'seasonal sidebar layers';
  await page.goto(origin + '/settings/seasonal-effects');
  await page.getByRole('switch', { name: 'Custom mix', exact: true }).check();
  const behindSidebar = page.getByRole('switch', { name: 'Keep effects behind sidebars', exact: true });
  await expect(behindSidebar).toBeChecked();
  const atmosphere = page.locator('[data-seasonal-stage] > .coast-seasonal-atmosphere');
  const backgroundAir = page.locator('body > .coast-seasonal-overlay');
  const rain = page.locator('dialog:modal .coast-seasonal-overlay canvas[data-layer="rain"]');
  await expect(atmosphere.locator('canvas[data-layer="atmosphere"]')).toBeAttached();
  await expect(backgroundAir.locator('canvas[data-layer="rain"]')).toBeVisible();
  await expect(rain).toHaveCount(0);
  await behindSidebar.uncheck();
  await expect(rain).toBeVisible();
  await expect(rain).toHaveCSS('pointer-events', 'none');
  const zIndex = (node: Element) => Number(getComputedStyle(node).zIndex);
  expect(await atmosphere.evaluate(zIndex)).toBeLessThan(await page.locator('.sidebar-effect').evaluate(zIndex));
  const preset = page.getByRole('button', { name: 'Preset', exact: true });
  await preset.click();
  await page.getByRole('button', { name: 'Bookshop after hours', exact: true }).click();
  await expect(preset).toContainText('Bookshop after hours');
  await preset.click();
  await page.getByRole('button', { name: 'Christmas', exact: true }).click();
  const pile = page.locator('.sidebar-dialog .settings-group canvas[data-seasonal-contact="buildup"]').first();
  await expect(pile).toBeAttached();
  // Sample in the same task as the scroll, before a renderer event or frame can catch up.
  const movement = await pile.evaluate(canvas => {
    const group = canvas.closest('.settings-group')!;
    let scroll = group.parentElement;
    while (scroll && !(scroll.scrollHeight > scroll.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(scroll).overflowY))) {
      scroll = scroll.parentElement;
    }
    if (!scroll) throw new Error('Seasonal settings scroller missing');
    const start = scroll.scrollTop;
    const top = group.getBoundingClientRect().top;
    const offset = canvas.getBoundingClientRect().top - top;
    scroll.scrollTop = start + (start > 40 ? -40 : 40);
    const moved = group.getBoundingClientRect().top;
    const drift = canvas.getBoundingClientRect().top - moved - offset;
    scroll.scrollTop = start;
    return { distance: Math.abs(moved - top), drift: Math.abs(drift) };
  });
  expect(movement.distance).toBeGreaterThan(30);
  expect(movement.drift).toBeLessThan(0.5);
  await behindSidebar.check();
  await expect(backgroundAir).toBeAttached();
  await expect(pile).toHaveCount(0);
  await page.getByRole('button', { name: 'Discard changes' }).click();
  await expect(atmosphere).toHaveCount(0);
  await expect(rain).toHaveCount(0);
  await page.keyboard.press('Escape');

  step = 'native title';
  await page.getByRole('link', { name: 'Library', exact: true }).click();
  await expect(page).toHaveURL(/\/library$/);
  await page.getByRole('button', { name: 'Add a title', exact: true }).click();
  const addDialog = page.getByRole('dialog');
  await expect(addDialog).toBeVisible();
  await addDialog.getByLabel('Title', { exact: true }).fill(title);
  await addDialog.getByLabel('Release year', { exact: false }).fill('2025');
  await addDialog.getByRole('button', { name: 'Add to watchlist', exact: true }).click();
  await expect(page).toHaveURL(/\/media\/[a-f0-9-]+$/);
  const mediaUrl = page.url();
  await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Remove from watchlist', exact: true })
  ).toBeVisible();
  console.log('PASS native title creation and watchlist');

  step = 'tracking and rating';
  await page.getByRole('button', { name: 'More options', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Mark watched', exact: true }).click();
  await expect(page.locator('dd').first()).toHaveText('Watched');
  await page.getByRole('combobox', { name: 'Your rating', exact: true }).selectOption('4.5');
  await expect(page.getByRole('combobox', { name: 'Your rating', exact: true })).toHaveValue('4.5');
  await page.getByRole('button', { name: 'Add to favourites', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Remove from favourites', exact: true })
  ).toBeVisible();
  await page.reload();
  await expect(page.locator('dd').first()).toHaveText('Watched');
  await expect(page.getByRole('combobox', { name: 'Your rating', exact: true })).toHaveValue('4.5');
  await screenshot('details-desktop');
  console.log('PASS watched/favourite/rating survive reload');

  step = 'ordered list';
  await openYourLists();
  await page.getByRole('button', { name: 'Create list', exact: true }).click();
  const createDialog = page.getByRole('dialog');
  await createDialog.getByLabel('List name', { exact: true }).fill(listName);
  await createDialog.getByRole('button', { name: 'Create list', exact: true }).click();
  await expect(createDialog).not.toBeVisible();
  await expect(page.getByRole('heading', { name: listName, exact: true })).toBeVisible();
  await page.goto(mediaUrl);
  await page.getByRole('button', { name: 'More options', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Add to a list', exact: true }).click();
  const listMenu = page.getByRole('menu', { name: 'Add to a list', exact: true });
  await listMenu.getByRole('menuitem', { name: listName, exact: true }).click();
  await expect(listMenu).not.toBeVisible();
  await openYourLists();
  await page
    .getByRole('navigation', { name: 'Your lists', exact: true })
    .getByText(listName, { exact: true })
    .click();
  await expect(page.locator(`a[href="${new URL(mediaUrl).pathname}"]`)).toBeVisible();
  console.log('PASS list creation and title membership');

  step = 'metadata overrides and locks';
  await page.goto(mediaUrl);
  await page.getByRole('button', { name: 'Title settings', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Your poster & title', exact: true }).click();
  let personalDialog = page.getByRole('dialog');
  await personalDialog.getByLabel('Preferred title', { exact: true }).fill('My Quiet Shore');
  await personalDialog.getByRole('button', { name: 'Save preferences', exact: true }).click();
  await expect(personalDialog).not.toBeVisible();
  await expect(page.getByRole('heading', { name: 'My Quiet Shore', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Title settings', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Edit shared metadata', exact: true }).click();
  const sharedDialog = page.getByRole('dialog');
  await sharedDialog
    .getByLabel('Preferred title', { exact: true })
    .fill('The Quiet Shore — Shared');
  await sharedDialog
    .getByLabel('Overview', { exact: true })
    .fill('A synthetic title used to verify Coast’s local tracking and presentation controls.');
  await sharedDialog.getByLabel('Lock title', { exact: true }).check();
  await sharedDialog.getByRole('button', { name: 'Save preferences', exact: true }).click();
  await expect(sharedDialog).not.toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'The Quiet Shore — Shared', exact: true })
  ).toBeVisible();
  await page.getByRole('button', { name: 'Title settings', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Your poster & title', exact: true }).click();
  personalDialog = page.getByRole('dialog');
  await expect(personalDialog.getByLabel('Preferred title', { exact: true })).toBeDisabled();
  await personalDialog.getByRole('button', { name: 'Save preferences', exact: true }).click();
  await expect(personalDialog).not.toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'The Quiet Shore — Shared', exact: true })
  ).toBeVisible();
  console.log('PASS administrator title lock overrides personal presentation');

  step = 'preferences';
  const settingsSidebar = page.getByRole('dialog', { name: 'Settings', exact: true });
  await page.goto(`${origin}/settings/appearance`);
  await expect(settingsSidebar).toBeVisible();
  await settingsSidebar.getByRole('button', { name: 'Regional metadata', exact: true }).click();
  await expect(settingsSidebar.getByRole('button', { name: 'Region', exact: true })).toBeVisible();
  await page.goto(`${origin}/settings/privacy`);
  await expect(settingsSidebar).toBeVisible();
  await expect(settingsSidebar.getByRole('button', { name: 'Profile visibility', exact: true })).toBeVisible();
  await page.goto(`${origin}/settings/accounts`);
  const adminSidebar = page.getByRole('dialog', { name: 'Admin', exact: true });
  await adminSidebar.getByRole('link', { name: 'Members', exact: true }).click();
  await adminSidebar.getByRole('link', { name: /Coast fixture|coast-browser-admin/ }).click();
  await adminSidebar.getByRole('link', { name: 'Feature permissions', exact: true }).click();
  await expect(adminSidebar.getByRole('switch', { name: 'Allow Music', exact: true })).toBeVisible();
  await page.goto(`${origin}/library`);
  const settingsBackground = new URL(page.url()).pathname;
  await openQuickAccess();
  await expect(quickAccess).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Settings', exact: true })).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe(settingsBackground);
  await checkSettingsBackdrop();
  await quickAccess.getByRole('link', { name: /^Appearance\b/ }).click();
  await settingsSidebar.getByRole('button', { name: 'Display', exact: true }).click();
  await page.getByLabel('Full-width content', { exact: true }).uncheck();
  await settingsSidebar.getByRole('button', { name: 'Regional metadata', exact: true }).click();
  const regionPicker = page.getByRole('button', { name: 'Region', exact: true });
  await regionPicker.click();
  await page.getByRole('button', { name: 'United States', exact: true }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Preferences saved.', { exact: true })).toBeVisible();
  await page.reload();
  await settingsSidebar.getByRole('button', { name: 'Display', exact: true }).click();
  await settingsSidebar.getByRole('button', { name: 'Regional metadata', exact: true }).click();
  await expect(page.getByLabel('Full-width content', { exact: true })).not.toBeChecked();
  await expect(regionPicker).toHaveAccessibleDescription('United States');
  await screenshot('settings-desktop');
  console.log('PASS preferences persisted after reload');

  step = 'mobile';
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(mediaUrl);
  await checkPage();
  await screenshot('details-mobile');
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  );
  expect(overflow, 'Mobile content overflows the viewport horizontally').toBeLessThanOrEqual(1);
  await openQuickAccess();
  await expect(quickAccess.getByRole('link', { name: /^Appearance\b/ })).toBeVisible();
  await screenshot('quick-access-mobile');
  await quickAccess.getByRole('link', { name: /^Appearance\b/ }).click();
  await expect(settingsSidebar).toBeVisible();
  expect(new URL(page.url()).searchParams.get('detail')).toBe('/settings/appearance');
  await checkSettingsBackdrop();
  await expect(settingsSidebar.getByRole('heading', { name: 'Appearance', exact: true })).toBeAttached();
  await screenshot('settings-mobile');
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  ).toBeLessThanOrEqual(1);
  console.log('PASS mobile layout and direct Quick access');

  step = 'default Settings on a direct route';
  await page.goto(`${origin}/settings/features`);
  await expect(settingsSidebar).toBeVisible();
  await expect(settingsSidebar.getByRole('switch', { name: 'Settings redesign', exact: true })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(settingsSidebar).not.toBeVisible();

  step = 'logout and login';
  await openQuickAccess();
  await expect(quickAccess.getByRole('button', { name: 'Sign out', exact: true })).toHaveCount(0);
  await quickAccess.getByRole('button', { name: /^Profile options for /, expanded: false }).click();
  await quickAccess.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel('Username', { exact: true }).fill(username);
  await page.locator('input[name="password"]').fill(password);
  if(isSetup){await page.locator('input[name="displayName"]').fill('Coast fixture');await page.locator('input[name="passwordConfirmation"]').fill(password);}
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page).toHaveURL(/\/for-you$/);
  await checkPage();
  await screenshot('home-mobile');
  console.log('PASS logout and mobile sign-in by pointer');
  await Bun.write(`${output}/console.json`, JSON.stringify(issues, null, 2));
  expect(issues, 'Browser console errors or warnings').toEqual([]);
  console.log(`PASS rendered journeys; evidence ${output}`);
} catch (error) {
  await screenshot('failure');
  await Bun.write(
    `${output}/failure.txt`,
    `Step: ${step}\nURL: ${page.url()}\nTitle: ${await page.title()}\n${String(error)}\n\n${await page.locator('body').innerText()}\n\nConsole:\n${JSON.stringify(issues, null, 2)}`
  );
  throw error;
} finally {
  await context.close();
  await browser.close();
}
