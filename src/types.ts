import type {
  DocumentType,
  Gender,
  IdentityOperation,
  IdentityRecognitionMode,
  IdentityStatus,
  LevelUpProvider,
  SessionFailureCode,
} from "./constants/constants";

// ---------------------------------------------------------------------------
// Sesiones
// ---------------------------------------------------------------------------

interface SessionParamsBase {
  redirect_url: string;
  applicant_ip_address?: string | null;
  /**
   * Datos propios del cliente, por ejemplo el id del trámite. La API no los
   * interpreta: los devuelve tal cual en `sessions.get`. Máximo 4096 bytes
   * serializado como JSON (si se excede, la API responde 400).
   *
   * No llega al navegador del usuario, pero se guarda con la sesión y se ve en
   * el panel de administración: **no incluir datos sensibles** (tokens,
   * credenciales, datos personales).
   */
  context?: Record<string, unknown> | string | null;
  omittable?: boolean;
}

interface SessionDocumentParams {
  document_number: string;
  document_type: DocumentType;
  gender: Gender;
}

export interface CreateRegisterSessionParams
  extends SessionParamsBase, SessionDocumentParams {
  operation: typeof IdentityOperation.REGISTER;
  /** UUID de la cuenta de Keycloak del usuario. */
  user_id: string;
}

export interface CreateIdentifySessionParams
  extends SessionParamsBase, SessionDocumentParams {
  operation: typeof IdentityOperation.IDENTIFY;
}

/** Reconocimiento por cara o imagen: no se sabe de antemano quién es. */
export interface CreateFaceRecognitionSessionParams extends SessionParamsBase {
  operation: typeof IdentityOperation.RECOGNITION;
  recognition_mode:
    | typeof IdentityRecognitionMode.FACE
    | typeof IdentityRecognitionMode.IMAGE;
}

/** Reconocimiento contra la identidad de un documento. */
export interface CreateIdentityRecognitionSessionParams
  extends SessionParamsBase, SessionDocumentParams {
  operation: typeof IdentityOperation.RECOGNITION;
  recognition_mode: typeof IdentityRecognitionMode.IDENTITY;
}

/** Los campos obligatorios dependen de `operation` y `recognition_mode`. */
export type CreateSessionParams =
  | CreateRegisterSessionParams
  | CreateIdentifySessionParams
  | CreateFaceRecognitionSessionParams
  | CreateIdentityRecognitionSessionParams;

export interface CreateSessionResponse {
  id: string;
  verification_url: string;
}

export interface IdentitySessionUser {
  id: string;
  document_number: string;
  document_type: DocumentType;
  gender: Gender;
  /** UUID de la cuenta de Keycloak vinculada al usuario. */
  external_id: string | null;
}

export interface IdentitySession {
  id: string;
  /**
   * UUID de la cuenta de Keycloak (`user_id`) con la que se creó la sesión.
   * Solo en `register`; en las demás operaciones es `null`.
   */
  external_user_id: string | null;
  status: IdentityStatus;
  operation: IdentityOperation;
  recognition_mode: IdentityRecognitionMode | null;
  client_id: string;
  redirect_url: string;
  context: Record<string, unknown> | string | null;
  failure_code: SessionFailureCode | null;
  applicant_ip_address: string | null;
  omittable: boolean;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  user: IdentitySessionUser | null;
}

export interface IdentitySessionEvent {
  id: string;
  type: string;
  event: Record<string, unknown>;
  result: Record<string, unknown>;
  idsession_id: string;
  created_at: string;
}

// ---------------------------------------------------------------------------
// Usuarios
// ---------------------------------------------------------------------------

export interface UserStatusParams {
  document_number: string;
  document_type: DocumentType;
  /**
   * UUID de la cuenta de Keycloak del usuario. `identified` solo es `true` si
   * la verificación la completó esta misma cuenta.
   */
  user_id: string;
}

export interface UserStatus {
  enrolled: boolean;
  enrolled_at: string | null;
  identified: boolean;
  identified_at: string | null;
}

// ---------------------------------------------------------------------------
// Subida de nivel
// ---------------------------------------------------------------------------

export interface CreateLevelUpLinkParams {
  provider: LevelUpProvider;
  /**
   * A dónde vuelve el usuario al terminar. Debe estar entre las URLs de
   * redirección permitidas de la API key.
   */
  redirect_url: string;
}

export interface LevelUpLink {
  /** URL a la que hay que redirigir al usuario. */
  link: string;
}

// ---------------------------------------------------------------------------
// Health
// ---------------------------------------------------------------------------

export interface PingResponse {
  status: string;
  timestamp: string;
  latencyMs: number;
}

// ---------------------------------------------------------------------------
// Opciones por request
// ---------------------------------------------------------------------------

export interface RequestOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
}
