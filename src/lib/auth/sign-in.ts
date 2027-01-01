import * as v from 'valibot';

/** How someone got in. */
export const signInMethods = ['password', 'email', 'passkey', 'invite', 'scan', 'discord'] as const;
export type SignInMethod = (typeof signInMethods)[number];
/** What is asked for after a password. */
export const secondSteps = ['app', 'email', 'recovery'] as const;
export type SecondStep = (typeof secondSteps)[number];
export const deviceKinds = ['computer', 'phone', 'tablet', 'tv', 'unknown'] as const;
export type DeviceKind = (typeof deviceKinds)[number];

export const emailSchema = v.pipe(v.string(), v.trim(), v.toLowerCase(), v.email('Enter an email address.'), v.maxLength(254));
/** Six digits. People copy them with a space or a dash in the middle. */
export const digitsSchema = v.pipe(v.string(), v.maxLength(20), v.transform((typed) => typed.replace(/[\s-]/g, '')), v.regex(/^\d{6}$/, 'Enter the six digits.'));
/** Letters that are not mixed up when someone writes them down. */
export const recoveryLetters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
/** So many of them, each as likely as the next: what lies past the last whole round is thrown away. */
export function plainCode(length: number) {
  let code = '';
  while (code.length < length) for (const byte of crypto.getRandomValues(new Uint8Array(16))) if (byte < recoveryLetters.length * 8 && code.length < length) code += recoveryLetters[byte % recoveryLetters.length];
  return code;
}
export const recoverySchema = v.pipe(v.string(), v.maxLength(40), v.transform((typed) => typed.toUpperCase().replace(/[^A-Z0-9]/g, '')),
  v.regex(new RegExp(`^[${recoveryLetters}]{10}$`), 'That is not a recovery code.'));

/** The code a new device shows, as someone types it. */
export const scanSchema = v.pipe(v.string(), v.maxLength(40), v.transform((typed) => typed.toUpperCase().replace(/[^A-Z0-9]/g, '')), v.regex(new RegExp(`^[${recoveryLetters}]{8}$`), 'That’s not a code from the sign-in page.'));
/** In two halves, so it is easier to compare and to type. */
export const spaced = (code: string) => `${code.slice(0, 4)} ${code.slice(4)}`;

/** What a browser calls itself, in words for a list of devices. It is only ever shown, never trusted. */
export function describeDevice(agent: string | null | undefined): { name: string; kind: DeviceKind } {
  const says = (agent ?? '').slice(0, 1000);
  const [, browser] = ([
    [/\b(?:Edg|EdgA|EdgiOS)\//, 'Edge'], [/\b(?:OPR|OPiOS)\//, 'Opera'], [/\bSamsungBrowser\//, 'Samsung Internet'], [/\b(?:Firefox|FxiOS)\//, 'Firefox'],
    [/\b(?:Chrome|CriOS|Chromium)\//, 'Chrome'], [/\bVersion\/[\d.]+.*Safari\//, 'Safari'],
  ] as const).find(([looks]) => looks.test(says)) ?? [];
  const [, system, kind] = ([
    [/\b(?:Apple ?TV|tvOS)\b/, 'Apple TV', 'tv'], [/\b(?:SMART-TV|SmartTV|Tizen|Web0S|webOS|Android TV|GoogleTV|BRAVIA|AFT[A-Z])/, 'TV', 'tv'],
    [/\biPhone\b/, 'iPhone', 'phone'], [/\biPad\b/, 'iPad', 'tablet'], [/\bAndroid\b.*\bMobile\b/, 'Android', 'phone'], [/\bAndroid\b/, 'Android', 'tablet'],
    [/\bCrOS\b/, 'ChromeOS', 'computer'], [/\bWindows\b/, 'Windows', 'computer'], [/\bMac(?:intosh| OS X)\b/, 'Mac', 'computer'], [/\bLinux\b/, 'Linux', 'computer'],
  ] as const).find(([looks]) => looks.test(says)) ?? [];
  return { name: browser && system ? `${browser} on ${system}` : browser ?? system ?? 'Unknown device', kind: kind ?? 'unknown' };
}

/** Where a form of the classic sign-in goes. An action takes the place of all that was asked for, so where to go after comes along. */
export function signInAction(action: 'password' | 'step' | 'other' | 'link', { searchParams }: { searchParams: Pick<URLSearchParams, 'get'> }) {
  const next = searchParams.get('next');
  return `?/${action}${next ? `&next=${encodeURIComponent(next)}` : ''}`;
}
