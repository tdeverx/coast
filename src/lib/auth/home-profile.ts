import type { MemberPreferences } from './invites';
import type { HomeJellyfinPolicy, JellyfinConfiguration } from './jellyfin-preset';
import type { FeatureChoices, FeaturePermissions, FeatureValues, HomeParts } from '../features';

export type ProfileArtwork = { name: string; image: string };

const avatarImages = 'https://raw.githubusercontent.com/cedev-1/jellyfin-avatars/1fe149a9ee11b58e99d5004ae060fc9bf6b6e268';

function avatarPack(folder: string, label: string, count: number, extension: string | ((number: number) => string)) {
  return {
    value: folder,
    label,
    batchSize: folder === 'Steam' ? 6 : 18,
    artwork: Array.from({ length: count }, (_, index) => {
      const number = index + 1;
      const fileExtension = typeof extension === 'string' ? extension : extension(number);
      return {
        name: `${label} avatar ${number}`,
        image: `${avatarImages}/${folder}/${folder}-${number}.${fileExtension}`,
      };
    }),
  };
}

// Xbox One uses three file extensions for the same numbered filenames.
const xboxJpeg = new Set([
  1, 4, 17, 30, 43, 56, 69, 82, 95, 108, 121, 133, 136, 148, 160, 172, 184, 196, 208, 220,
  224, 226, 228, 231, 233, 235, 237, 239, 241, 243, 245, 247, 249, 251, 254, 256, 258, 260,
  262, 264, 266, 268, 270, 273, 286, 299, 312, 325,
]);
const xboxJpg = new Set([2, 5, 18, 31, 44, 57, 70, 83, 96, 109, 134, 229, 252, 274, 287, 300, 313, 326]);
function xboxExtension(number: number) {
  if (xboxJpeg.has(number)) return 'jpeg';
  return xboxJpg.has(number) ? 'jpg' : 'png';
}

const disney = avatarPack('dp', 'Disney+', 210, 'png');
const netflix = avatarPack('nf', 'Netflix', 320, 'png');
const xbox = avatarPack('one', 'Xbox One', 337, xboxExtension);
const playstation = avatarPack('playstation', 'PlayStation', 386, 'png');
export const avatarPacks = [
  disney,
  netflix,
  xbox,
  playstation,
  avatarPack('pp', 'Paramount+', 138, 'png'),
  avatarPack('pv', 'Prime Video', 257, 'png'),
  avatarPack('Steam', 'Steam', 835, 'gif'),
  avatarPack('sonny', 'Sonny Angels', 26, 'jpg'),
];

export const ratings = [
  { id: 'none', label: 'No limit' },
  { id: 'all', label: 'All ages' },
  { id: '7', label: 'Up to 7+' },
  { id: '13', label: 'Up to 13+' },
  { id: '16', label: 'Up to 16+' },
] as const;

/** A Coast account's names. The nickname replaces the display name in the profile picker only. */
export type AccountNames = { username: string; displayName: string; nickname: string };
export type ProfileLibrary = { id: string; name: string; ownerHasAccess: boolean };
export type Profile = {
  id: string;
  name: string;
  artwork?: ProfileArtwork;
  locked: boolean;
  libraries: string[];
  maximumRating: (typeof ratings)[number]['id'];
  hideUnrated: boolean;
  /** The owner can use the account password instead of a PIN. */
  hasPassword?: boolean;
  /** The owner profile has no PIN, so it needs the account password. */
  passwordRequired?: boolean;
  unavailable?: boolean;
  jellyfinStatus?: string;
  access?: ManagedProfileAccess;
  promotion?: 'pending' | 'independent';
  linkedAccount?: { username: string };
  /** Until when they can take over the home, sent only to its owner. */
  handover?: string;
  /** The owner's own names, sent only to the owner's panel. */
  account?: AccountNames;
};

// Four of these are empty files and the fifth is the logo of an image host.
const showsNothing = new Set([5, 122, 139, 227, 247].map((number) => xbox.artwork[number - 1]!.image));
/** Whether a picture of a pack is there to pick. The others stay in their pack, so the rest keep their numbers and whoever has one keeps it. */
export const pickable = ({ image }: ProfileArtwork) => !showsNothing.has(image);

/** What someone can start with: everything in the packs that holds still. */
export const firstPictures = avatarPacks.filter(({ value }) => value !== 'Steam').flatMap(({ artwork }) => artwork.filter(pickable).map(({ image }) => image));
/** Nobody is without a picture. A new account or profile gets one of these, until they choose another. */
export const firstPicture = () => firstPictures[crypto.getRandomValues(new Uint32Array(1))[0]! % firstPictures.length]!;

