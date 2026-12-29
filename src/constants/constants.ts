export const VERSION = "0.1.0";
export const API_VERSION = "v1";
export const API_PREFIX = `api/${API_VERSION}/`;
export const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

type ValueOf<T> = T[keyof T];

// Each object below is declared together with a type of the same name, so
// consumers can use both `IdentityOperation.REGISTER` (value) and
// `IdentityOperation` (type: "register" | "identify" | "recognition").

export const IdentityOperation = {
  REGISTER: "register",
  IDENTIFY: "identify",
  RECOGNITION: "recognition",
} as const;
export type IdentityOperation = ValueOf<typeof IdentityOperation>;

export const IdentityRecognitionMode = {
  FACE: "face",
  IMAGE: "image",
  IDENTITY: "identity",
} as const;
export type IdentityRecognitionMode = ValueOf<typeof IdentityRecognitionMode>;

export const IdentityStatus = {
  STARTED: "started",
  IN_PROGRESS: "in_progress",
  COMPLETED: "completed",
  EXPIRED: "expired",
  FAILED: "failed",
  OMITTED: "omitted",
} as const;
export type IdentityStatus = ValueOf<typeof IdentityStatus>;

/** Statuses in which a session will no longer change. */
export const TERMINAL_STATUSES: readonly IdentityStatus[] = [
  IdentityStatus.COMPLETED,
  IdentityStatus.EXPIRED,
  IdentityStatus.FAILED,
  IdentityStatus.OMITTED,
];

export const SessionFailureCode = {
  EXPIRED: "expired",
  OMITTED: "omitted",
  LIVENESS_FAILED: "liveness_failed",
  CAPTURE_INVALID: "capture_invalid",
  IDENTITY_NOT_VERIFIED: "identity_not_verified",
  FACE_NOT_MATCHED: "face_not_matched",
  IDENTITY_DUPLICATED: "identity_duplicated",
  PROVIDER_UNAVAILABLE: "provider_unavailable",
  INTERNAL_ERROR: "internal_error",
} as const;
export type SessionFailureCode = ValueOf<typeof SessionFailureCode>;

export const DocumentType = {
  CUIL: "CUIL",
} as const;
export type DocumentType = ValueOf<typeof DocumentType>;

/** External providers the user can level up with. */
export const LevelUpProvider = {
  ANSES: "ANSES",
  MI_ARGENTINA: "MI-ARGENTINA",
  ARCA: "ARCA",
  ATM: "ATM",
  GEI: "GEI",
} as const;
export type LevelUpProvider = ValueOf<typeof LevelUpProvider>;

export const Gender = {
  MALE: "M",
  FEMALE: "F",
  NON_BINARY: "X",
} as const;
export type Gender = ValueOf<typeof Gender>;
