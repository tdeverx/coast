// The fonts a book can be set in, in pieces, so a book only fetches the letters it has.
// Literata, Source Serif 4 and Atkinson Hyperlegible, each with its licence beside it. Inter is the one the app has.
import literataLatinWghtNormal from './literata-latin-wght-normal.woff2?url';
import sourceSerif4LatinWghtNormal from './source-serif-4-latin-wght-normal.woff2?url';
import literataLatinWghtItalic from './literata-latin-wght-italic.woff2?url';
import sourceSerif4LatinWghtItalic from './source-serif-4-latin-wght-italic.woff2?url';
import literataLatinExtWghtNormal from './literata-latin-ext-wght-normal.woff2?url';
import sourceSerif4LatinExtWghtNormal from './source-serif-4-latin-ext-wght-normal.woff2?url';
import literataLatinExtWghtItalic from './literata-latin-ext-wght-italic.woff2?url';
import sourceSerif4LatinExtWghtItalic from './source-serif-4-latin-ext-wght-italic.woff2?url';
import literataGreekWghtNormal from './literata-greek-wght-normal.woff2?url';
import sourceSerif4GreekWghtNormal from './source-serif-4-greek-wght-normal.woff2?url';
import literataGreekWghtItalic from './literata-greek-wght-italic.woff2?url';
import sourceSerif4GreekWghtItalic from './source-serif-4-greek-wght-italic.woff2?url';
import literataCyrillicWghtNormal from './literata-cyrillic-wght-normal.woff2?url';
import sourceSerif4CyrillicWghtNormal from './source-serif-4-cyrillic-wght-normal.woff2?url';
import literataCyrillicWghtItalic from './literata-cyrillic-wght-italic.woff2?url';
import sourceSerif4CyrillicWghtItalic from './source-serif-4-cyrillic-wght-italic.woff2?url';
import atkinsonHyperlegibleLatin400Normal from './atkinson-hyperlegible-latin-400-normal.woff2?url';
import atkinsonHyperlegibleLatin400Italic from './atkinson-hyperlegible-latin-400-italic.woff2?url';
import atkinsonHyperlegibleLatin700Normal from './atkinson-hyperlegible-latin-700-normal.woff2?url';
import atkinsonHyperlegibleLatin700Italic from './atkinson-hyperlegible-latin-700-italic.woff2?url';
import atkinsonHyperlegibleLatinExt400Normal from './atkinson-hyperlegible-latin-ext-400-normal.woff2?url';
import atkinsonHyperlegibleLatinExt400Italic from './atkinson-hyperlegible-latin-ext-400-italic.woff2?url';
import atkinsonHyperlegibleLatinExt700Normal from './atkinson-hyperlegible-latin-ext-700-normal.woff2?url';
import atkinsonHyperlegibleLatinExt700Italic from './atkinson-hyperlegible-latin-ext-700-italic.woff2?url';

