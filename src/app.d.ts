import type {ExperimentalFeatures} from '#lib/experimental.js';
import type {SessionUser} from '#lib/server/auth/index.js';
import type {HomeSession} from '#lib/server/auth/home-profiles.server.js';
declare global {namespace App {interface PageData extends ExperimentalFeatures { authArtwork?: string[] } interface PageState {/** The episode that is open as a card over the page of its show. */episodeCard?:string;shareDetails?:string;mediaDetailHref?:string;mediaDetailPlaybackId?:string;mediaDetailDepth?:number;settingsParentDepth?:number;settingsPreviousHref?:string;mediaDetailFromLink?:boolean;mediaDetailShelf?:{href:string;position:import('#lib/ui/shelf-position.js').ShelfPosition};friendsPopover?:boolean;notificationPopover?:boolean;streamsPopover?:boolean;notificationKind?:string} interface Locals {user:SessionUser|null;expiresAt:Date|null;setup:boolean;needsTmdb:boolean;home?:HomeSession;linkedHomes?:boolean}}}
export {};
