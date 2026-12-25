import { parse } from 'svelte/compiler';
import { readdir } from 'node:fs/promises';
import { resolve, relative, dirname } from 'node:path';
import { referenceRecipes, componentScenarios, dynamicOwners, type ReferenceRecipe, type ReferenceFamily } from '../src/routes/(classic)/ui-preview/reference';
import {previewProps,type PreviewProp} from './ui-props';

const root = process.cwd(), folder = 'src/lib/ui/components';
type ManifestEntry = { path: string; elements: string[]; usedBy: string[]; dynamicComposition: boolean };
type InternalOwner = { owner: string; reason: string };
export const referenceRenderers: Record<ReferenceFamily, string> = {
  catalogue: 'src/routes/(classic)/ui-preview/CatalogueExamples.svelte',
  social: 'src/routes/(classic)/ui-preview/SocialExamples.svelte',
  admin: 'src/routes/(classic)/ui-preview/AdminExamples.svelte',
  settings: 'src/routes/(classic)/ui-preview/SettingsExamples.svelte',
  production: 'src/routes/(classic)/ui-preview/ProductionExamples.svelte',
  feature: 'src/routes/(classic)/ui-preview/FeatureExamples.svelte',
};

function visitAst(value: unknown, callback: (node: Record<string, unknown>) => void) {
  if (!value || typeof value !== 'object') return;
  const node = value as Record<string, unknown>;
  callback(node);
  for (const child of Object.values(node)) {
    if (Array.isArray(child)) child.forEach(value => visitAst(value, callback));
    else if (child && typeof child === 'object') visitAst(child, callback);
  }
}

/** A registered composition must reach a concrete branch in its family renderer. */
export function referenceDispatches(source: string) {
  const names = new Set<string>();
  const ast = parse(source, { modern: true });
  visitAst(ast.fragment, node => {
    if (node.type !== 'BinaryExpression' || node.operator !== '===') return;
    const left = node.left as Record<string, unknown>, right = node.right as Record<string, unknown>;
    if (left?.type === 'Identifier' && left.name === 'name' && right?.type === 'Literal' && typeof right.value === 'string') names.add(right.value);
    if (right?.type === 'Identifier' && right.name === 'name' && left?.type === 'Literal' && typeof left.value === 'string') names.add(left.value);
  });
  return [...names].sort();
}

export function validateRecipeDispatches(recipes: readonly ReferenceRecipe[], dispatches: Readonly<Record<string, readonly string[]>>) {
  for (const item of recipes) {
    const renderer = referenceRenderers[item.family];
    const name = item.family === 'admin' ? item.example : item.id;
    if (!renderer || !dispatches[renderer]?.includes(name)) throw new Error(`Missing reference renderer dispatch: ${item.id} → ${renderer ?? item.family} (${name})`);
  }
}

