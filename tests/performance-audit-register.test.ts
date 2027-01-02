import { expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import register from '../docs/audits/2026-10-22-performance-followup/register.json';
import verification from '../docs/audits/2026-10-22-performance-followup/verification.json';
import manifest from '../package.json';
import accountSourceRefresh from '../docs/audits/2026-11-15-invite-accounts/source-refresh.json';
import inviteFollowupSourceRefresh from '../docs/audits/2026-11-15-invite-accounts/followup-source-refresh.json';
import housekeepingSourceRefresh from '../docs/audits/2026-11-15-app-housekeeping/source-refresh.json';
import recommendationSourceRefresh from '../docs/audits/2026-11-16-recommendation-feeds/source-refresh.json';
import providerRowsSourceRefresh from '../docs/audits/2026-11-16-provider-rows/source-refresh.json';
import viewportSourceRefresh from '../docs/audits/2026-11-16-provider-rows/viewport-source-refresh.json';
import pausedTrackingSourceRefresh from '../docs/audits/2026-11-17-paused-tracking/source-refresh.json';
import progressFollowupSourceRefresh from '../docs/audits/2026-11-17-paused-tracking/followup-source-refresh.json';
import menuReadRetrySourceRefresh from '../docs/audits/2026-11-17-menu-read-retry/source-refresh.json';
import menuTrackingSourceRefresh from '../docs/audits/2026-11-17-menu-tracking/source-refresh.json';
import menuRolloutSourceRefresh from '../docs/audits/2026-11-17-menu-rollout/source-refresh.json';
import menuRolloutFollowupSourceRefresh from '../docs/audits/2026-11-17-menu-rollout/followup-source-refresh.json';
import menuPlaybackEligibilitySourceRefresh from '../docs/audits/2026-11-17-menu-rollout/playback-eligibility-source-refresh.json';
import menuResolvedArtistSourceRefresh from '../docs/audits/2026-11-17-menu-rollout/resolved-artist-source-refresh.json';
import menuStatusFeedbackSourceRefresh from '../docs/audits/2026-11-17-menu-status-feedback/source-refresh.json';
import subtitlePlaybackSourceRefresh from '../docs/audits/2026-11-17-subtitle-playback/source-refresh.json';
import diagnosticsFollowupSourceRefresh from '../docs/audits/2026-11-17-diagnostics-followup/source-refresh.json';
import shelfSegmentsSourceRefresh from '../docs/audits/2026-11-18-shelf-segments/source-refresh.json';
import accessNotificationsSourceRefresh from '../docs/audits/2026-11-18-access-notifications/source-refresh.json';
import legacyIntegritySourceRefresh from '../docs/audits/2026-10-17-app-performance/legacy-integrity-source-refresh.json';
import progressSegmentsSourceRefresh from '../docs/audits/2026-11-19-progress-segments-source-refresh.json';

import unifiedProgressSourceRefresh from '../docs/audits/2026-11-19-unified-progress-source-refresh.json';

import metadataPrioritySourceRefresh from '../docs/audits/2026-11-19-metadata-priority-source-refresh.json';

import tasteProfileEntrySourceRefresh from '../docs/audits/2026-11-19-taste-profile-entry-source-refresh.json';
import liveErrorSourceRefresh from '../docs/audits/2026-11-20-live-error-followup-source-refresh.json';
import clearGlassSourceRefresh from '../docs/audits/2026-11-20-clear-glass-source-refresh.json';
import fullHistoryTasteSourceRefresh from '../docs/audits/2026-11-20-full-history-taste-source-refresh.json';
import providerDeliverySourceRefresh from '../docs/audits/2026-11-21-provider-delivery-source-refresh.json';
import traktFeatureSourceRefresh from '../docs/audits/2026-11-21-trakt-feature-permissions-source-refresh.json';
import tmdbOrderSetupSourceRefresh from '../docs/audits/2026-11-21-tmdb-episode-order-and-setup-source-refresh.json';
import playbackViewportCropSourceRefresh from '../docs/audits/2026-11-21-playback-viewport-crop-source-refresh.json';
import playbackSystemMediaSourceRefresh from '../docs/audits/2026-11-21-playback-system-media-source-refresh.json';
import automaticAnthologiesSourceRefresh from '../docs/audits/2026-11-22-automatic-anthologies-source-refresh.json';
import anthologyReplaySourceRefresh from '../docs/audits/2026-11-22-anthology-replay-source-refresh.json';
import tasteWeightsSourceRefresh from '../docs/audits/2026-11-22-taste-weights-source-refresh.json';
import tasteComparisonsSourceRefresh from '../docs/audits/2026-11-22-taste-comparisons-source-refresh.json';
import tasteRatingClaritySourceRefresh from '../docs/audits/2026-11-22-taste-rating-clarity-source-refresh.json';
import adminTasteBreakdownSourceRefresh from '../docs/audits/2026-11-22-admin-taste-breakdown-source-refresh.json';
import fixedTasteScaleSourceRefresh from '../docs/audits/2026-11-22-fixed-taste-scale-source-refresh.json';
import lightDarkGlassSourceRefresh from '../docs/audits/2026-11-22-light-dark-glass-source-refresh.json';
import tasteRatingInfluenceSourceRefresh from '../docs/audits/2026-11-22-taste-rating-influence-source-refresh.json';

import personalMatchSourceRefresh from '../docs/audits/2026-11-23-personal-match-source-refresh.json';
import loginReworkSourceRefresh from '../docs/audits/2026-11-23-login-rework-source-refresh.json';
import mainFollowupSourceRefresh from '../docs/audits/2026-11-23-main-followup-source-refresh.json';
import traktAncestorStatusRefresh from '../docs/audits/2026-11-23-trakt-ancestor-status-source-refresh.json';
import readerLibraryReviewRefresh from '../docs/audits/2026-11-23-reader-library-review-source-refresh.json';
import mergedReviewSourceRefresh from '../docs/audits/2026-11-23-merged-review-cleanup-source-refresh.json';
import mediaCardPersonaliseSourceRefresh from '../docs/audits/2026-11-24-media-card-personalise-source-refresh.json';
import cardHoverSourceRefresh from '../docs/audits/2026-11-25-card-hover-source-refresh.json';
import settingsSourceRefresh from '../docs/audits/2026-11-25-settings-feature-permissions-source-refresh.json';
import settingsRedesignGateRefresh from '../docs/audits/2026-11-25-settings-redesign-gate-source-refresh.json';
import inlineFieldRefresh from '../docs/audits/2026-11-28-inline-field-source-refresh.json';
import referenceEditorRefresh from '../docs/audits/2026-11-26-ui-reference-editor-source-refresh.json';
import appHousekeepingRefresh from '../docs/audits/2026-11-26-app-housekeeping-source-refresh.json';
import progressContinuationRefresh from '../docs/audits/2026-11-28-progress-continuation-performance-source-refresh.json';
import loadingPlaybackRefresh from '../docs/audits/2026-11-28-loading-playback-source-refresh.json';
import catalogueAuthorityRefresh from '../docs/audits/2026-11-28-catalogue-authority-source-refresh.json';
import traktCatalogueReviewRefresh from '../docs/audits/2026-11-28-trakt-catalogue-review-source-refresh.json';
import linkedWatchHistoryRefresh from '../docs/audits/2026-11-28-linked-watch-history-source-refresh.json';
import settingsSidebarDesignRefresh from '../docs/audits/2026-11-28-settings-sidebar-design-source-refresh.json';
import settingsSidebarPerformanceRefresh from '../docs/audits/2026-11-28-settings-sidebar-performance-source-refresh.json';
import comicAndInboxRecoveryRefresh from '../docs/audits/2026-11-28-comic-and-inbox-recovery-source-refresh.json';
import detailRouteRefresh from '../docs/audits/2026-11-29-detail-route-source-refresh.json';
import settingsDefaultRefresh from '../docs/audits/2026-11-29-settings-default-source-refresh.json';
import homeProfilesRefresh from '../docs/audits/2026-11-29-home-profiles-source-refresh.json';
import paginationAndScrimsRefresh from '../docs/audits/2026-11-29-trakt-pagination-scrims-source-refresh.json';
import shelfBulkSelectionRefresh from '../docs/audits/2026-11-29-shelf-bulk-selection-source-refresh.json';
import playbackDeliveryRefresh from '../docs/audits/2026-11-29-playback-delivery-source-refresh.json';
import progressAirtimeRefresh from '../docs/audits/2026-11-29-progress-airtime-source-refresh.json';
import requestDatesCardEdgeRefresh from '../docs/audits/2026-11-29-request-dates-card-edge-source-refresh.json';
import heroGradientSettingsSidebarRefresh from '../docs/audits/2026-11-30-hero-gradient-settings-sidebar-source-refresh.json';

import analyticsFoundationRefresh from '../docs/audits/2026-11-30-analytics-foundation-source-refresh.json';
import analyticsNoticeRefresh from '../docs/audits/2026-11-30-analytics-notice-source-refresh.json';
import quickAccessPlaybackRefresh from '../docs/audits/2026-12-02-quick-access-playback-source-refresh.json';
import profileSwitchRefresh from '../docs/audits/2026-12-02-profile-switch-source-refresh.json';
import settingsCleanupRefresh from '../docs/audits/2026-12-03-settings-cleanup-source-refresh.json';
import seasonalReferenceRefresh from '../docs/audits/2026-12-04-seasonal-reference-sidebar-source-refresh.json';
import rowArtworkReflectionsRefresh from '../docs/audits/2026-12-05-row-artwork-reflections-source-refresh.json';
import gameGroupsRefresh from '../docs/audits/2026-12-11-game-groups-source-refresh.json';
import backendQaRefresh from '../docs/audits/2026-12-11-backend-qa-source-refresh.json';
import pkcePlaybackRefresh from '../docs/audits/2026-12-11-pkce-short-playback-source-refresh.json';
import initialSyncContinuationReadingRefresh from '../docs/audits/2026-12-11-initial-sync-continuation-reading-source-refresh.json';
import postplayUpcomingRefresh from '../docs/audits/2026-12-11-postplay-upcoming-source-refresh.json';
import backendIntegrationRefresh from '../docs/audits/2026-12-11-backend-integration-source-refresh.json';
import providerDeadlinesRefresh from '../docs/audits/2026-12-11-provider-deadlines-source-refresh.json';
import finalIntegrationRefresh from '../docs/audits/2026-12-11-final-integration-source-refresh.json';

import jobPerformanceRefresh from '../docs/audits/2026-12-11-job-performance-source-refresh.json';
import dependencyUpgradeRefresh from '../docs/audits/2026-12-11-dependency-upgrade-source-refresh.json';

import coastalPackageRefresh from '../docs/audits/2026-12-25-coastal-package-source-refresh.json';
import classicShellRefresh from '../docs/audits/2026-12-25-classic-shell-source-refresh.json';
import interfaceSwitchRefresh from '../docs/audits/2026-12-25-interface-switch-source-refresh.json';
import forYouBadgesRefresh from '../docs/audits/2026-12-25-for-you-badges-source-refresh.json';
import titleAssessmentLookupsRefresh from '../docs/audits/2026-12-25-title-assessment-lookups-source-refresh.json';
import sidebarSearchRefresh from '../docs/audits/2026-12-25-sidebar-search-source-refresh.json';
import cardActionsRefresh from '../docs/audits/2026-12-25-card-actions-source-refresh.json';
import playerEngineRefresh from '../docs/audits/2026-12-25-player-engine-source-refresh.json';
import partyLineRefresh from '../docs/audits/2026-12-25-party-line-source-refresh.json';
import openStatusRefresh from '../docs/audits/2026-12-25-open-status-source-refresh.json';
import settingsPagesRefresh from '../docs/audits/2026-12-25-settings-pages-source-refresh.json';
import ownerAndGroupsRefresh from '../docs/audits/2026-12-25-owner-and-groups-source-refresh.json';
import peoplePagesRefresh from '../docs/audits/2026-12-25-people-pages-source-refresh.json';
import peopleGapsRefresh from '../docs/audits/2026-12-25-people-gaps-source-refresh.json';
import automationsRefresh from '../docs/audits/2026-12-26-automations-source-refresh.json';
import classicPeopleRemovedRefresh from '../docs/audits/2026-12-26-classic-people-removed-source-refresh.json';
import classicTimingRemovedRefresh from '../docs/audits/2026-12-26-classic-timing-removed-source-refresh.json';
import peopleAbilitiesRefresh from '../docs/audits/2026-12-26-people-abilities-source-refresh.json';
import heldRequestAnswersRefresh from '../docs/audits/2026-12-26-held-request-answers-source-refresh.json';
import epubIsbnRefresh from '../docs/audits/2026-12-26-epub-isbn-source-refresh.json';
import reviewFixesRefresh from '../docs/audits/2026-12-26-review-fixes-source-refresh.json';
import readerTurningRefresh from '../docs/audits/2026-12-26-reader-turning-source-refresh.json';
import partySyncRefresh from '../docs/audits/2026-12-28-party-sync-source-refresh.json';
import partySharedDefaultRefresh from '../docs/audits/2026-12-28-party-shared-default-source-refresh.json';
import motionRefresh from '../docs/audits/2026-12-28-continue-and-motion-source-refresh.json';
import conversationRefresh from '../docs/audits/2026-12-28-friends-conversations-source-refresh.json';
import listeningRefresh from '../docs/audits/2026-12-28-listening-places-source-refresh.json';
import profileTopRefresh from '../docs/audits/2026-12-29-profile-top-source-refresh.json';
import friendsHighlightsRefresh from '../docs/audits/2026-12-29-friends-highlights-source-refresh.json';
import wordRevisionsRefresh from '../docs/audits/2026-12-29-word-revisions-source-refresh.json';
import friendsHomeRefresh from '../docs/audits/2026-12-29-friends-home-source-refresh.json';
import profileRowsRefresh from '../docs/audits/2026-12-29-profile-comparisons-source-refresh.json';
import profileSheetRefresh from '../docs/audits/2026-12-29-profile-sheets-source-refresh.json';
import ratingRemovalRefresh from '../docs/audits/2026-12-29-rating-removal-source-refresh.json';
import preserveAnswersRefresh from '../docs/audits/2026-12-29-preserve-answers-source-refresh.json';
import answerNoticesRefresh from '../docs/audits/2026-12-29-answer-notices-source-refresh.json';
import commentEditRefresh from '../docs/audits/2026-12-29-comment-edit-source-refresh.json';
import commentControlsRefresh from '../docs/audits/2026-12-29-comment-controls-source-refresh.json';
import conversationReadRefresh from '../docs/audits/2026-12-29-conversation-refresh-source-refresh.json';
import unreadCountRefresh from '../docs/audits/2026-12-29-unread-count-source-refresh.json';
import conversationDocsRefresh from '../docs/audits/2026-12-29-conversation-docs-source-refresh.json';
import inboxPagesRefresh from '../docs/audits/2026-12-29-inbox-pages-source-refresh.json';
import audiobookReviewsRefresh from '../docs/audits/2026-12-29-audiobook-reviews-source-refresh.json';
import friendsMomentsRefresh from '../docs/audits/2026-12-29-friends-moments-source-refresh.json';
import longPlaylistsRefresh from '../docs/audits/2026-12-29-long-playlists-source-refresh.json';
import partySlowJumpsRefresh from '../docs/audits/2026-12-29-party-slow-jumps-source-refresh.json';
import titlePicturesRefresh from '../docs/audits/2026-12-29-title-pictures-source-refresh.json';
import requestsTogetherRefresh from '../docs/audits/2026-12-29-requests-together-source-refresh.json';
import sharedLibraryRefresh from '../docs/audits/2026-12-29-shared-library-source-refresh.json';
import partyOptionsRefresh from '../docs/audits/2026-12-29-party-options-source-refresh.json';
import searchRefresh from '../docs/audits/2026-12-29-search-source-refresh.json';
import tidyCopiesRefresh from '../docs/audits/2026-12-29-tidy-copies-source-refresh.json';
import requestsInterestRefresh from '../docs/audits/2026-12-29-requests-interest-source-refresh.json';
import comicCoversRefresh from '../docs/audits/2026-12-28-comic-covers-source-refresh.json';
import finishWatchingRefresh from '../docs/audits/2026-12-29-finish-watching-source-refresh.json';
import listsOnProfilesRefresh from '../docs/audits/2026-12-29-lists-on-profiles-source-refresh.json';
import versionTwoRefresh from '../docs/audits/2026-12-26-v02-source-refresh.json';
import partyPageRefresh from '../docs/audits/2026-12-26-party-page-source-refresh.json';
import signInRefresh from '../docs/audits/2026-12-27-sign-in-source-refresh.json';
import partyFailedPlayerRefresh from '../docs/audits/2026-12-27-party-failed-player-source-refresh.json';
import sharedLinkRefresh from '../docs/audits/2026-12-27-shared-link-source-refresh.json';
import playbackPagesRefresh from '../docs/audits/2026-12-27-jellyfin-playback-pages-source-refresh.json';
import libraryPagesRefresh from '../docs/audits/2026-12-28-library-pages-source-refresh.json';
import emailsRefresh from '../docs/audits/2026-12-28-emails-source-refresh.json';
import listPagesRefresh from '../docs/audits/2026-12-28-list-pages-source-refresh.json';
import chosenEmailsRefresh from '../docs/audits/2026-12-28-chosen-emails-source-refresh.json';
import partyPlannerRefresh from '../docs/audits/2026-12-28-party-planner-source-refresh.json';
import homeInvitationsRefresh from '../docs/audits/2026-12-28-home-invitations-source-refresh.json';
import leftOutPiecesRefresh from '../docs/audits/2026-12-28-left-out-pieces-source-refresh.json';
import rowStylesRefresh from '../docs/audits/2026-12-28-row-styles-source-refresh.json';
import stopSignalRefresh from '../docs/audits/2026-12-28-stop-signal-source-refresh.json';
import serverReadsRefresh from '../docs/audits/2026-12-28-server-reads-source-refresh.json';
import tasteMemoryRefresh from '../docs/audits/2026-12-28-taste-memory-source-refresh.json';
import backstageSidebarRefresh from '../docs/audits/2026-12-28-backstage-sidebar-source-refresh.json';
import rememberedMissesRefresh from '../docs/audits/2026-12-28-remembered-misses-source-refresh.json';
import saidOnceRefresh from '../docs/audits/2026-12-28-said-once-source-refresh.json';
import coreLayoutRefresh from '../docs/audits/2026-12-28-core-layout-source-refresh.json';
import onePageRefresh from '../docs/audits/2026-12-28-one-page-source-refresh.json';
import glassStopsRefresh from '../docs/audits/2026-12-28-glass-stops-source-refresh.json';
import sharedTasteRefresh from '../docs/audits/2026-12-28-shared-taste-source-refresh.json';
import earnedQuotaRefresh from '../docs/audits/2026-12-28-earned-quota-source-refresh.json';
import nextVersionRefresh from '../docs/audits/2026-12-28-next-version-source-refresh.json';
import wholeProgressRefresh from '../docs/audits/2026-12-28-whole-progress-source-refresh.json';
import audiobooksRefresh from '../docs/audits/2026-12-28-audiobooks-source-refresh.json';
import automationSubjectsRefresh from '../docs/audits/2026-12-28-automation-subjects-source-refresh.json';
import endlessRowsRefresh from '../docs/audits/2026-12-28-endless-rows-source-refresh.json';
import mediaTypesRefresh from '../docs/audits/2026-12-28-media-types-source-refresh.json';
import sharedMusicRowsRefresh from '../docs/audits/2026-12-28-shared-music-rows-source-refresh.json';
import mediaBarRefresh from '../docs/audits/2026-12-28-media-bar-source-refresh.json';
import blackAndWhiteRefresh from '../docs/audits/2026-12-28-black-and-white-source-refresh.json';
import greyPlacesRefresh from '../docs/audits/2026-12-28-black-and-white-places-source-refresh.json';
import versionFourRefresh from '../docs/audits/2026-12-27-v04-source-refresh.json';
import automationSettingsRefresh from '../docs/audits/2026-12-28-automation-settings-source-refresh.json';
import universesRefresh from '../docs/audits/2026-12-27-universes-source-refresh.json';
import worldsRefresh from '../docs/audits/2026-12-28-worlds-source-refresh.json';
import serverWebhooksRefresh from '../docs/audits/2026-12-28-server-webhooks-source-refresh.json';
import betterRequestsRefresh from '../docs/audits/2026-12-27-better-requests-source-refresh.json';
import calmNoticesRefresh from '../docs/audits/2026-12-27-calm-notices-source-refresh.json';
import oneShowRowRefresh from '../docs/audits/2026-12-27-one-show-row-source-refresh.json';
import titlePagesRefresh from '../docs/audits/2026-12-27-title-pages-source-refresh.json';
import makerPagesRefresh from '../docs/audits/2026-12-27-maker-pages-source-refresh.json';
import weekAndBeforeRefresh from '../docs/audits/2026-12-27-week-and-before-source-refresh.json';
import keptRefresh from '../docs/audits/2026-12-27-kept-source-refresh.json';
import homesRefresh from '../docs/audits/2026-12-27-homes-source-refresh.json';
import partyClockRefresh from '../docs/audits/2026-12-27-party-transcode-clock-source-refresh.json';
import partyTranscodeRefresh from '../docs/audits/2026-12-26-party-transcode-source-refresh.json';
import pillReaderRefresh from '../docs/audits/2026-12-26-pill-reader-source-refresh.json';
import artworkCopiesRefresh from '../docs/audits/2026-12-26-artwork-copies-source-refresh.json';
import playerControlsRefresh from '../docs/audits/2026-12-26-player-controls-source-refresh.json';
import plainAddressIdsRefresh from '../docs/audits/2026-12-26-plain-address-ids-source-refresh.json';
import sharedRootAnswerRefresh from '../docs/audits/2026-12-26-shared-root-answer-source-refresh.json';
import partyJoinPlaceRefresh from '../docs/audits/2026-12-26-party-join-place-source-refresh.json';
import friendHeadsRefresh from '../docs/audits/2026-12-27-friend-heads-source-refresh.json';
import serverSpeedRefresh from '../docs/audits/2026-12-26-server-speed-and-restore-source-refresh.json';
import homeSelfManagementRefresh from '../docs/audits/2026-12-23-home-self-management-source-refresh.json';
import providerScalingRefresh from '../docs/audits/2026-12-14-provider-scaling-source-refresh.json';
import memberDispatchRefresh from '../docs/audits/2026-12-14-member-dispatch-source-refresh.json';
import memberReadRefresh from '../docs/audits/2026-12-14-member-read-source-refresh.json';
import groupedMemberRefresh from '../docs/audits/2026-12-14-grouped-member-source-refresh.json';
import parentReceiptsRefresh from '../docs/audits/2026-12-13-parent-receipts-source-refresh.json';
import coldGroupsRefresh from '../docs/audits/2026-12-13-cold-groups-source-refresh.json';
import memberBootstrapRefresh from '../docs/audits/2026-12-13-member-bootstrap-source-refresh.json';
import jellyfinParentRefresh from '../docs/audits/2026-12-13-jellyfin-parent-source-refresh.json';
import jellyfinPacingRefresh from '../docs/audits/2026-12-13-jellyfin-pacing-source-refresh.json';
import orderHistoryRefresh from '../docs/audits/2026-12-13-order-history-source-refresh.json';
import fiveUiFixesRefresh from '../docs/audits/2026-12-13-five-ui-fixes-source-refresh.json';
import adminSetupRefresh from '../docs/audits/2026-12-13-admin-setup-source-refresh.json';
import socialArtworkRefresh from '../docs/audits/2026-12-13-social-artwork-source-refresh.json';
import feedbackOccurrenceRefresh from '../docs/audits/2026-12-13-feedback-occurrence-source-refresh.json';
import traktResumeRefresh from '../docs/audits/2026-12-13-trakt-resume-source-refresh.json';
import invitationDetailsRefresh from '../docs/audits/2026-12-13-invitation-details-source-refresh.json';
import guestInvitationsRefresh from '../docs/audits/2026-12-13-guest-invitations-source-refresh.json';
import feedbackReceiptsRefresh from '../docs/audits/2026-12-13-feedback-receipts-source-refresh.json';
import providerParityRefresh from '../docs/audits/2026-12-13-provider-parity-source-refresh.json';
import terminalPauseRefresh from '../docs/audits/2026-12-13-terminal-pause-source-refresh.json';
import providerAcceptanceRefresh from '../docs/audits/2026-12-13-provider-acceptance-source-refresh.json';
import comicSetupRefresh from '../docs/audits/2026-12-13-comic-setup-source-refresh.json';
import providerFollowupRefresh from '../docs/audits/2026-12-13-provider-followup-source-refresh.json';
import followupRefresh from '../docs/audits/2026-12-13-mini-followup-source-refresh.json';
import auditRepairsRefresh from '../docs/audits/2026-12-12-audit-repairs-source-refresh.json';
import audiobooksLeftOutRefresh from '../docs/audits/2026-12-29-audiobooks-left-out-source-refresh.json';
import contextRequestsRefresh from '../docs/audits/2026-12-29-context-requests-source-refresh.json';
import requestRemovalRefresh from '../docs/audits/2026-12-29-request-removal-source-refresh.json';
import homeLimitsRefresh from '../docs/audits/2026-12-29-home-profiles-source-refresh.json';
import linkPartyRefresh from '../docs/audits/2026-12-29-link-party-source-refresh.json';
import tasteSaidRefresh from '../docs/audits/2026-12-29-taste-said-source-refresh.json';
import homeTasteRefresh from '../docs/audits/2026-12-29-home-taste-source-refresh.json';
import titleReportsRefresh from '../docs/audits/2026-12-29-title-reports-source-refresh.json';
import awardStudioRefresh from '../docs/audits/2026-12-29-award-studio-source-refresh.json';
import playerPagesRefresh from '../docs/audits/2026-12-29-player-pages-source-refresh.json';
import homeAdminsRefresh from '../docs/audits/2026-12-29-home-admins-source-refresh.json';
import askAgainRefresh from '../docs/audits/2026-12-29-ask-again-source-refresh.json';
import titleWordsRefresh from '../docs/audits/2026-12-29-title-words-source-refresh.json';
import welcomeBackRefresh from '../docs/audits/2026-12-29-welcome-back-source-refresh.json';
import firstPictureRefresh from '../docs/audits/2026-12-29-first-picture-source-refresh.json';
import tasteRowsRefresh from '../docs/audits/2026-12-29-taste-rows-source-refresh.json';
import tasteTrainingRefresh from '../docs/audits/2026-12-30-taste-training-source-refresh.json';
import tasteRankRefresh from '../docs/audits/2026-12-30-taste-rank-source-refresh.json';
import tastePatternsRefresh from '../docs/audits/2026-12-30-taste-patterns-source-refresh.json';
import tasteDirectionsRefresh from '../docs/audits/2026-12-30-taste-directions-source-refresh.json';
import tasteTopicsRefresh from '../docs/audits/2026-12-30-taste-topics-source-refresh.json';
import tasteTransferRefresh from '../docs/audits/2026-12-30-taste-transfer-source-refresh.json';
import tasteBenchmarkRefresh from '../docs/audits/2026-12-30-taste-benchmark-source-refresh.json';
import tasteConfirmationRefresh from '../docs/audits/2026-12-30-taste-confirmation-source-refresh.json';
import peopleCreditsRefresh from '../docs/audits/2026-12-30-people-credits-source-refresh.json';
import peopleActorsRefresh from '../docs/audits/2026-12-30-people-actors-source-refresh.json';
import peopleControlRefresh from '../docs/audits/2026-12-30-people-control-source-refresh.json';
import peopleSearchRefresh from '../docs/audits/2026-12-30-people-search-source-refresh.json';
import peopleReasonsRefresh from '../docs/audits/2026-12-30-people-reasons-source-refresh.json';
import peopleTitlesRefresh from '../docs/audits/2026-12-30-people-titles-source-refresh.json';
import peopleControlsRefresh from '../docs/audits/2026-12-30-people-controls-source-refresh.json';
import peoplePinStateRefresh from '../docs/audits/2026-12-30-people-pin-state-source-refresh.json';
import peopleManageRefresh from '../docs/audits/2026-12-30-people-manage-source-refresh.json';
import peoplePeopleSearchRefresh from '../docs/audits/2026-12-30-people-people-search-source-refresh.json';
import peopleEnsembleRolesRefresh from '../docs/audits/2026-12-30-people-ensemble-roles-source-refresh.json';
import peopleIdentityChoiceRefresh from '../docs/audits/2026-12-30-people-identity-choice-source-refresh.json';
import peopleCastMemoryRefresh from '../docs/audits/2026-12-30-people-cast-memory-source-refresh.json';
import peopleCastFitRefresh from '../docs/audits/2026-12-30-people-cast-fit-source-refresh.json';
import peoplePendingMatchesRefresh from '../docs/audits/2026-12-30-people-pending-matches-source-refresh.json';
import peopleTitleAnswersRefresh from '../docs/audits/2026-12-30-people-title-answers-source-refresh.json';
import peopleHomeListsRefresh from '../docs/audits/2026-12-30-people-home-lists-source-refresh.json';
import peopleAdminFeaturesRefresh from '../docs/audits/2026-12-30-people-admin-features-source-refresh.json';
import peopleAnswerHoldoutRefresh from '../docs/audits/2026-12-30-people-answer-holdout-source-refresh.json';
import peoplePinsOutRefresh from '../docs/audits/2026-12-30-people-pins-out-source-refresh.json';
import peopleMatchNoteRefresh from '../docs/audits/2026-12-30-people-match-note-source-refresh.json';
import peopleLeaseRefresh from '../docs/audits/2026-12-30-people-lease-source-refresh.json';
import peoplePinsWeekendRefresh from '../docs/audits/2026-12-30-people-pins-weekend-source-refresh.json';
import peopleProviderPinRefresh from '../docs/audits/2026-12-30-people-provider-pin-source-refresh.json';
import peopleAdminOwnerRefresh from '../docs/audits/2026-12-30-people-admin-owner-source-refresh.json';
import topicsNamesRefresh from '../docs/audits/2026-12-30-topics-names-source-refresh.json';
import topicsTasteRefresh from '../docs/audits/2026-12-30-topics-taste-source-refresh.json';
import topicsSplitRefresh from '../docs/audits/2026-12-30-topics-split-source-refresh.json';
import topicsCatalogueRefresh from '../docs/audits/2026-12-30-topics-catalogue-source-refresh.json';
import topicsRowsRefresh from '../docs/audits/2026-12-30-topics-rows-source-refresh.json';
import topicsLabelsRefresh from '../docs/audits/2026-12-30-topics-labels-source-refresh.json';
import topicsPagesRefresh from '../docs/audits/2026-12-30-topics-pages-source-refresh.json';
import topicsReasonsRefresh from '../docs/audits/2026-12-30-topics-reasons-source-refresh.json';
import topicsShelvesRefresh from '../docs/audits/2026-12-30-topics-shelves-source-refresh.json';
import versionNumberRefresh from '../docs/audits/2026-12-30-v0-11-version-source-refresh.json';
import requestStandingRefresh from '../docs/audits/2026-12-30-request-standing-source-refresh.json';
import collectionRowsRefresh from '../docs/audits/2026-12-30-collection-rows-source-refresh.json';
import joiningByInviteRefresh from '../docs/audits/2026-12-30-joining-by-invite-source-refresh.json';
import searchRowsReloadRefresh from '../docs/audits/2026-12-30-search-rows-reload-source-refresh.json';
import tasksAsAutomationsRefresh from '../docs/audits/2026-12-30-tasks-as-automations-source-refresh.json';
import busyServerCreditsRefresh from '../docs/audits/2026-12-30-busy-server-credits-source-refresh.json';
import versionTwelveRefresh from '../docs/audits/2026-12-30-v0-12-version-source-refresh.json';
import versionTwelvePiecesRefresh from '../docs/audits/2026-12-30-v0-12-pieces-source-refresh.json';
import afterWatchingRefresh from '../docs/audits/2026-12-31-after-watching-source-refresh.json';
import versionThirteenPiecesRefresh from '../docs/audits/2026-12-31-v0-13-pieces-source-refresh.json';
import creditsChapterRefresh from '../docs/audits/2026-12-31-credits-chapter-source-refresh.json';
import goneCollectionsRefresh from '../docs/audits/2026-12-31-gone-collections-source-refresh.json';
import versionThirteenLatePiecesRefresh from '../docs/audits/2026-12-31-v0-13-late-pieces-source-refresh.json';
import versionFourteenPiecesRefresh from '../docs/audits/2026-12-31-v0-14-pieces-source-refresh.json';
import partyHitchesRefresh from '../docs/audits/2026-12-31-v0-14-1-party-hitches-source-refresh.json';
import seasonsAndRequestsRefresh from '../docs/audits/2026-12-31-v0-14-2-seasons-and-requests-source-refresh.json';
import piecesOf0143Refresh from '../docs/audits/2026-12-31-v0-14-3-pieces-source-refresh.json';
import piecesOf0144Refresh from '../docs/audits/2026-12-31-v0-14-4-pieces-source-refresh.json';
import piecesOf0145Refresh from '../docs/audits/2026-12-31-v0-14-5-pieces-source-refresh.json';
import piecesOf0146Refresh from '../docs/audits/2027-01-01-v0-14-6-pieces-source-refresh.json';
import piecesOf0147Refresh from '../docs/audits/2027-01-01-v0-14-7-pieces-source-refresh.json';
import piecesOf0148Refresh from '../docs/audits/2027-01-01-v0-14-8-pieces-source-refresh.json';
import clubsOf0150Refresh from '../docs/audits/2027-01-01-v0-15-0-clubs-source-refresh.json';
import piecesOf0151Refresh from '../docs/audits/2027-01-01-v0-15-1-pieces-source-refresh.json';
import piecesOf0152Refresh from '../docs/audits/2027-01-01-v0-15-2-pieces-source-refresh.json';
import piecesOf0153Refresh from '../docs/audits/2027-01-01-v0-15-3-pieces-source-refresh.json';
import piecesOf0154Refresh from '../docs/audits/2027-01-02-v0-15-4-pieces-source-refresh.json';

type SourceRefresh = {previous: string; current: string};
const sourceReceipts = [accountSourceRefresh, inviteFollowupSourceRefresh, housekeepingSourceRefresh, recommendationSourceRefresh, providerRowsSourceRefresh, viewportSourceRefresh, pausedTrackingSourceRefresh, progressFollowupSourceRefresh, menuReadRetrySourceRefresh, menuTrackingSourceRefresh, menuRolloutSourceRefresh, menuRolloutFollowupSourceRefresh, menuPlaybackEligibilitySourceRefresh, menuResolvedArtistSourceRefresh, menuStatusFeedbackSourceRefresh, subtitlePlaybackSourceRefresh, diagnosticsFollowupSourceRefresh, shelfSegmentsSourceRefresh, accessNotificationsSourceRefresh, legacyIntegritySourceRefresh, progressSegmentsSourceRefresh, unifiedProgressSourceRefresh, metadataPrioritySourceRefresh, tasteProfileEntrySourceRefresh, liveErrorSourceRefresh, clearGlassSourceRefresh, fullHistoryTasteSourceRefresh, providerDeliverySourceRefresh, traktFeatureSourceRefresh, tmdbOrderSetupSourceRefresh, playbackViewportCropSourceRefresh, playbackSystemMediaSourceRefresh, automaticAnthologiesSourceRefresh, anthologyReplaySourceRefresh, tasteWeightsSourceRefresh, tasteComparisonsSourceRefresh, tasteRatingClaritySourceRefresh, adminTasteBreakdownSourceRefresh, fixedTasteScaleSourceRefresh, tasteRatingInfluenceSourceRefresh, lightDarkGlassSourceRefresh];
const sourceRefreshes: readonly Readonly<Record<string, SourceRefresh>>[] = [...sourceReceipts, personalMatchSourceRefresh, loginReworkSourceRefresh, mainFollowupSourceRefresh, traktAncestorStatusRefresh, readerLibraryReviewRefresh, mergedReviewSourceRefresh, mediaCardPersonaliseSourceRefresh, cardHoverSourceRefresh, settingsSourceRefresh, settingsRedesignGateRefresh, appHousekeepingRefresh, referenceEditorRefresh, inlineFieldRefresh, progressContinuationRefresh, loadingPlaybackRefresh, catalogueAuthorityRefresh, traktCatalogueReviewRefresh, linkedWatchHistoryRefresh, settingsSidebarDesignRefresh, settingsSidebarPerformanceRefresh, comicAndInboxRecoveryRefresh, homeProfilesRefresh, settingsDefaultRefresh, detailRouteRefresh, paginationAndScrimsRefresh, shelfBulkSelectionRefresh, playbackDeliveryRefresh, progressAirtimeRefresh, requestDatesCardEdgeRefresh, heroGradientSettingsSidebarRefresh, analyticsFoundationRefresh, analyticsNoticeRefresh, quickAccessPlaybackRefresh, profileSwitchRefresh, settingsCleanupRefresh, seasonalReferenceRefresh, rowArtworkReflectionsRefresh, gameGroupsRefresh, backendQaRefresh, pkcePlaybackRefresh, initialSyncContinuationReadingRefresh, postplayUpcomingRefresh, backendIntegrationRefresh, providerDeadlinesRefresh, finalIntegrationRefresh, dependencyUpgradeRefresh, jobPerformanceRefresh, auditRepairsRefresh, followupRefresh, providerFollowupRefresh, comicSetupRefresh, providerAcceptanceRefresh, terminalPauseRefresh, providerParityRefresh, orderHistoryRefresh, fiveUiFixesRefresh, adminSetupRefresh, socialArtworkRefresh, feedbackOccurrenceRefresh, traktResumeRefresh, feedbackReceiptsRefresh, guestInvitationsRefresh, invitationDetailsRefresh, jellyfinPacingRefresh, jellyfinParentRefresh, memberBootstrapRefresh, coldGroupsRefresh, parentReceiptsRefresh, groupedMemberRefresh, memberReadRefresh, memberDispatchRefresh, providerScalingRefresh, homeSelfManagementRefresh, coastalPackageRefresh, classicShellRefresh, interfaceSwitchRefresh, forYouBadgesRefresh, titleAssessmentLookupsRefresh, sidebarSearchRefresh, cardActionsRefresh, playerEngineRefresh, partyLineRefresh, openStatusRefresh, settingsPagesRefresh, ownerAndGroupsRefresh, peoplePagesRefresh, peopleGapsRefresh, automationsRefresh, classicPeopleRemovedRefresh, classicTimingRemovedRefresh, peopleAbilitiesRefresh, heldRequestAnswersRefresh, epubIsbnRefresh, reviewFixesRefresh, readerTurningRefresh, plainAddressIdsRefresh, sharedRootAnswerRefresh, partyJoinPlaceRefresh, pillReaderRefresh, partyPageRefresh, serverSpeedRefresh, partyTranscodeRefresh, playerControlsRefresh, artworkCopiesRefresh, partyClockRefresh, versionTwoRefresh, friendHeadsRefresh, signInRefresh, homesRefresh, keptRefresh, weekAndBeforeRefresh, makerPagesRefresh, titlePagesRefresh, oneShowRowRefresh, calmNoticesRefresh, betterRequestsRefresh, universesRefresh, playbackPagesRefresh, sharedLinkRefresh, partyFailedPlayerRefresh, libraryPagesRefresh, emailsRefresh, worldsRefresh, listPagesRefresh, serverWebhooksRefresh, partyPlannerRefresh, homeInvitationsRefresh, leftOutPiecesRefresh, chosenEmailsRefresh, versionFourRefresh, partySyncRefresh, rowStylesRefresh, nextVersionRefresh, automationSettingsRefresh, blackAndWhiteRefresh, mediaBarRefresh, greyPlacesRefresh, automationSubjectsRefresh, endlessRowsRefresh, mediaTypesRefresh, sharedMusicRowsRefresh, stopSignalRefresh, wholeProgressRefresh, audiobooksRefresh, serverReadsRefresh, tasteMemoryRefresh, backstageSidebarRefresh, rememberedMissesRefresh, sharedTasteRefresh, saidOnceRefresh, earnedQuotaRefresh, coreLayoutRefresh, onePageRefresh, glassStopsRefresh, partySharedDefaultRefresh, motionRefresh, conversationRefresh, listeningRefresh, profileTopRefresh, friendsHighlightsRefresh, wordRevisionsRefresh, friendsHomeRefresh, profileRowsRefresh, profileSheetRefresh, ratingRemovalRefresh, preserveAnswersRefresh, answerNoticesRefresh, commentEditRefresh, commentControlsRefresh, conversationReadRefresh, unreadCountRefresh, conversationDocsRefresh, inboxPagesRefresh, audiobookReviewsRefresh, friendsMomentsRefresh, longPlaylistsRefresh, partySlowJumpsRefresh, titlePicturesRefresh, requestsTogetherRefresh, sharedLibraryRefresh, partyOptionsRefresh, searchRefresh, tidyCopiesRefresh, requestsInterestRefresh, comicCoversRefresh, contextRequestsRefresh, finishWatchingRefresh, listsOnProfilesRefresh, audiobooksLeftOutRefresh, requestRemovalRefresh, homeLimitsRefresh, linkPartyRefresh, tasteSaidRefresh, homeTasteRefresh, titleReportsRefresh, awardStudioRefresh, playerPagesRefresh, homeAdminsRefresh, askAgainRefresh, titleWordsRefresh, welcomeBackRefresh, firstPictureRefresh, tasteRowsRefresh, tasteTrainingRefresh, tasteRankRefresh, tastePatternsRefresh, tasteDirectionsRefresh, tasteTopicsRefresh, tasteTransferRefresh, tasteBenchmarkRefresh, tasteConfirmationRefresh, peopleCreditsRefresh, peopleActorsRefresh, peopleControlRefresh, peopleSearchRefresh, peopleReasonsRefresh, peopleTitlesRefresh, peopleControlsRefresh, peoplePinStateRefresh, peopleManageRefresh, peoplePeopleSearchRefresh, peopleEnsembleRolesRefresh, peopleIdentityChoiceRefresh, peopleCastMemoryRefresh, peopleCastFitRefresh, peoplePendingMatchesRefresh, peopleTitleAnswersRefresh, peopleHomeListsRefresh, peopleAdminFeaturesRefresh, peopleAnswerHoldoutRefresh, peoplePinsOutRefresh, peopleMatchNoteRefresh, peopleLeaseRefresh, peoplePinsWeekendRefresh, peopleProviderPinRefresh, peopleAdminOwnerRefresh, topicsNamesRefresh, topicsTasteRefresh, topicsSplitRefresh, topicsCatalogueRefresh, topicsRowsRefresh, topicsLabelsRefresh, topicsPagesRefresh, topicsReasonsRefresh, topicsShelvesRefresh, versionNumberRefresh, requestStandingRefresh, collectionRowsRefresh, joiningByInviteRefresh, searchRowsReloadRefresh, tasksAsAutomationsRefresh, busyServerCreditsRefresh, versionTwelveRefresh, versionTwelvePiecesRefresh, afterWatchingRefresh, versionThirteenPiecesRefresh, creditsChapterRefresh, goneCollectionsRefresh, versionThirteenLatePiecesRefresh, versionFourteenPiecesRefresh, partyHitchesRefresh, seasonsAndRequestsRefresh, piecesOf0143Refresh, piecesOf0144Refresh, piecesOf0145Refresh, piecesOf0146Refresh, piecesOf0147Refresh, piecesOf0148Refresh, clubsOf0150Refresh, piecesOf0151Refresh, piecesOf0152Refresh, piecesOf0153Refresh, piecesOf0154Refresh].map(receipt => receipt.files);

const movedSources: Readonly<Record<string, SourceRefresh & { path: string }>> = { ...appHousekeepingRefresh.movedFiles, ...traktCatalogueReviewRefresh.movedFiles, ...seasonalReferenceRefresh.movedFiles, ...classicShellRefresh.movedFiles };

async function expectCurrentSource(path: string, historicalHash: string, detail: string): Promise<void> {
  // Walk only exact predecessor pins. Dated hosted receipts keep their own epoch.
  const expected = sourceRefreshes.reduce((hash, files) => files[path]?.previous === hash ? files[path].current : hash, historicalHash);
  const retired: Readonly<Record<string, string>> = {...tasteProfileEntrySourceRefresh.retiredFiles, ...personalMatchSourceRefresh.retiredFiles, ...inlineFieldRefresh.retiredFiles, ...settingsDefaultRefresh.retiredFiles, ...detailRouteRefresh.retiredFiles, ...dependencyUpgradeRefresh.retiredFiles, ...homeSelfManagementRefresh.retiredFiles, ...pillReaderRefresh.retiredFiles, ...versionFourteenPiecesRefresh.retiredFiles};
  if (retired[path] === expected) {
    expect(await Bun.file(path).exists(), `${path}: covered by a reviewed source retirement`).toBe(false);
    return;
  }
  const moved = movedSources[path];
  if (moved?.previous === expected) {
    expect(await Bun.file(path).exists(), `${path}: covered by a reviewed source move`).toBe(false);
    return expectCurrentSource(moved.path, moved.current, detail);
  }
  const actual = createHash('sha256').update(await Bun.file(path).bytes()).digest('hex');
  expect(actual, `${path}: ${detail}`).toBe(expected);
}

test('automatic anthology grouping retains its scoped catalogue and sync evidence', async () => {
  const review = automaticAnthologiesSourceRefresh;
  expect(review.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries(review.files))
    await expectCurrentSource(path, pin.current, 'Review attribution, exact provider targets and bounded grouping.');
  for (const [path, hash] of Object.entries(review.supportingFiles))
    await expectCurrentSource(path, hash, 'Review the atomic anthology placement and ownership rules.');
  await expectCurrentSource(review.report, review.reportSha256, 'Review the verification boundaries.');
});

test('Taste comparisons retain the evidence for a bounded private score adjustment', async () => {
  const review = tasteComparisonsSourceRefresh;
  expect(review.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries(review.files))
    await expectCurrentSource(path, pin.current, 'Review the ratings comparison and score publication.');
  for (const [path, hash] of Object.entries(review.supportingFiles))
    await expectCurrentSource(path, hash, 'Review the bounded rating fit.');
});

test('admin Taste calculations retain their scoped diagnostic and verification', async () => {
  const review = adminTasteBreakdownSourceRefresh;
  expect(review.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries(review.files))
    await expectCurrentSource(path, pin.current, 'Review the diagnostic scope and calculation.');
  for (const [path, hash] of Object.entries(review.supportingFiles))
    await expectCurrentSource(path, hash, 'Review the admin breakdown presentation.');
});

test('per-feature Trakt permissions retain their scoped verification', async () => {
  const review = traktFeatureSourceRefresh;
  expect(review.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries(review.files))
    await expectCurrentSource(path, pin.current, 'Review the Trakt feature permission change.');
  for (const [path, hash] of Object.entries(review.supportingFiles))
    await expectCurrentSource(path, hash, 'Review the Trakt permission migration.');
  await expectCurrentSource(review.report, review.reportSha256, 'Review the permission verification scope.');
});

test('TMDB episode ordering and setup retain their scoped verification', async () => {
  const review = tmdbOrderSetupSourceRefresh;
  expect(review.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries(review.files))
    await expectCurrentSource(path, pin.current, 'Review the episode reorder and TMDB setup requirements.');
  for (const [path, hash] of Object.entries(review.supportingFiles))
    await expectCurrentSource(path, hash, 'Review how setup interprets TMDB credentials.');
});

test('provider delivery and directional consent retain their scoped verification', async () => {
  const review = providerDeliverySourceRefresh;
  expect(review.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries(review.files))
    await expectCurrentSource(path, pin.current, 'Review the provider delivery or consent change.');
  for (const [path, pin] of Object.entries(review.supportingFiles))
    await expectCurrentSource(path, pin, 'Review the supporting permission and provider regression coverage.');
  await expectCurrentSource(review.report, review.reportSha256, 'Review the provider verification boundaries.');
});

test('full-history taste and admin diagnostics retain their scoped review', async () => {
  const review = fullHistoryTasteSourceRefresh;
  expect(review.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries(review.files))
    await expectCurrentSource(path, pin.previous, 'Review taste calculation, access and request lifetime.');
  for (const [path, hash] of Object.entries(review.supportingFiles))
    await expectCurrentSource(path, hash, 'Review the taste migration, scoring and regression coverage.');
  await expectCurrentSource(review.report, review.reportSha256, 'Check the local taste measurements and their limits.');
});

test('menu status and feedback changes retain their own bounded acceptance epoch', async () => {
  expect(menuStatusFeedbackSourceRefresh.epoch).toBe('menu-status-feedback-followup-2026-11-17');
  expect(menuStatusFeedbackSourceRefresh.baseline).toBe('b76964dc05680bbd7d4eca2c47291ea8b07ed814');
  expect(menuStatusFeedbackSourceRefresh.blanketAcceptance).toBe(false);
  expect(menuStatusFeedbackSourceRefresh.sourceFrozen).toBe(true);
  const files: Readonly<Record<string,SourceRefresh>> = menuStatusFeedbackSourceRefresh.files;
  for(const [path,pin] of Object.entries(files))
    await expectCurrentSource(path,pin.current,'Review covered request status, icon layout and notification delivery ownership.');
  const supportingFiles: Readonly<Record<string,string>> = menuStatusFeedbackSourceRefresh.supportingFiles;
  for(const [path,hash] of Object.entries(supportingFiles))
    await expectCurrentSource(path,hash,'Review the new feedback and rendered/lifetime regression evidence.');
  const report=await Bun.file(menuStatusFeedbackSourceRefresh.report).text();
  for(const scope of ['b76964d','20 notices','200 records','15-second','Firefox','invalid-response','material changes'])
    expect(report).toContain(scope);
});

test('live error follow-up binds changed owners without promoting production acceptance', async () => {
  expect(liveErrorSourceRefresh.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries(liveErrorSourceRefresh.files))
    await expectCurrentSource(path, pin.current, 'Review live error fixes and remaining verification.');
});

test('resolved artist eligibility advances its own immutable review receipt', async () => {
  expect(menuResolvedArtistSourceRefresh.epoch).toBe('menu-resolved-artist-review-2026-11-17');
  expect(menuResolvedArtistSourceRefresh.blanketAcceptance).toBe(false);
  for(const [path,pin] of Object.entries(menuResolvedArtistSourceRefresh.files))
    await expectCurrentSource(path,pin.current,'Review the prepared artist identity eligibility correction.');
  const supportingFiles: Readonly<Record<string,string>> = menuResolvedArtistSourceRefresh.supportingFiles;
  for(const [path,hash] of Object.entries(supportingFiles))
    await expectCurrentSource(path,hash,'Review the prepared artist regression evidence.');
  const report=await Bun.file(menuResolvedArtistSourceRefresh.report).text();
  expect(report).toContain('295c703');
  expect(report).toContain('resolved workId');
  expect(report).toContain('zero additional reads');
});

test('PR eligibility and bootstrap corrections advance exact pins without rewriting published evidence', async () => {
  expect(menuPlaybackEligibilitySourceRefresh.epoch).toBe('menu-playback-eligibility-review-2026-11-17');
  expect(menuPlaybackEligibilitySourceRefresh.blanketAcceptance).toBe(false);
  for(const [path,pin] of Object.entries(menuPlaybackEligibilitySourceRefresh.files))
    await expectCurrentSource(path,pin.current,'Review the PR playback eligibility correction.');
  const supportingFiles: Readonly<Record<string,string>> = menuPlaybackEligibilitySourceRefresh.supportingFiles;
  for(const [path,hash] of Object.entries(supportingFiles))
    await expectCurrentSource(path,hash,'Review the playback eligibility regression evidence.');
  const report=await Bun.file(menuPlaybackEligibilitySourceRefresh.report).text();
  expect(report).toContain('1ef98ad');
  expect(report).toContain('canPlayMusicCard');
  expect(report).toContain('server source authorization');
  expect(report).toContain('standalone container migration copy');
});

test('menu follow-up binds completed local work and bounded proof without promoting provider acceptance', async () => {
  expect(menuRolloutFollowupSourceRefresh.epoch).toBe('menu-rollout-followup-local-2026-11-17');
  expect(menuRolloutFollowupSourceRefresh.blanketAcceptance).toBe(false);
  for (const [path,pin] of Object.entries(menuRolloutFollowupSourceRefresh.files))
    await expectCurrentSource(path,pin.current,'Review the changed follow-up owner and refresh its local evidence.');
  for (const [path,hash] of Object.entries(menuRolloutFollowupSourceRefresh.supportingFiles))
    await expectCurrentSource(path,hash,'Review the follow-up supporting source and its remaining acceptance.');
  const report=await Bun.file(menuRolloutFollowupSourceRefresh.report).text();
  expect(report).toContain('100 actual cards');
  expect(report).toContain('Disposable reading isolation and lifecycle review');
  expect(report).toContain('material investigation');
  expect(report).toContain('must explicitly approve opening a pull request');
});

test('menu rollout binds local source review without claiming complete parity or hosted acceptance', async () => {
  expect(menuRolloutSourceRefresh.epoch).toBe('menu-rollout-local-2026-11-17');
  expect(menuRolloutSourceRefresh.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries(menuRolloutSourceRefresh.files))
    await expectCurrentSource(path, pin.current, 'Refresh the rollout source review and its remaining parity.');
  for (const [path, hash] of Object.entries(menuRolloutSourceRefresh.supportingFiles))
    await expectCurrentSource(path, hash, 'Review the changed rollout supporting owner and its local evidence.');
  const report = await Bun.file(menuRolloutSourceRefresh.report).text();
  expect(report).toContain('Feature parity still open');
  expect(report).toContain('Mark unread and Reset reading position remain planned');
});

test('audit register binds runtime pins and executable owners without promoting open work', async () => {
  expect(register.schemaVersion).toBe(1);
  for (const receipt of sourceReceipts) {
    const actual = createHash('sha256').update(await Bun.file(receipt.report).bytes()).digest('hex');
    expect(actual).toBe(receipt.reportSha256);
  }
  expect(manifest.packageManager).toBe(`bun@${dependencyUpgradeRefresh.runtime.bun}`);
  const docker = await Bun.file('Dockerfile').text();
  const workflow = await Bun.file('.github/workflows/verify-and-publish-preview.yml').text();
  expect(docker).toContain(dependencyUpgradeRefresh.runtime.bunImage);
  expect(workflow).toContain(dependencyUpgradeRefresh.runtime.bunImage);
  expect(workflow).toContain(dependencyUpgradeRefresh.runtime.bunRevision);
  expect(new Set(register.findings.map(x => x.id)).size).toBe(10);
  expect(new Set(register.workstreams.map(x => x.id)).size).toBe(9);
  expect(new Set(register.historicalItems.map(x => x.id)).size).toBe(19);
  for (const finding of register.findings) {
    expect(finding.contract.length).toBeGreaterThan(20);
    expect(finding.tests.length).toBeGreaterThan(0);
    for (const path of [...finding.owners, ...finding.tests]) {
      expect(await Bun.file(path).exists()).toBe(true);
    }
    if (finding.status === 'implemented-partial-acceptance' || finding.status === 'trial-rejected') {
      expect(finding.remaining.length).toBeGreaterThan(0);
    }
  }
  expect(register.findings.find(x => x.id === 'AUD-08')?.status).toBe('trial-rejected');
});

test('changed audit owners require an explicit evidence and remaining-scope refresh', async () => {
  expect(verification.source.baseline).toBe(register.baseline.applicationRef);
  for (const finding of register.findings) {
    for (const path of finding.owners) {
      expect(path in verification.source.files).toBe(true);
    }
  }
  for (const [path, expected] of Object.entries(verification.source.files)) {
    await expectCurrentSource(path,expected,'Review the changed contract and record verification for the new source.');
  }
});

test('expanded audit binds reviewed receipts and preserves incomplete acceptance boundaries',async()=>{
  const root='docs/audits/2026-10-22-performance-followup/completion/';
  const coverage=await Bun.file(root+'coverage.json').json();
  const pins=await Bun.file(root+'source-pins.json').json() as {files:Record<string,string>};
  const evidence=await Bun.file(root+'evidence-files.json').json() as {files:Record<string,string>};
  expect(coverage.families.length).toBe(coverage.historicalFamilyCount);
  expect(new Set(coverage.families.map((family:any)=>family.id)).size).toBe(coverage.historicalFamilyCount);
  expect(coverage.workstreams.map((stream:any)=>stream.id)).toEqual(register.workstreams.map(stream=>stream.id));
  for(const stream of coverage.workstreams){
    expect(stream.remaining.length).toBeGreaterThan(0);
    for(const receipt of stream.receipts)expect(await Bun.file(root+receipt).exists()).toBe(true);
  }
  for(const family of coverage.families){
    if(family.positiveCohortAccepted)expect(family.evidence.some((entry:any)=>entry.status===200&&(entry.items>0||entry.total>0))).toBe(true);
    for(const entry of family.evidence)expect(await Bun.file(root+entry.receipt).exists()).toBe(true);
  }
  for(const[path,expected]of Object.entries(pins.files)){
    await expectCurrentSource(path,expected,'Refresh the affected actual-data evidence and remaining scope.');
  }
  for(const[path,expected]of Object.entries(evidence.files)){
    expect(createHash('sha256').update(await Bun.file(root+path).bytes()).digest('hex'),`${path}: preserve the result or record an explicitly reviewed evidence epoch.`).toBe(expected);
  }
});

test('independent continuation binds current owners, real-data receipts and explicit blockers',async()=>{
  const root='docs/audits/2026-10-22-performance-followup/completion/independent/';
  const pins=await Bun.file(root+'source-pins.json').json() as {files:Record<string,string>;companion:{files:Record<string,string>}};
  const results=await Bun.file(root+'verification.json').json();
  const blockers=await Bun.file(root+'blockers.json').json();
  expect(new Set(register.continuation.findings.map(item=>item.id)).size).toBe(4);
  for(const finding of register.continuation.findings){
    expect(finding.contract.length).toBeGreaterThan(20);
    for(const path of [...finding.owners,...finding.tests])expect(path in pins.files).toBe(true);
  }
  for(const[path,expected]of Object.entries(pins.files)){
    await expectCurrentSource(path,expected,'Refresh continuation evidence and boundaries before accepting changed owners.');
  }
  if(await Bun.file('../coast-plugin/README.md').exists())for(const[path,expected]of Object.entries(pins.companion.files)){
    expect(createHash('sha256').update(await Bun.file('../coast-plugin/'+path).bytes()).digest('hex'),`${path}: rerun affected companion acceptance and refresh its evidence epoch.`).toBe(expected);
  }
  expect(results.blanketAcceptance).toBe(false);
  expect(blockers.items.length).toBeGreaterThan(0);
  expect(blockers.items.find((item:any)=>item.id==='BLOCK-AUTO-REVIEW-JOBS')?.kind).toBe('explicit-approval');
  const roadmap=await Bun.file('docs/roadmap.md').text();
  const handoff=await Bun.file('docs/audits/2026-10-17-app-performance/follow-up-roadmap.json').json();
  expect(handoff.currentAuditHandoff.remainingIds).toEqual(blockers.items.map((item:any)=>item.id));
  for(const item of blockers.items)expect(roadmap).toContain(item.id);
  for(const receipt of results.acceptedReceipts)expect(await Bun.file(root+receipt).exists()).toBe(true);
  const probes=await Bun.file(root+'probe-pins.json').json();
  for(const probe of probes.files){
    expect(createHash('sha256').update(await Bun.file(root+'probes/'+probe.file).bytes()).digest('hex')).toBe(probe.transcriptSha256);
  }
});

test('selected bulk and preview policies bind their own source and evidence epoch',async()=>{
 const selected=register.selectedPolicyImplementation;
 const pins=await Bun.file(selected.pins).json() as {epoch:string;files:Record<string,string>};
 expect(selected.blanketAcceptance).toBe(false);
 expect(pins.epoch).toBe(selected.epoch);
 expect(await Bun.file(selected.report).exists()).toBe(true);
 for(const finding of selected.findings){
  expect(finding.contract.length).toBeGreaterThan(20);
  for(const path of [...finding.owners,...finding.tests])expect(path in pins.files).toBe(true);
 }
 for(const [path,expected]of Object.entries(pins.files))await expectCurrentSource(path,expected,'Rerun the selected-policy contract and retain previous evidence before refreshing pins.');
 const root='docs/audits/2026-10-23-bulk-recovery-input-retention/';
 const actual=await Bun.file(root+'receipts/actual-recovery.json').json();
 expect(actual.status).toBe('passed');
 expect(actual.checks.every((check:any)=>check.pass)).toBe(true);
 for(const receipt of ['browser.json','image-lifetime.json'])expect((await Bun.file(root+'receipts/'+receipt).json()).status).toBe('passed');
 const blockers=await Bun.file('docs/audits/2026-10-22-performance-followup/completion/independent/blockers.json').json();
 for(const finding of selected.findings){
  expect(blockers.items.some((item:any)=>item.id===finding.id)).toBe(false);
  expect(blockers.resolved.some((item:any)=>item.id===finding.id)).toBe(true);
 }
});

test('hosted companion evidence binds permission repairs without promoting party or device acceptance',async()=>{
 const root='docs/audits/2026-10-25-hosted-companion/';
 const pins=await Bun.file(root+'pins.json').json() as {epoch:string;blanketAcceptance:boolean;files:Record<string,string>;companion:{files:Record<string,string>};remaining:string[]};
 expect(pins.epoch).toBe('hosted-companion-2026-10-25');
 expect(pins.blanketAcceptance).toBe(false);
 for(const[path,hash]of Object.entries(pins.files))await expectCurrentSource(path,hash,'Review the changed contract and preserve the original hosted observations.');
 if(await Bun.file('../coast-plugin/README.md').exists())for(const[path,hash]of Object.entries(pins.companion.files))expect(createHash('sha256').update(await Bun.file('../coast-plugin/'+path).bytes()).digest('hex')).toBe(hash);
 const before=await Bun.file(root+'receipts/authorization-before.json').json();
 const after=await Bun.file(root+'receipts/authorization-after.json').json();
 expect(before.cases.find((x:any)=>x.case==='cached-withdrawn').status).toBe(200);
 expect(after.find((x:any)=>x.case==='cached-withdrawn').status).toBe(404);
 const matrix=await Bun.file(root+'receipts/authorization-matrix.json').json();
 expect(matrix).toHaveLength(11);
 expect(matrix.every((x:any)=>x.status===x.expected)).toBe(true);
 const crop=await Bun.file(root+'receipts/crop-process.json').json();
 expect(crop.passed).toBe(true);
 expect(crop.timeout.status).toBe(502);
 expect(crop.timeout.remainingProcesses).toBe(0);
 expect(crop.afterFirstAbort).toBe(1);
 expect(crop.afterFinalAbort).toBe(0);
 for(const engine of ['chromium','webkit','firefox']){
  const r=await Bun.file(root+`receipts/browser-hls-${engine}.json`).json();
  expect(r.passed).toBe(true);
 expect(r.survivorContinued).toBe(true);
  expect(r.encoderCountDuring).toBe(1);
 expect(r.encoderCountAfterFinal).toBe(0);
  expect(r.mediaFilesRemaining).toBe(0);
 expect(r.externalRequests).toBe(0);
 }
 expect((await Bun.file(root+'receipts/browser-hls-too-early.json').json()).passed).toBe(false);
 const cleanup=await Bun.file(root+'receipts/cleanup.json').json();
 expect(cleanup.privateSnapshotDeleted).toBe(true);
 expect(cleanup.temporaryCredentialsDeleted).toBe(true);
 expect(cleanup.ffmpegProcessesAfter).toBe(0);
 expect(cleanup.liveServerHealth).toBe(200);
 expect(pins.remaining).toContain('Coast party orchestration and multi-device synchronization/drift');
});

test('ordinary personal matches retain their selected rules, publication boundaries and verification', async () => {
  const review = personalMatchSourceRefresh;
  expect(review.blanketAcceptance).toBe(false);
  expect(review.verification.hosted).toBe(false);
  expect(review.verification.scoredCatalogue).toBe(11707);
  const preceding = new Map<string, string>();
  for (const receipt of sourceReceipts) {
    for (const [path, pin] of Object.entries(receipt.files)) preceding.set(path, pin.current);
    if ('supportingFiles' in receipt)
      for (const [path, hash] of Object.entries(receipt.supportingFiles)) preceding.set(path, hash);
  }
  const retired: Readonly<Record<string, string>> = review.retiredFiles;
  for (const [path, hash] of Object.entries(retired)) {
    if (preceding.has(path)) expect(hash, path).toBe(preceding.get(path)!);
    await expectCurrentSource(path, hash, 'Review the retired source and its replacement.');
  }
  for (const [path, pin] of Object.entries(review.files)) {
    if (preceding.has(path)) expect(pin.previous, path).toBe(preceding.get(path)!);
    expect(pin.previous).not.toBe(pin.current);
    await expectCurrentSource(path, pin.previous, 'Review the changed source against the earlier register.');
  }
  for (const [path, hash] of Object.entries(review.supportingFiles))
    await expectCurrentSource(path, hash, 'Review the supporting source, fixtures and local measurements.');
  await expectCurrentSource(review.report, review.reportSha256, 'Review the permissions, replay and measurement boundaries.');
});


test('backend QA fixes retain scoped evidence without accepting the remaining handoff',async()=>{
 expect(backendQaRefresh.blanketAcceptance).toBe(false);
 for(const[path,pin]of Object.entries(backendQaRefresh.files))await expectCurrentSource(path,pin.current,'Review the scoped backend QA change.');
 for(const[path,hash]of Object.entries(backendQaRefresh.supportingFiles))await expectCurrentSource(path,hash,'Review the isolated backend regressions.');
 await expectCurrentSource(backendQaRefresh.report,backendQaRefresh.reportSha256,'Preserve the remaining backend decisions and acceptance boundaries.');
});


test('approved PKCE and short-video decisions retain their bounded acceptance evidence',async()=>{
 expect(pkcePlaybackRefresh.blanketAcceptance).toBe(false);
 for(const[path,pin]of Object.entries(pkcePlaybackRefresh.files))await expectCurrentSource(path,pin.current,'Review the approved PKCE and short-video changes.');
 for(const[path,hash]of Object.entries(pkcePlaybackRefresh.supportingFiles))await expectCurrentSource(path,hash,'Review the exact callback and regression evidence.');
 await expectCurrentSource(pkcePlaybackRefresh.report,pkcePlaybackRefresh.reportSha256,'Keep the next import-scheduling decision explicit.');
});


test('initial sync, post-play reads and reading classification retain scoped follow-up evidence',async()=>{
 const review=initialSyncContinuationReadingRefresh;
 expect(review.blanketAcceptance).toBe(false);
 for(const[path,pin]of Object.entries(review.files))await expectCurrentSource(path,pin.current,'Review the approved follow-up without accepting unresolved provider or UI work.');
 for(const[path,hash]of Object.entries(review.supportingFiles))await expectCurrentSource(path,hash,'Review the exact migration and isolated regression coverage.');
 await expectCurrentSource(review.report,review.reportSha256,'Preserve the historical reports and remaining real-provider acceptance boundaries.');
});

test('Planning-gated upcoming continuation retains read-only scoped evidence',async()=>{
 const review=postplayUpcomingRefresh;
 expect(review.blanketAcceptance).toBe(false);
 for(const[path,pin]of Object.entries(review.files))await expectCurrentSource(path,pin.current,'Preserve the playback-only Planning gate and normal Progress behavior.');
 for(const[path,hash]of Object.entries(review.supportingFiles))await expectCurrentSource(path,hash,'Review date labels and permission/non-skipping regressions.');
 await expectCurrentSource(review.report,review.reportSha256,'Keep real-provider and wider QA acceptance open.');
});


test('backend integration retains teardown, profile, Trakt and recovery evidence without accepting the UI backlog',async()=>{
 const review=backendIntegrationRefresh;
 expect(review.blanketAcceptance).toBe(false);
 for(const[path,pin]of Object.entries(review.files))await expectCurrentSource(path,pin.current,'Review the bounded backend integration and regression correction.');
 for(const[path,hash]of Object.entries(review.supportingFiles))await expectCurrentSource(path,hash,'Retain isolated provider and recovery proof without expanding scope.');
 await expectCurrentSource(review.report,review.reportSha256,'Keep remaining UI work, real import status and historical uncertainty explicit.');
});


test('provider header deadlines retain scoped cancellation evidence without claiming import completion',async()=>{
 const review=providerDeadlinesRefresh;
 expect(review.blanketAcceptance).toBe(false);
 for(const[path,pin]of Object.entries(review.files))await expectCurrentSource(path,pin.current,'Preserve bounded provider reads and the previous SSRF/status contracts.');
 await expectCurrentSource(review.report,review.reportSha256,'Keep native deadline proof separate from the real import investigation.');
});


test('final integration retains lock-order and bounded performance evidence without accepting the UI backlog',async()=>{
 const review=finalIntegrationRefresh;
 expect(review.blanketAcceptance).toBe(false);
 for(const[path,pin]of Object.entries(review.files))await expectCurrentSource(path,pin.current,'Preserve instance-before-connection fencing and the original permission checks.');
 await expectCurrentSource(review.report,review.reportSha256,'Keep the bounded performance observations and remaining acceptance limits explicit.');
});

test('job throughput evidence retains the scoped TMDB scheduling change and experiment boundaries', async () => {
  const review = jobPerformanceRefresh;
  expect(review.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries(review.files))
    await expectCurrentSource(path, pin.current, 'Review staggered TMDB reads, batch safety and queue scheduling.');
  for (const [path, hash] of Object.entries(review.supportingFiles))
    await expectCurrentSource(path, hash, 'Review method selection and actual provider-read comparison.');
  await expectCurrentSource(review.report, review.reportSha256, 'Separate synthetic fixtures from real provider throughput.');
});

test('audit repairs preserve historical receipts and keep provider acceptance open', async () => {
  expect(providerScalingRefresh.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries(providerScalingRefresh.files))
    await expectCurrentSource(path, pin.current, 'Review provider batching, account-bound consent and verified history delivery.');
  expect(memberDispatchRefresh.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries(memberDispatchRefresh.files))
    await expectCurrentSource(path, pin.current, 'Review fresh dispatch policy, aligned TMDB identity reads and verified season/episode reuse.');
  expect(memberReadRefresh.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries(memberReadRefresh.files))
    await expectCurrentSource(path, pin.current, 'Review member placement checks, existing root ownership, lease fences and empty playback receipts.');
  expect(groupedMemberRefresh.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries(groupedMemberRefresh.files))
    await expectCurrentSource(path, pin.current, 'Review special placements, bounded member reads, fresh music ownership and queue recovery.');
  expect(parentReceiptsRefresh.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries(parentReceiptsRefresh.files))
    await expectCurrentSource(path, pin.current, 'Review grouped direct parents, member proof and first empty favourite receipts.');
  expect(coldGroupsRefresh.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries(coldGroupsRefresh.files))
    await expectCurrentSource(path, pin.current, 'Review common TMDB and Trakt groups, member access proofs and canonical episode slots.');
  for (const [path, hash] of Object.entries(coldGroupsRefresh.supportingFiles))
    await expectCurrentSource(path, hash, 'Review the shared guarded fresh catalogue writer.');
  expect(memberBootstrapRefresh.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries(memberBootstrapRefresh.files))
    await expectCurrentSource(path, pin.current, 'Review authenticated cold sibling batches and confirmed standalone season responses.');
  expect(jellyfinParentRefresh.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries(jellyfinParentRefresh.files))
    await expectCurrentSource(path, pin.current, 'Review page-local parent evidence, verified title warnings and fallback matching.');
  expect(jellyfinPacingRefresh.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries(jellyfinPacingRefresh.files))
    await expectCurrentSource(path, pin.current, 'Review bounded screen inventory during Comic Vine pacing and independent census checkpoints.');
  expect(orderHistoryRefresh.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries(orderHistoryRefresh.files))
    await expectCurrentSource(path, pin.current, 'Review stable interest order, episode evidence and incomplete history guards.');
  expect(providerParityRefresh.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries(providerParityRefresh.files))
    await expectCurrentSource(path, pin.current, 'Review Jellyfin page issue writes and viewer-scoped Steam ownership.');
  expect(terminalPauseRefresh.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries(terminalPauseRefresh.files))
    await expectCurrentSource(path, pin.current, 'Review terminal playback reports, scrobble dispatch and receipt boundaries.');
  expect(providerAcceptanceRefresh.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries(providerAcceptanceRefresh.files))
    await expectCurrentSource(path, pin.current, 'Review OAuth error redaction, multi-folder progress and directly verified series.');
  expect(comicSetupRefresh.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries(comicSetupRefresh.files))
    await expectCurrentSource(path, pin.current, 'Review Comic Vine setup handling and mixed Jellyfin census coverage.');
  expect(providerFollowupRefresh.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries(providerFollowupRefresh.files))
    await expectCurrentSource(path, pin.current, 'Review the provider failure classification and delivery boundaries.');
  expect(followupRefresh.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries(followupRefresh.files))
    await expectCurrentSource(path, pin.current, 'Review the scoped Mini audit follow-up.');
  expect(auditRepairsRefresh.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries(auditRepairsRefresh.files))
    await expectCurrentSource(path, pin.current, 'Review account boundaries, occurrence identity and list accounting.');
});

test('five UI fixes retain consent, request lifetimes and scoped fixture evidence',async()=>{
 const review=fiveUiFixesRefresh;
 expect(review.blanketAcceptance).toBe(false);
 expect(review.published).toBe('1b31f3b0289113e8508ebd78ea95a9b3a4afd5ec');
 expect(review.uiEvidence.realProviderAcceptance).toBe(false);
 for(const[path,pin]of Object.entries(review.files))
  await expectCurrentSource(path,pin.current,'Review only the five UI changes and their lifecycle test repair.');
 for(const[path,hash]of Object.entries(review.unchangedBoundaries))
  await expectCurrentSource(path,hash,'Retain required connection, consent, menu lifetime and provider timing boundaries.');
});

test('admin-setup review covers the scoped changes only', async () => {
  const review = adminSetupRefresh;
  expect(review.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries(review.files))
    await expectCurrentSource(path, pin.current, 'Review the scoped admin-setup changes.');
});

test('social-artwork review covers the scoped changes only', async () => {
  const review = socialArtworkRefresh;
  expect(review.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries(review.files))
    await expectCurrentSource(path, pin.current, 'Review the scoped social-artwork changes.');
  for (const [path, hash] of Object.entries(review.supportingFiles))
    await expectCurrentSource(path, hash, 'Review the new decorative artwork renderer and regression coverage.');
});

test('feedback-occurrence review covers the scoped changes only', async () => {
  const review = feedbackOccurrenceRefresh;
  expect(review.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries(review.files))
    await expectCurrentSource(path, pin.current, 'Review the scoped feedback-occurrence changes.');
});

test('Trakt history preserves newer resume activity independently of play counts', async () => {
  expect(traktResumeRefresh.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries(traktResumeRefresh.files))
    await expectCurrentSource(path, pin.current, 'Review history-only resume ordering, replay and provider receipts.');
});

test('coalesced feedback keeps scoped receipts for delayed retries', async () => {
  expect(feedbackReceiptsRefresh.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries(feedbackReceiptsRefresh.files))
    await expectCurrentSource(path, pin.current, 'Review feedback ownership, replay bounds and late resolution.');
});

test('guest invitation changes retain scoped playback and gallery evidence', async () => {
  expect(guestInvitationsRefresh.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries({ ...guestInvitationsRefresh.files, ...guestInvitationsRefresh.added }))
    await expectCurrentSource(path, pin.current, 'Review guest presentation, playback and expiry boundaries.');
});

test('invitation details use ordinary presenters with read-only public inputs', async () => {
  expect(invitationDetailsRefresh.blanketAcceptance).toBe(false);
  for (const [path, pin] of Object.entries({ ...invitationDetailsRefresh.files, ...invitationDetailsRefresh.added }))
    await expectCurrentSource(path, pin.current, 'Review invitation credit, review and trailer boundaries.');
});
