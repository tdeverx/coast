// Named content sizes. These values describe ink, not a control's hit area or padding.
const standardStroke = 2.7;
const largeGlyph = { size:28, stroke:2.5 };
export const labelScale = Object.freeze({
  badge:   { size:14, stroke:3,  gap:4, font:11,   weight:700 },
  small:   { size:16, stroke:standardStroke, gap:5, font:11.5, weight:750 },
  regular: { size:18, stroke:standardStroke,  gap:6, font:12,   weight:800 },
  large:   { ...largeGlyph, gap:6, font:14,   weight:850 },
  heading: { ...largeGlyph, gap:8, font:20,   weight:800 }
});

// Context presets change only the space between the icon and text.
export const labelSpacing = Object.freeze({
  default: 0,
  button: -1,
  field: 3
});

// The shared right chevron starts at x=9 in a 24-unit viewBox, with round caps.
const linkGap = 2;
const chevronGap = 4;
const {size:headingIcon, font:headingFont, stroke:headingStroke} = labelScale.heading;
const linkChevronStroke = name => name === 'heading' ? headingStroke : 3.5;
// Scale the painted height (path plus round stroke caps), not the padded SVG box.
const linkChevronSize = (font, stroke) => headingIcon * font / headingFont * (12 + headingStroke) / (12 + stroke);
const linkChevronOffset = (size, stroke) => chevronGap - linkGap - (9 - stroke / 2) * size / 24;

export const labelScaleStyles = Object.entries(labelScale).map(([name,{size,stroke,gap,font,weight}]) => {
  const chevronStroke = linkChevronStroke(name);
  const chevronSize = linkChevronSize(font,chevronStroke);
  const chevronOffset = linkChevronOffset(chevronSize,chevronStroke);
  return `
.after [data-icon-size="${name}"] { inline-size:${size}px!important; block-size:${size}px!important; flex:none }
.after [data-label-size="${name}"] { --label-mark-size:${size}px; --label-size:${font}px; --label-weight:${weight}; --label-gap-default:${gap}px; --label-gap-button:${gap + labelSpacing.button}px; --label-gap-field:${gap + labelSpacing.field}px; --label-link-gap:${linkGap}px; --label-chevron-stroke:${chevronStroke}; --label-chevron-size:${chevronSize.toFixed(3)}px; --label-chevron-offset:${chevronOffset.toFixed(3)}px }
${name==='heading'?'':`.after [data-action="${name}"] { --glyph-size:${size}px; --button-glyph-stroke:${stroke}; --button-icon-label-gap:${gap + labelSpacing.button}px; --button-label-size:${font}px; --button-label-weight:${weight} }`}
`;
}).join('');