/** Internal renderers are demonstrated through their owner, not separate public widgets. */
export const internalReferenceOwners: Record<string, InternalOwner> = {
  'src/lib/ui/components/CardBackground.svelte': {owner:'src/lib/ui/components/IdentityCard.svelte',reason:'Identity and party cards retain their surface until decorative artwork loads.'},
  'src/lib/ui/components/NextEpisodeScreen.svelte': {owner:'src/lib/ui/components/PersistentPlayer.svelte',reason:'The persistent player owns the credits, next-title and Progress overview; the isolated playback preview exercises its states.'},
  'src/lib/ui/components/CountdownDigits.svelte': {owner:'src/lib/ui/components/PlaybackCountdown.svelte',reason:'Next Up and invitation expiry share the same animated digits without sharing timing or playback behavior.'},
  'src/lib/ui/components/PlaybackCountdown.svelte': {owner:'src/lib/ui/components/NextEpisodeScreen.svelte',reason:'The playback overview owns the autoplay countdown and its reversible gesture presentation.'},
  'src/lib/ui/components/CardExpansion.svelte': {owner:'src/lib/ui/components/DetailCard.svelte',reason:'Detail and review cards share one top-layer expansion renderer.'},
  'src/lib/ui/components/ReviewCard.svelte': {owner:'src/lib/ui/components/MediaDetailRows.svelte',reason:'Shared detail review rows own the review card renderer.'},
  'src/lib/games/AchievementCard.svelte': {owner:'src/lib/games/Details.svelte',reason:'Game detail achievements reuse the shared insight card with manual-state menu actions.'},
  'src/lib/analytics/ActivityChart.svelte': {owner:'src/lib/analytics/ReportView.svelte',reason:'Dashboard trends show activity counts and measured viewing time with selectable values.'},
  'src/lib/analytics/ArtworkHighlight.svelte': {owner:'src/lib/analytics/ReportView.svelte',reason:'Dashboard highlights present media artwork, titles and their drill-down links.'},
  'src/lib/analytics/RequestOutcomes.svelte': {owner:'src/lib/analytics/ReportView.svelte',reason:'Dashboard and request reports show playable request outcomes in the shared tile.'},
  'src/lib/auth/ui/GlassSeparator.svelte': {owner:'src/lib/ui/cards/editor/CardLayoutEditor.svelte',reason:'Personalise demonstrates the shared separator between groups.'},
  'src/lib/auth/ui/InviteSecret.svelte': {owner:'src/lib/settings/redesign/AdminInviteSettings.svelte',reason:'One-time output for issued invites.'},
  'src/lib/auth/ui/MemberInvites.svelte': {owner:'src/lib/ui/components/FriendsPanel.svelte',reason:'Friends owns the member invitation tab.'},
  'src/lib/providers/trakt/AccessFields.svelte': {owner:'src/lib/ui/components/ConnectionCard.svelte',reason:'Connections and onboarding share the personal Trakt sync permission fields.'},
  'src/lib/providers/trakt/PairingCode.svelte': {owner:'src/lib/ui/components/ConnectionCard.svelte',reason:'Connections and onboarding share the Trakt activation code row.'},
  'src/lib/settings/MemberFeaturePermissions.svelte': {owner:'src/lib/settings/redesign/SettingsEditor.svelte',reason:'Account administration manages per-user feature permissions and preferences.'},
  'src/lib/settings/UnmatchedCatalogueItems.svelte': {owner:'src/lib/settings/redesign/SettingsEditor.svelte',reason:'The Integrations section previews catalogue review for Jellyfin and Trakt.'},
  'src/lib/settings/SettingsOverview.svelte': {owner:'src/lib/settings/redesign/SettingsEditor.svelte',reason:'The Settings route owns the overview and section overlay.'},
  'src/lib/settings/QuickAccessStatus.svelte': {owner:'src/lib/settings/SettingsOverview.svelte',reason:'The Quick access landing page owns the inline presence controls.'},
  'src/lib/settings/SettingsPanel.svelte': {owner:'src/routes/(classic)/+layout.svelte',reason:'Shallow navigation opens the current Settings route over the application.'},
  'src/lib/settings/SettingsSidebar.svelte': {owner:'src/lib/settings/redesign/SettingsEditor.svelte',reason:'Settings owns the shared sidebar motion and progressive backdrop.'},
  'src/lib/ui/panels/BrowseSidebar.svelte': {owner:'src/lib/ui/components/Header.svelte',reason:'The Header opens the shared browse and medium navigation drawer.'},
  'src/lib/settings/SettingsChoice.svelte': {owner:'src/lib/settings/redesign/SettingsEditor.svelte',reason:'Settings demonstrates the shared field picker with persisted choices.'},
  'src/lib/settings/SettingsField.svelte': {owner:'src/lib/settings/redesign/SettingsEditor.svelte',reason:'Settings demonstrates form fields with help text below each control.'},
  'src/lib/settings/SettingsSwitch.svelte': {owner:'src/lib/settings/redesign/SettingsEditor.svelte',reason:'Settings demonstrates toggle rows bound to form values.'},
  'src/lib/settings/redesign/AccountAccessControls.svelte': {owner:'src/lib/settings/redesign/SettingsEditor.svelte',reason:'Settings owns this renderer.'},
  'src/lib/settings/redesign/AdminInviteSettings.svelte': {owner:'src/lib/settings/redesign/SettingsEditor.svelte',reason:'Settings owns this renderer.'},
  'src/lib/settings/redesign/InviteDefaultsFields.svelte': {owner:'src/lib/settings/redesign/AdminInviteSettings.svelte',reason:'Settings owns this renderer.'},
  'src/lib/ui/task-control/Recovery.svelte': {owner:'src/lib/ui/components/JobsSettings.svelte',reason:'Recoverable bulk commands are owned by the existing Jobs settings surface.'},
  'src/lib/ui/cards/MediaCardMetric.svelte': {owner:'src/lib/ui/components/MediaCard.svelte',reason:'The shared media card owns the rating and taste badge.'},
  'src/lib/ui/cards/editor/PreviewDisclosure.svelte': {owner:'src/lib/ui/cards/editor/CardLayoutEditor.svelte',reason:'Groups related media card settings.'},
  'src/lib/ui/cards/editor/PreviewSelect.svelte': {owner:'src/lib/ui/cards/editor/CardLayoutEditor.svelte',reason:'Edits options in the card layout.'},
  'src/lib/ui/cards/editor/PreviewToggle.svelte': {owner:'src/lib/ui/cards/editor/CardLayoutEditor.svelte',reason:'Edits visibility and sample conditions.'},
  'src/lib/ui/cards/editor/PreviewValueInput.svelte': {owner:'src/lib/ui/cards/editor/CardLayoutEditor.svelte',reason:'Edits inline card fields.'},
  'src/lib/ui/cards/editor/SettingsPanels.svelte': {owner:'src/lib/ui/cards/editor/CardLayoutEditor.svelte',reason:'Transitions between sections of the layout editor.'},
  'src/lib/ui/charts/ChartView.svelte': { owner: 'src/routes/(classic)/ui-preview/charts/ChartGallery.svelte', reason: 'The Charts section owns the selected chart renderer.' },
  'src/lib/ui/charts/StandardChart.svelte': { owner: 'src/lib/ui/charts/ChartView.svelte', reason: 'Demand-loaded standard chart implementation.' },
  'src/lib/ui/charts/ExtendedChart.svelte': { owner: 'src/lib/ui/charts/ChartView.svelte', reason: 'Demand-loaded extended chart implementation.' },
  'src/lib/ui/charts/ChartMark.svelte': { owner: 'src/lib/ui/charts/StandardChart.svelte', reason: 'Interactive marks are part of the chart renderer contract.' },
  'src/lib/ui/materials/MaterialTweaker.svelte': { owner: 'src/routes/(classic)/ui-preview/ReferenceEditor.svelte', reason: 'The Materials section already owns the Glass material editor.' },
  'src/lib/ui/work-menu/ScreenActions.svelte': { owner: 'src/lib/ui/components/WorkMenu.svelte', reason: 'Screen-specific action composition behind the shared work menu.' },
  'src/lib/ui/work-menu/CatalogueActions.svelte': { owner: 'src/lib/ui/components/WorkMenu.svelte', reason: 'Other media action composition behind the shared work menu.' },
  'src/lib/ui/work-menu/GameCommands.svelte': { owner: 'src/lib/ui/work-menu/CatalogueActions.svelte', reason: 'Game command dialogs owned by the catalogue action composition.' },
  'src/lib/games/Options.svelte': { owner: 'src/lib/ui/work-menu/CatalogueActions.svelte', reason: 'Manage owns lazy version and platform choices for game cards.' },
  'src/lib/ui/work-menu/MusicCommands.svelte': { owner: 'src/lib/ui/work-menu/CatalogueActions.svelte', reason: 'Music command dialogs owned by the catalogue action composition.' },
  'src/lib/ui/work-menu/ReadingCommands.svelte': { owner: 'src/lib/ui/work-menu/CatalogueActions.svelte', reason: 'Reading command dialogs owned by the catalogue action composition.' },
  'src/lib/ui/work-menu/WorkHistory.svelte': { owner: 'src/lib/ui/work-menu/CatalogueActions.svelte', reason: 'Reading, selected-playthrough and listening history dialogs are owned by the catalogue command compositions.' },
  'src/lib/ui/components/CheckInActions.svelte': { owner: 'src/lib/ui/components/WorkMenu.svelte', reason: 'Shared check-in actions are demonstrated through their owning media menus.' },
  'src/lib/ui/components/ProfileBackgroundMenu.svelte': { owner: 'src/lib/profile/Details.svelte', reason: 'Profile background choices are demonstrated through the shared profile identity preview.' },
  'src/lib/ui/components/ListOverview.svelte': { owner: 'src/lib/profile/Details.svelte', reason: 'The Lists segment owns the personal lists overview and creation dialog.' },
  'src/lib/profile/TasteSignals.svelte': { owner: 'src/lib/profile/PersonalTaste.svelte', reason: 'The personal profile shows the evidence used for matching.' },
  'src/lib/profile/TasteInspection.svelte': { owner: 'src/lib/ui/components/WorkMenu.svelte', reason: 'The menu and card score links open the same on-demand taste score dialog.' },
  'src/lib/profile/TasteMatch.svelte': { owner: 'src/lib/ui/components/MediaDetails.svelte', reason: 'Shared details own the title-specific taste match and its on-demand read.' },
  'src/lib/profile/TasteBreakdown.svelte': { owner: 'src/lib/profile/TasteMatch.svelte', reason: 'The taste score dialog owns the calculation and supporting evidence.' },
  'src/lib/profile/PersonalTaste.svelte': { owner: 'src/lib/profile/Details.svelte', reason: 'The Taste segment owns the saved personal taste summary and affinity browser.' },
  'src/lib/ui/components/SubtitleMenu.svelte': { owner: 'src/lib/ui/work-menu/ScreenActions.svelte', reason: 'The media menu preview demonstrates installed tracks and subtitle language flyouts.' },
  'src/lib/ui/components/PlaybackQualityMenu.svelte': { owner: 'src/lib/ui/components/PersistentPlayer.svelte', reason: 'Playback controls read the active player session and its source capabilities.' },
  'src/lib/ui/components/SubtitleSearchDialog.svelte': { owner: 'src/lib/ui/work-menu/ScreenActions.svelte', reason: 'The advanced search is reached from the media menu preview.' },
  'src/lib/ui/controls/ModalToastHost.svelte': { owner: 'src/lib/ui/components/Dialog.svelte', reason: 'Native modal surfaces render the existing toast stack above their own content.' },
};