const RANGE0 = 'U+20-7E,U+A0-FF,U+131,U+152-153,U+2BB-2BC,U+2C6,U+2DA,U+2DC,U+300-301,U+303-304,U+308-309,U+323,U+2009,U+200B,U+2013-2014,U+2018-201A,U+201C-201E,U+2022,U+2026,U+2032-2033,U+2039-203A,U+2044,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215';
const RANGE1 = 'U+20-7E,U+A0-FF,U+131,U+152-153,U+2BB-2BC,U+2C6,U+2DA,U+2DC,U+300-301,U+303-304,U+308-309,U+323,U+329,U+2002,U+2009,U+200B,U+2013-2014,U+2018-201A,U+201C-201E,U+2022,U+2026,U+2032-2033,U+2039-203A,U+2044,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215';
const RANGE2 = 'U+20,U+A0,U+100-130,U+132-151,U+154-17E,U+18F,U+192,U+1A0-1A1,U+1AF-1B0,U+1C4-1DC,U+1E6-1E7,U+1EA-1EB,U+1FA-21B,U+22A-22D,U+230-233,U+237,U+251,U+259,U+261,U+2B9-2BA,U+2BC,U+2BE-2BF,U+2C7-2CC,U+2DD,U+300-301,U+303-304,U+308-309,U+323,U+1E08-1E09,U+1E0C-1E0F,U+1E14-1E17,U+1E1C-1E1D,U+1E20-1E21,U+1E24-1E25,U+1E2A-1E2B,U+1E2E-1E2F,U+1E36-1E3B,U+1E42-1E49,U+1E4C-1E53,U+1E5A-1E69,U+1E6C-1E6F,U+1E78-1E7B,U+1E80-1E85,U+1E8E-1E8F,U+1E92-1E93,U+1E97,U+1E9E,U+1EF2-1EF9,U+2020,U+20A1,U+20A3-20A4,U+20A6-20A7,U+20A9,U+20AB,U+20AD-20AE,U+20B1-20B2,U+20B4-20B5,U+20B8-20BA,U+20BC-20BD,U+2113';
const RANGE3 = 'U+20,U+A0,U+100-12B,U+12E-130,U+134-151,U+154-165,U+168-17F,U+18F,U+192,U+1A0-1A1,U+1AF-1B0,U+1CD-1DC,U+1E6-1E7,U+1F8-1F9,U+218-21B,U+237,U+251,U+259,U+261,U+2B0,U+2B2-2B3,U+2B7-2B8,U+2BC,U+2BE-2BF,U+2C7-2CC,U+2DD,U+2E1-2E3,U+300-301,U+303-304,U+308-309,U+323,U+329,U+1D43,U+1D47-1D49,U+1D4D,U+1D4F-1D50,U+1D52,U+1D56-1D58,U+1D5B,U+1D9C,U+1DA0,U+1DBB,U+1E0C-1E0F,U+1E20-1E21,U+1E24-1E25,U+1E2A-1E2B,U+1E36-1E3B,U+1E3E-1E3F,U+1E42-1E49,U+1E5A-1E63,U+1E6C-1E6F,U+1E80-1E85,U+1E8E-1E8F,U+1E92-1E93,U+1E97,U+1E9E,U+1EF2-1EF9,U+2020,U+20A1,U+20A4,U+20A6-20A7,U+20A9,U+20AB,U+20AE,U+20B1-20B2,U+20B4-20B5,U+20B8-20BA,U+20BD,U+20BF,U+2113';
const RANGE4 = 'U+20,U+A0,U+374-375,U+37A,U+37E,U+384-38A,U+38C,U+38E-3A1,U+3A3-3CE,U+3D7-3E1';
const RANGE5 = 'U+20,U+A0,U+374-375,U+37E,U+384-38A,U+38C,U+38E-3A1,U+3A3-3CE,U+3D7,U+3D9,U+3DB,U+3DD,U+3E1';
const RANGE6 = 'U+20,U+A0,U+301,U+401-44F,U+451-45F,U+490-491,U+4B0-4B1,U+2116';
const RANGE7 = 'U+20,U+A0,U+301,U+400-45F,U+490-491,U+4B0-4B1,U+2116';
const RANGE8 = 'U+D,U+20-7E,U+A0-FF,U+131,U+152-153,U+2C6,U+2DA,U+2DC,U+300-301,U+303-304,U+308,U+2013-2014,U+2018-201A,U+201C-201E,U+2022,U+2026,U+2039-203A,U+2044,U+20AC,U+2122,U+2212,U+2215';
const RANGE9 = 'U+D,U+20,U+A0,U+100-107,U+10A-113,U+116-11B,U+11E-123,U+126-127,U+12A-12B,U+12E-12F,U+136-137,U+13B-13E,U+141-148,U+150-151,U+154-155,U+158-15B,U+15E-165,U+16A-16B,U+16E-173,U+178-17E,U+192,U+218-21B,U+2C7,U+2DD,U+300-301,U+303-304,U+308,U+2020,U+2113';
const pieces: [family: string, url: string, weight: string, style: string, letters: string][] = [
  ['Literata', literataLatinWghtNormal, '200 900', 'normal', RANGE0],
  ['Source Serif 4', sourceSerif4LatinWghtNormal, '200 900', 'normal', RANGE1],
  ['Literata', literataLatinWghtItalic, '200 900', 'italic', RANGE0],
  ['Source Serif 4', sourceSerif4LatinWghtItalic, '200 900', 'italic', RANGE1],
  ['Literata', literataLatinExtWghtNormal, '200 900', 'normal', RANGE2],
  ['Source Serif 4', sourceSerif4LatinExtWghtNormal, '200 900', 'normal', RANGE3],
  ['Literata', literataLatinExtWghtItalic, '200 900', 'italic', RANGE2],
  ['Source Serif 4', sourceSerif4LatinExtWghtItalic, '200 900', 'italic', RANGE3],
  ['Literata', literataGreekWghtNormal, '200 900', 'normal', RANGE4],
  ['Source Serif 4', sourceSerif4GreekWghtNormal, '200 900', 'normal', RANGE5],
  ['Literata', literataGreekWghtItalic, '200 900', 'italic', RANGE4],
  ['Source Serif 4', sourceSerif4GreekWghtItalic, '200 900', 'italic', RANGE5],
  ['Literata', literataCyrillicWghtNormal, '200 900', 'normal', RANGE6],
  ['Source Serif 4', sourceSerif4CyrillicWghtNormal, '200 900', 'normal', RANGE7],
  ['Literata', literataCyrillicWghtItalic, '200 900', 'italic', RANGE6],
  ['Source Serif 4', sourceSerif4CyrillicWghtItalic, '200 900', 'italic', RANGE7],
  ['Atkinson Hyperlegible', atkinsonHyperlegibleLatin400Normal, '400', 'normal', RANGE8],
  ['Atkinson Hyperlegible', atkinsonHyperlegibleLatin400Italic, '400', 'italic', RANGE8],
  ['Atkinson Hyperlegible', atkinsonHyperlegibleLatin700Normal, '700', 'normal', RANGE8],
  ['Atkinson Hyperlegible', atkinsonHyperlegibleLatin700Italic, '700', 'italic', RANGE8],
  ['Atkinson Hyperlegible', atkinsonHyperlegibleLatinExt400Normal, '400', 'normal', RANGE9],
  ['Atkinson Hyperlegible', atkinsonHyperlegibleLatinExt400Italic, '400', 'italic', RANGE9],
  ['Atkinson Hyperlegible', atkinsonHyperlegibleLatinExt700Normal, '700', 'normal', RANGE9],
  ['Atkinson Hyperlegible', atkinsonHyperlegibleLatinExt700Italic, '700', 'italic', RANGE9],
];

let added = false;
/** Fetches what a font needs for these letters, in every way they are set. */
export async function readyFont(font: string[], letters: string) {
  if (!added) { added = true; for (const [family, url, weight, style, unicodeRange] of pieces) document.fonts.add(new FontFace(family, `url(${url})`, { weight, style, unicodeRange })); }
  // One that does not come is stood in for by a font of the device.
  await Promise.allSettled(font.map((one) => document.fonts.load(one, letters)));
}
