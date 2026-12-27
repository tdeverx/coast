import { avatarPacks, type Profile } from '#lib/auth/home-profile.js';
export { avatarPacks, ratings, type Profile, type ProfileArtwork } from '#lib/auth/home-profile.js';
const [disney, netflix, , playstation] = avatarPacks;

export const previewMembers = [
  { username: 'riley', name: 'Riley', artwork: netflix.artwork[107] },
  { username: 'casey', name: 'Casey', artwork: playstation.artwork[132] },
];
export const previewMemberPassword = 'PreviewOnly!';
export const previewOwnerPin = '1234';

export const ownerId = 'alex';
export function initialProfiles(): Profile[] {
  return [
    { id: ownerId, name: 'Alex', artwork: netflix.artwork[0], locked: true, libraries: ['movies', 'shows', 'music'], maximumRating: 'none', hideUnrated: false },
    { id: 'sam', name: 'Sam', artwork: disney.artwork[69], locked: false, libraries: ['movies', 'shows'], maximumRating: 'none', hideUnrated: false },
    { id: 'jamie', name: 'Jamie', artwork: playstation.artwork[260], locked: false, libraries: ['movies'], maximumRating: '7', hideUnrated: true },
  ];
}

export const libraries = [
  { id: 'movies', name: 'Movies', ownerHasAccess: true },
  { id: 'shows', name: 'TV Shows', ownerHasAccess: true },
  { id: 'music', name: 'Music', ownerHasAccess: true },
  { id: 'cinema', name: '4K Cinema', ownerHasAccess: false },
];