/** Has no markup: its loader always answers 404, which the classic error page draws. */
const emptyErrorRoute = 'src/routes/(classic)/[...missing=page]/+page.svelte';

/** These thin routes delegate presentation to registered detail compositions. */
export const delegatedReferenceRoutes: Record<string, readonly string[]> = {
  'src/routes/(classic)/profile/[username]/+page.svelte':['src/lib/profile/Details.svelte'],
  'src/routes/(classic)/games/[id]/+page.svelte':['src/lib/games/Details.svelte'],
  'src/routes/(classic)/media/[id]/+page.svelte': ['src/lib/media/Details.svelte'],
  'src/routes/(classic)/music/work/[id]/+page.svelte': ['src/lib/music/Details.svelte'],
};

async function walk(dir: string): Promise<string[]> {
  return (await Promise.all((await readdir(dir, { withFileTypes: true })).map(item => item.isDirectory() ? walk(`${dir}/${item.name}`) : [`${dir}/${item.name}`]))).flat();
}

export function renderedComponents(path: string, source: string) {
  const ast = parse(source, { modern: true });
  const imports = new Map<string, string>();
  for (const node of ast.instance?.content.body ?? []) {
    if (node.type !== 'ImportDeclaration' || !String(node.source.value).endsWith('.svelte')) continue;
    const imported = String(node.source.value);
    const target = relative(root, resolve(imported.startsWith('#lib/') ? 'src/lib' : dirname(path), imported.startsWith('#lib/') ? imported.slice(5) : imported));
    for (const specifier of node.specifiers) imports.set(specifier.local.name, target);
  }
  const rendered = new Set<string>();
  const renderSites: string[] = [];
  let dynamic = false;
  function visit(value: unknown) {
    if (!value || typeof value !== 'object') return;
    const node = value as Record<string, unknown>;
    if (node.type === 'Component' && typeof node.name === 'string' && imports.has(node.name)) {
      const target = imports.get(node.name)!;
      rendered.add(target);
      renderSites.push(target);
    }
    if (node.type === 'RenderTag' || node.type === 'SvelteComponent') dynamic = true;
    for (const child of Object.values(node)) {
      if (Array.isArray(child)) child.forEach(visit);
      else if (child && typeof child === 'object') visit(child);
    }
  }
  visit(ast.fragment);
  const dynamicSites: string[] = [];
  visitAst([ast.instance?.content, ast.fragment], node => {
    if (node.type !== 'ImportExpression') return;
    const imported = node.source as Record<string, unknown>;
    if (imported?.type !== 'Literal' || typeof imported.value !== 'string' || !imported.value.endsWith('.svelte')) return;
    const value = imported.value;
    dynamicSites.push(relative(root, resolve(value.startsWith('#lib/') ? 'src/lib' : dirname(path), value.startsWith('#lib/') ? value.slice(5) : value)));
  });
  return { renderSites, dynamicSites, rendered: [...rendered].sort(), dynamic, dynamicImports: [...new Set(dynamicSites)].sort() };
}