export function packArtwork(image: string) {
  for (const pack of avatarPacks) {
    const artwork = pack.artwork.find(candidate => candidate.image === image);
    if (artwork) return artwork;
  }
}

export function profileArtwork(image: string | null | undefined): ProfileArtwork | undefined {
  return image ? packArtwork(image) ?? { name: 'Custom image', image } : undefined;
}

/** What a person can change about their own profile in a home. */
export type OwnProfile = {
  id: string;
  name: string;
  /** The home owner's name. */
  home: string;
  artwork?: ProfileArtwork;
  locked: boolean;
  managed: boolean;
  /** An admin, who keeps a PIN while they are in someone else's home. */
  mustLock?: boolean;
  /** Until when this person can take over the home. */
  handover?: string;
  /** Unset for a managed profile, which only has one name. */
  account?: AccountNames;
};
export type OwnProfileDraft = OwnProfile & { pin?: string };

/** What handing a home over does, before anyone says yes. Names and counts only: neither side sees the other's libraries. */
export type HandoverPreview = {
  /** Whoever has the home now, and whoever gets it. */
  from: string; to: string;
  until: string | null;
  /** Everyone without an account, and how many of their libraries the new owner can also share. */
  profiles: { name: string; libraries: number; kept: number }[];
  linked: number;
  stays: boolean;
  /** Why they can't be opened from a home, so leave it instead of staying in it: they own the server, have a second step, or are an admin without a PIN. */
  leaves?: 'server' | 'step' | 'pin';
  /** Whether whoever has it now has a PIN. Without one, everyone in the home can open their account from then on. */
  locked: boolean;
};

/** Someone the owner asked into their home, who has not answered yet. */
export type HomeAsked = { id: string; name: string; artwork?: ProfileArtwork; until: string };
/** A home someone was asked into. */
export type HomeInvited = { id: string; /** The home owner's name. */ home: string; artwork?: ProfileArtwork; until: string };
export type HomeInvitation = HomeInvited & {
  /** Who lives there, besides the owner. */
  people: { name: string; artwork?: ProfileArtwork }[];
  /** They have a PIN already, which comes along. */
  locked: boolean;
  /** An admin, who can't join without a PIN. */
  mustLock?: boolean;
  /** Why they can't say yes as things are, and what would change that. */
  why?: string;
};

export const primaryProfile = 'owner';

export type ManagedProfileAccess = {
  permissions: FeaturePermissions;
  preferences: FeatureChoices;
  /** What of the new interface is theirs. What isn't said is as it starts out. */
  parts?: Partial<HomeParts>;
  defaults: MemberPreferences;
  jellyfin: HomeJellyfinPolicy;
  jellyfinConfiguration?: Omit<JellyfinConfiguration,'EnableLocalPassword'>;
  jellyfinTimeZone?: string;
  expiresAt: string | null;
  suspended: boolean;
  adminSuspended?: boolean;
};
export type HomeAccessScope = {
  features: FeatureValues;
  expiresAt: string | null;
  maxBitrateMbps: number;
  allowTranscoding: boolean;
  sharedBitrateMbps?: number;
};
export function initialManagedAccess(): ManagedProfileAccess {
  return {permissions:{},preferences:{},defaults:{},jellyfin:{},expiresAt:null,suspended:false};
}

export type ProfileDraft = Profile & { pin?: string };
export type HomeMemberProof = { name: string; username: string; proof: string; artwork?: ProfileArtwork; /** The account already has a PIN, which it keeps. */ locked?: boolean; /** An admin, who can't join without one. */ mustLock?: boolean };
export type ProfileManagerActions = {
  save: (profile: ProfileDraft) => void | string | Promise<void | string>;
  verifyMember: (username: string, password: string) => HomeMemberProof | Promise<HomeMemberProof>;
  linkMember: (member: HomeMemberProof, pin?: string) => void | Promise<void>;
  unlink: (id: string) => void | Promise<void>;
  syncJellyfin?: (id: string) => Promise<void>;
  revokeSessions?: (id: string) => Promise<void>;
  cancelPromotion?: (id: string) => Promise<void>;
  promote: (profile: Profile) => string | void | Promise<string | void>;
  saveOwn?: (profile: OwnProfileDraft) => Promise<void>;
  leave?: (id: string) => Promise<void>;
};
