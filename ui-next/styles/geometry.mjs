// Apply only to the proposed Vite build. Visit CSS declarations, never component
// data, artwork coordinates, breakpoints, hit targets or gesture measurements.
// Existing semantic tokens remain usable by their original callers.
const spaces = new Map([
  [1,'--space-hairline'], [2,'--space-text'], [4,'--space-inset'],
  [5,'--control-pad-block'], [6,'--space-tight'], [8,'--space-action'],
  [10,'--space-row'], [12,'--space-group'], [16,'--space-panel'],
  [20,'--space-section'], [24,'--space-dialog'], [32,'--space-page']
]);
const radii = new Map([
  [3,'--radius-mark'], [4,'--radius-mark'], [6,'--radius-small'], [8,'--radius-small'], [9,'--radius-small'],
  [10,'--radius-small'], [11,'--radius-small'], [14,'--radius-pill'],
  [12,'--glass-surface-radius'], [16,'--glass-surface-radius'], [18,'--glass-surface-radius'],
  [20,'--media-card-corner-radius'], [24,'--glass-surface-radius'],
  [99,'--radius-pill'], [999,'--radius-pill'], [9999,'--radius-pill']
]);
// Snap intermediate values to the nearest step. Larger spaces compose steps.
const nearest = new Map([[7,8],[11,10],[14,12],[15,16],[18,16],[22,20],[30,32],[35,32],[42,40]]);
const composed = new Map([
  [3,'var(--space-text) + var(--space-hairline)'],
  [28,'var(--space-dialog) + var(--space-inset)'],
  [40,'2 * var(--space-section)'], [48,'2 * var(--space-dialog)'],
  [55,'var(--space-page) + var(--space-dialog)'], [64,'2 * var(--space-page)']
]);
function space(length){
  const px=nearest.get(length)??length;
  if(composed.has(px))return `calc(${composed.get(px)})`;
  if(spaces.has(px))return `var(${spaces.get(px)})`;
}
const spacing = /^(?:(?:margin|padding)(?:-|$)|(?:row-|column-)?gap$)/;
const aliases = /^--(?:auth-gap|auth-action-gap|row-text-gap|media-metadata-gap|segment-inset|segment-padding-inline|toggle-inset|tile-gap|text-link-gap|preview-control-gap|card-padding|hero-gutter|gutter|row-gap|stack-gap|popover-inset|detail-card-art-inset)$/;
const snapped = /^--(?:menu-inset|menu-item-inset|editor-menu-row-gap|settings-row-inset)$/;

export const geometry = {
  postcssPlugin:'coast-review-geometry',
  Once(sheet) {
    sheet.walkDecls(decl=>{
      const {prop,value}=decl;
      if(snapped.test(prop)){
        // Keep rounding to the device pixel, including the 1px fallback.
        decl.value=value.replace(/nearest,\s*(2|10)px/,(_,n)=>`nearest, var(${spaces.get(+n)})`);
        return;
      }
      if(prop==='--next-screen-gutter'||prop==='--detail-inset'){
        decl.value=value.replace(/(\d+)px/g,(raw,n)=>space(+n)??raw);
        return;
      }
      if(prop==='padding-top' && value==='104px')decl.value='var(--page-top)';
      if(prop==='padding-bottom' && value==='112px')decl.value='var(--page-bottom)';
      if(prop.startsWith('padding-') && value==='96px')decl.value='var(--page-clearance)';
      if(prop==='--settings-group-gap')decl.value='var(--space-section)';
      if(prop==='--editor-top-inset')decl.value=value.replace('16px','var(--space-panel)');
      if(prop==='padding-block'&&value.includes('safe-area-inset-bottom'))decl.value=value.replace('14px','var(--space-panel)');
      if(prop==='--detail-card-padding'||prop==='--tile-pad')decl.value='var(--space-panel)';
      if(prop==='--chart-frame-radius'||prop==='--detail-card-radius')decl.value='var(--glass-surface-radius)';
      if(prop==='--chart-mark-radius')decl.value='var(--radius-small)';
      if(prop==='--chart-cell-radius'||prop==='--chart-swatch-radius')decl.value='var(--radius-mark)';
      if(decl.value!==value)return;
      const corner=prop==='border-radius';
      if(!corner && !spacing.test(prop) && !aliases.test(prop))return;
      // Only standalone lengths in shorthands. Keep responsive expressions,
      // edge offsets, negative rail bleed and their signs intact.
      decl.value=value.replace(/(^|\s)(-?)(\d+)px(?=\s|$)/g,(raw,lead,minus,n)=>{
        let px=Number(n);
        if(px===36 && prop==='margin-bottom')px=32;
        const length=corner ? radii.has(px) && `var(${radii.get(px)})` : space(px);
        if(!length)return raw;
        return lead+(minus?`calc(-1 * ${length})`:length);
      });
      if(corner && value.includes('--detail-expansion'))decl.value=value.replace('36px','2 * var(--glass-surface-radius)');
      if(corner && value==='50%')decl.value='var(--radius-circle)';
    });
  }
};

