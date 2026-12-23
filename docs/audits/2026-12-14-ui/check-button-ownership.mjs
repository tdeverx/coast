import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse as svelte } from 'svelte/compiler';
import postcss from 'postcss';

const here = new URL('./', import.meta.url);
const ownerFiles = new Set(['button-owned.css', 'proposal.css', 'StrictButton.svelte', 'ContentShimmer.svelte','Label.svelte']);
// Existing fixture styles owned by the review harness, never a public API.
const fixtureFiles = new Set(['canvas.css', 'review.css']);
const props = new Set('actionSize finish contentSpec iconShape feedback busy busyColor busyIcon busyLabel static disabled onclick href id type form title describedBy active activeIcon activeLabel activeMode popup controls disclosureMotion intent'.split(' '));
const forbiddenSelector = /\[(?:data-(?:label-(?:size|content|text)|owned-button|button-active|action(?:-copy)?|icon-shape|finish|glyph|feedback|static|disclosure-motion)|aria-busy)\b|\.(?:action-copy-ink|with-action-icon|glass-button-content|button-ink|content-shimmer(?:-ink)?|coast-label|label-text|icon-button|button)(?![\w-])/;
const controlSelector = /(?:^|[\s>~+,(])button(?=[\s>~+,.:[)#]|$)/;
const privateProperty = /^--(?:label-|button-|control-ink-|content-shimmer-|content-ink-|action-|glyph-(?:width|size)|icon-pill-extra\b|edge-boost\b|interaction-tint\b)/;

function checkCss(css, scoped) {
  const errors = [];
  const parsed = postcss.parse(css);
  parsed.walkRules(rule => {
    if (forbiddenSelector.test(rule.selector) ||
      (controlSelector.test(rule.selector) && (!scoped || rule.selector.includes(':global')))) errors.push('reaches into Button: ' + rule.selector);
  });
  parsed.walkDecls(decl => {
    if (privateProperty.test(decl.prop)) errors.push('sets private button token: ' + decl.prop);
  });
  return errors;
}

function checkSvelte(source, previewFixture = false) {
  const ast = svelte(source, { modern: true });
  const names = new Set(ast.instance?.content.body.flatMap(node => node.type === 'ImportDeclaration' &&
    /(?:^|\/)StrictButton\.svelte$/.test(node.source.value) ? node.specifiers.map(specifier => specifier.local.name) : []));
  const labelNames = new Set(ast.instance?.content.body.flatMap(node => node.type === 'ImportDeclaration' &&
    /(?:^|\/)Label\.svelte$/.test(node.source.value) ? node.specifiers.map(specifier => specifier.local.name) : []));
  const labelProps = new Set(['text','icon','label','scale','spacing','filled','iconPosition','href','linkLabel','external','detailSection','onclick','tone','shimmer']);
  const errors = ast.css ? checkCss(ast.css.content.styles, true) : [];
  function walk(node) {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'Component' && labelNames.has(node.name)) {
      for (const attr of node.attributes) {
        if (attr.type !== 'Attribute' || !labelProps.has(attr.name)) errors.push('unsupported Label input: ' + (attr.name ?? attr.type));
      }
      if (node.fragment.nodes.some(child => child.type !== 'Comment' && (child.type !== 'Text' || child.data.trim()))) {
        errors.push('Label content must use text or icon');
      }
    }
    if (node.type === 'Component' && names.has(node.name)) {
      for (const attr of node.attributes) {
        if (attr.type === 'Attribute' && props.has(attr.name)) continue;
        if (previewFixture && attr.type === 'SpreadAttribute' && attr.expression.name === 'gridProps') continue;
        errors.push('unsupported StrictButton input: ' + (attr.name ?? attr.type));
      }
      if (node.fragment.nodes.some(child => child.type !== 'Comment' && (child.type !== 'Text' || child.data.trim()))) {
        errors.push('StrictButton content must use contentSpec');
      }
    }
    for (const value of Object.values(node)) {
      if (Array.isArray(value)) value.forEach(walk);
      else if (value && typeof value === 'object') walk(value);
    }
  }
  walk(ast.fragment);
  return errors;
}

const checkSample = markup => checkSvelte(`<script>import Action from './StrictButton.svelte';</script>${markup}`);
assert.deepEqual(checkSample('<div class="layout"><Action contentSpec={{text:"Play"}}/></div><style>.layout {margin: 1px}</style>'), []);
assert.equal(checkSample('<Action class="custom" style="opacity:.5" {...stuff}>custom slot</Action>').length, 4);
assert.equal(checkSample('<style>.layout :global(button) {opacity:.5} .layout { --button-press-ink: .1 }</style>').length, 2);
assert.equal(checkCss('.page [data-owned-button] {opacity: .5}', false).length, 1);
assert.equal(checkCss('.page button {opacity: .5}', false).length, 1);

function scan(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const file = new URL(entry.name + (entry.isDirectory() ? '/' : ''), directory);
    if (entry.isDirectory()) { scan(file); continue; }
    if (directory.href === here.href && (ownerFiles.has(entry.name) || fixtureFiles.has(entry.name))) continue;
    if (!/\.(?:css|svelte)$/.test(entry.name)) continue;
    const source = readFileSync(file, 'utf8');
    const errors = entry.name.endsWith('.svelte')
      ? checkSvelte(source, file.href === new URL('Specimen.svelte', here).href) : checkCss(source, false);
    if (errors.length) throw Error(fileURLToPath(file) + '\n' + errors.join('\n'));
  }
}
scan(here);
console.log('Strict Button ownership checks passed');