export function validateReferenceCoverage(options: {
  sources: readonly string[];
  components: Readonly<Record<string, { path: string }>>;
  recipes: readonly ReferenceRecipe[];
  componentScenarios: Readonly<Record<string, readonly string[]>>;
  dynamicOwners: Readonly<Record<string, readonly string[]>>;
  rendered: Readonly<Record<string, readonly string[]>>;
  dynamicImports: Readonly<Record<string, readonly string[]>>;
}) {
  const files = new Set(options.sources), ids = new Set(Object.keys(options.components));
  const represented = new Set(Object.values(options.components).map(component => component.path));
  function exists(path: string) {
    if (!path.startsWith('src/') || !files.has(path)) throw new Error(`Reference source does not exist: ${path}`);
  }
  function scenarios(owner: string, values: readonly string[]) {
    if (!values.length || new Set(values).size !== values.length || values.some(value => !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value))) throw new Error(`Invalid or duplicate reference scenarios: ${owner}`);
  }
  for (const item of options.recipes) {
    if (!/^[A-Za-z][A-Za-z0-9]*(?:[.-][A-Za-z0-9]+)*$/.test(item.id) || ids.has(item.id)) throw new Error(`Invalid or duplicate reference ID: ${item.id}`);
    ids.add(item.id);
    if (!item.title.trim() || !item.example.trim() || !item.sources.length || new Set(item.sources).size !== item.sources.length) throw new Error(`Incomplete reference recipe: ${item.id}`);
    scenarios(item.id, item.scenarios);
    for (const path of item.sources) { exists(path); represented.add(path); }
  }
  for (const [component, values] of Object.entries(options.componentScenarios)) {
    if (!options.components[component]) throw new Error(`Unknown component scenario owner: ${component}`);
    scenarios(component, values);
  }
  for (const [owner, targets] of Object.entries(options.dynamicOwners)) {
    exists(owner);
    if (!targets.length || new Set(targets).size !== targets.length) throw new Error(`Invalid dynamic reference owner: ${owner}`);
    for (const target of targets) {
      exists(target);
      if (!options.dynamicImports[owner]?.includes(target)) throw new Error(`Declared dynamic reference import is absent: ${owner} → ${target}`);
    }
  }
  for (const [path, declaration] of Object.entries(internalReferenceOwners)) {
    exists(path); exists(declaration.owner);
    if (!declaration.reason.trim()) throw new Error(`Missing internal owner reason: ${path}`);
    represented.add(path);
  }
  for (const [path, targets] of Object.entries(delegatedReferenceRoutes)) {
    exists(path);
    for (const target of targets) {
      exists(target);
      if (!represented.has(target) || !options.rendered[path]?.includes(target)) throw new Error(`Reference route no longer delegates to its represented owner: ${path} → ${target}`);
    }
    represented.add(path);
  }
  for (const [owner, targets] of Object.entries(options.dynamicOwners)) {
    if (!represented.has(owner)) throw new Error(`Dynamic reference owner is not represented: ${owner}`);
    for (const target of targets) if (!represented.has(target)) throw new Error(`Dynamic reference target is not represented: ${target}`);
  }
  const unaccounted = options.sources.filter(path => path.endsWith('.svelte') && !path.startsWith('src/routes/(classic)/ui-preview/') && !path.startsWith('src/routes/(next)/') && !path.startsWith('src/next/') && path !== emptyErrorRoute && !represented.has(path));
  if (unaccounted.length) throw new Error(`User-facing Svelte owners missing reference coverage:\n${unaccounted.sort().join('\n')}`);
  return { recipes: options.recipes.length, owners: represented.size, internal: Object.keys(internalReferenceOwners).length, delegated: Object.keys(delegatedReferenceRoutes).length };
}

