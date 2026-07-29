/**
 * EchoVault — Shared Type Definitions
 * These types are shared across api, ai, and mobile packages.
 * No runtime code lives here — types only.
 */

// ─────────────────────────────────────────────────────────────
// Identity
// ─────────────────────────────────────────────────────────────

export type UserId = string & { readonly __brand: 'UserId' };
export type VaultId = string & { readonly __brand: 'VaultId' };
export type MemoryId = string & { readonly __brand: 'MemoryId' };
export type FamilyMemberId = string & { readonly __brand: 'FamilyMemberId' };

// ─────────────────────────────────────────────────────────────
// Vault
// ─────────────────────────────────────────────────────────────

export type VaultRole = 'owner' | 'guardian' | 'member' | 'viewer';

export interface VaultMember {
  userId: UserId;
  vaultId: VaultId;
  role: VaultRole;
  displayName: string;
  joinedAt: string; // ISO 8601
  isDeceased: boolean;
  deceasedAt: string | null;
}

export interface Vault {
  id: VaultId;
  ownerId: UserId;
  displayName: string;
  createdAt: string;
  updatedAt: string;
  memberCount: number;
  memoryCount: number;
  storageUsedBytes: number;
  isInBereavementMode: boolean;
  guardianUserId: UserId | null;
}

// ─────────────────────────────────────────────────────────────
// Memory
// ─────────────────────────────────────────────────────────────

export type MemoryStatus =
  | 'processing'    // media uploaded, AI pipeline running
  | 'ready'         // fully processed and available
  | 'age_locked'    // sealed until unlock condition met
  | 'error';        // processing failed

export type MediaType = 'audio' | 'photo' | 'video';

export interface MediaItem {
  id: string;
  memoryId: MemoryId;
  mediaType: MediaType;
  /** Signed CDN URL — expires in 1 hour, never a permanent link */
  signedUrl: string;
  mimeType: string;
  durationSeconds: number | null; // audio/video only
  sortOrder: number;
  capturedAt: string | null; // when the media was originally captured
}

export interface AgeLockCondition {
  type: 'date' | 'age' | 'manual';
  unlockDate: string | null;       // ISO 8601 — for type 'date'
  unlockAgeYears: number | null;   // for type 'age' — age of target person
  targetUserId: UserId | null;     // whose age to check
  manualUnlockBy: UserId | null;   // for type 'manual' — who can unlock
}

export interface Memory {
  id: MemoryId;
  vaultId: VaultId;
  createdByUserId: UserId;
  status: MemoryStatus;

  title: string;
  isTitleAiGenerated: boolean;

  /** When the memory event occurred — set manually by user */
  memorizedAt: string; // ISO 8601
  memorizedLocation: MemoryLocation | null;

  mediaItems: MediaItem[];

  /** AI-generated transcript — null until processing completes */
  transcriptAvailable: boolean;

  /** Available narration languages — populated after AI processing */
  availableNarrationLanguages: string[]; // BCP 47 codes e.g. 'ne-NP', 'en-US'

  ageLock: AgeLockCondition | null;

  isMinorTagged: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MemoryLocation {
  /** City-level only for MVP — no GPS coordinates stored without explicit consent */
  city: string | null;
  country: string | null;
  countryCode: string | null; // ISO 3166-1 alpha-2
  /** GPS coordinates — only stored with explicit user consent */
  lat: number | null;
  lng: number | null;
  gpsConsentGiven: boolean;
}

// ─────────────────────────────────────────────────────────────
// API Response Shapes
// ─────────────────────────────────────────────────────────────

export interface ApiSuccess<T> {
  success: true;
  data: T;
  requestId: string;
}

export interface ApiError {
  success: false;
  error: {
    code: string;
    message: string; // generic — never exposes internals
  };
  requestId: string;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

// ─────────────────────────────────────────────────────────────
// Pagination
// ─────────────────────────────────────────────────────────────

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  hasNextPage: boolean;
}

// ─────────────────────────────────────────────────────────────
// AI Pipeline
// ─────────────────────────────────────────────────────────────

export type NarrationLanguage =
  // Tier 1 — Full quality (MVP)
  | 'en-US' | 'hi-IN' | 'es-ES' | 'fr-FR' | 'zh-CN' | 'ar-SA'
  // Tier 2 — Good quality (V1)
  | 'ne-NP' | 'bn-BD' | 'ur-PK' | 'tl-PH' | 'vi-VN'
  | 'ko-KR' | 'ja-JP' | 'pa-IN' | 'ta-IN' | 'te-IN'
  // Tier 3 — Beta (V2)
  | 'sw-KE' | 'am-ET' | 'yo-NG' | 'ig-NG' | 'so-SO';

export interface TranscriptionResult {
  memoryId: MemoryId;
  transcript: string;
  language: string; // detected language BCP 47
  confidenceScore: number; // 0.0 - 1.0
  durationSeconds: number;
}

export interface NarrationRequest {
  memoryId: MemoryId;
  targetLanguage: NarrationLanguage;
  useVoiceClone: boolean;
  voiceModelId: string | null;
}