// Count contextual menu declarations where the host supplies them. Shared menu components
// (WorkMenu, RowFilter, PartyMenu and RowStyleMenu) use their ordinary mount counts.
const menuTriggers: [string, string, RegExp][] = [
  ['list-entry','WorkMenu', /\{#snippet entryMenu\(/g],
  ['quality','PersistentPlayer', /<Button\s+menu\s+label="Quality"/g],
  ['volume','PersistentPlayer', /<Button\s+menu\s+label="Volume"/g],
  ['active-shared','StreamsPanel', /cornerMenu=\{[^}]*sharedMenu/g],
  ['shared-link','StreamsPanel', /\{#snippet cornerMenu\(/g],
  ['friend','FriendRoster', /<Button\s+menu\s+label=/g],
  ['party-member','PartyCard', /primaryMenu=\{memberActions/g],
  ['friend-options','FriendsPanel', /label="Friend options"/g],
  ['notifications','NotificationInbox', /<RowFilter\s+label="Notification options"/g],
  ['navigation','Header', /label="Choose action"/g],
  ['integration','IntegrationSettings', /<Button\s+menu\b/g],
  ['task','JobSchedule', /<Button\s+menu\b/g],
  ['job','QueueList', /<Button\s+menu\b/g],
];

async function main() {
  const paths = (await readdir(folder)).filter(name => name.endsWith('.svelte')).map(name => `${folder}/${name}`).sort();
  const manifest: Record<string, ManifestEntry> = {};
  const propManifest:Record<string,{path:string;props:PreviewProp[]}>={};
  for (const path of paths) {
    if (internalReferenceOwners[path]) continue;
    const name=path.split('/').at(-1)!.replace('.svelte','');
    manifest[name]={path,elements:[],usedBy:[],dynamicComposition:false};
    propManifest[name]={path,props:previewProps(path)};
  }
  const files = await walk('src');
  const rendered: Record<string, string[]> = {};
  const dynamicImports: Record<string, string[]> = {};
  const mounts: Record<string, number> = {};
  const menus: Record<string, number> = {};
  let nativeExamples = 0;
  const tokens: Record<string, number> = {}, materials: Record<string, number> = {}, charts: Record<string, number> = {};
  function count(bucket: Record<string, number>, key: string) { bucket[key] = (bucket[key] ?? 0) + 1; }
  const names = new Map(Object.entries(manifest).map(([name, component]) => [component.path, name]));
  for (const path of files.filter(path => path.endsWith('.svelte') && !path.includes('/ui-preview/'))) {
    const result = renderedComponents(path, await Bun.file(path).text());
    if (!path.endsWith('/MaterialTweaker.svelte')) {
      for (const target of [...result.renderSites, ...result.dynamicSites]) count(mounts, target);
      if (/\/\+(?:page|layout|error)\.svelte$/.test(path)) count(mounts, path);
    }
    rendered[path] = result.rendered;
    dynamicImports[path] = result.dynamicImports;
    const used = result.rendered.map(target => names.get(target)).filter((name): name is string => !!name);
    const owner = names.get(path);
    if (owner) {
      manifest[owner].elements = used.filter(name => name !== owner).sort();
      manifest[owner].dynamicComposition = result.dynamic;
    }
    for (const name of used) if (manifest[name].path !== path) manifest[name].usedBy.push(path);
  }
  for (const path of files.filter(path => !path.includes('/ui-preview/') && !path.endsWith('/MaterialTweaker.svelte') && /\.(?:svelte|ts|css)$/.test(path))) {
    const source = await Bun.file(path).text();
    for (const match of source.matchAll(/var\(\s*(--[\w-]+)/g)) count(tokens, match[1]);
    if (path.endsWith('.svelte')) {
      nativeExamples += [...source.matchAll(/<details\b|<table\s+class="table"|<span\s+class="badge\b/g)].length;
      for (const [id, owner, trigger] of menuTriggers) {
        if (path.endsWith('/'+owner+'.svelte'))
          menus[id] = (menus[id] ?? 0) + [...source.matchAll(trigger)].length;
      }
      for (const match of source.matchAll(/(?:material\s*=|variant\s*:)\s*['"](clear|glassLight|glassDark|glassProminent)['"]/g)) count(materials, match[1]);
    }
    if (path === 'src/lib/ui/charts/insights.ts')
      for (const match of source.matchAll(/['"](\d+[A-Z])['"]/g)) count(charts, match[1]);
  }
  const ordered = (counts: Record<string, number>) => Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b, 'en')));
  const usageFile = 'src/routes/(classic)/ui-preview/usage.json';
  const usage = JSON.stringify({ mounts:ordered(mounts), nativeExamples, menus:ordered(menus), tokens:ordered(tokens), materials:ordered(materials), charts:ordered(charts) }, null, 2) + '\n';
  if (process.argv.includes('--check')) {
    if (await Bun.file(usageFile).text() !== usage) throw new Error('UI usage counts are stale. Run bun run ui:inventory.');
  } else await Bun.write(usageFile, usage);
  for (const item of Object.values(manifest)) item.usedBy = [...new Set(item.usedBy)].sort();
  const demo = await Bun.file('src/routes/(classic)/ui-preview/Demo.svelte').text();
  const recipeSource = demo.match(/const recipes: Record<string,string\[\]> = (\{[^\n]*\});/);
  if (!recipeSource) throw new Error('Preview recipe inventory is missing.');
  const recipes = JSON.parse(recipeSource[1]) as Record<string, string[]>;
  for (const name of Object.keys(manifest)) {
    if (!recipes[name]) throw new Error(`Missing preview recipe: ${name}`);
    for (const dependency of recipes[name]) if (!manifest[dependency]) throw new Error(`Unknown preview dependency: ${name} → ${dependency}`);
  }
  const dispatches = Object.fromEntries(await Promise.all(Object.values(referenceRenderers).map(async path => [path, referenceDispatches(await Bun.file(path).text())])));
  validateRecipeDispatches(referenceRecipes, dispatches);
  const coverage = validateReferenceCoverage({ sources: files, components: manifest, recipes: referenceRecipes, componentScenarios, dynamicOwners, rendered, dynamicImports });
  const content = JSON.stringify(manifest, null, 2) + '\n', file = 'src/lib/ui/component-manifest.json';
  if (process.argv.includes('--check')) {
    if (await Bun.file(file).text() !== content) throw new Error('UI composition inventory is stale. Run bun run ui:inventory.');
  } else await Bun.write(file, content);
  const propFile='src/routes/(classic)/ui-preview/prop-manifest.json',propContent=JSON.stringify(propManifest,null,2)+'\n';
  if(process.argv.includes('--check')) {
    if(await Bun.file(propFile).text()!==propContent)throw new Error('UI prop inventory is stale. Run bun run ui:inventory.');
  }else await Bun.write(propFile,propContent);
  console.log(`UI inventory: ${Object.keys(manifest).length} components, ${coverage.recipes} reference recipes, ${coverage.internal} internal renderers and ${coverage.delegated} delegated routes verified.`);
}
if (import.meta.main) await main();
