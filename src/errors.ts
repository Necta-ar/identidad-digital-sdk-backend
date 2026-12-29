/** Base de todos los errores que lanza el SDK. */
export class IdentityError extends Error {
  public constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = new.target.name;
  }
}

/** La API respondió con un status de error (4xx / 5xx). */
export class IdentityApiError extends IdentityError {
  public readonly status: number;
  /** Cuerpo de la respuesta tal como vino (JSON o texto). */
  public readonly body: unknown;
  public readonly requestId: string | null;

  public constructor(
    message: string,
    status: number,
    body: unknown,
    requestId: string | null,
  ) {
    super(message);
    this.status = status;
    this.body = body;
    this.requestId = requestId;
  }

  public static async fromResponse(res: Response): Promise<IdentityApiError> {
    const text = await res.text().catch(() => '');
    let body: unknown = text;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      // no era JSON; queda como texto
    }
    const message = extractMessage(body) ?? `HTTP ${res.status}`;
    const requestId = res.headers.get('x-request-id');
    const Ctor = ERROR_BY_STATUS[res.status] ?? IdentityApiError;
    return new Ctor(message, res.status, body, requestId);
  }
}

/** 400 — parámetros inválidos. */
export class IdentityValidationError extends IdentityApiError {}
/** 401 — API key ausente, inválida o IP no permitida. */
export class IdentityAuthenticationError extends IdentityApiError {}
/** 403 */
export class IdentityPermissionError extends IdentityApiError {}
/** 404 — p. ej. la sesión no existe o es de otro cliente. */
export class IdentityNotFoundError extends IdentityApiError {}
/** 409 — p. ej. el usuario ya está enrolado. */
export class IdentityConflictError extends IdentityApiError {}
/** 429 */
export class IdentityRateLimitError extends IdentityApiError {}
/** 5xx */
export class IdentityServerError extends IdentityApiError {}

/** No se pudo conectar con la API (DNS, red, conexión cortada). */
export class IdentityConnectionError extends IdentityError {}
/** La API no respondió dentro del timeout. */
export class IdentityTimeoutError extends IdentityError {}

const ERROR_BY_STATUS: Record<number, typeof IdentityApiError> = {
  400: IdentityValidationError,
  401: IdentityAuthenticationError,
  403: IdentityPermissionError,
  404: IdentityNotFoundError,
  409: IdentityConflictError,
  429: IdentityRateLimitError,
  500: IdentityServerError,
  502: IdentityServerError,
  503: IdentityServerError,
  504: IdentityServerError,
};

/**
 * La API responde `{ error: { name, message, timestamp, path } }`. Los errores
 * que no pasan por su filtro llegan con el formato de NestJS:
 * `{ statusCode, message, error }`. En ambos `message` es string o string[].
 */
function extractMessage(body: unknown): string | null {
  if (body && typeof body === 'object') {
    const { error } = body as { error?: unknown };
    const source = error && typeof error === 'object' ? error : body;
    const { message } = source as { message?: unknown };
    if (Array.isArray(message)) return message.join('; ');
    if (typeof message === 'string') return message;
  }
  if (typeof body === 'string' && body.length > 0 && body.length < 500) {
    return body;
  }
  return null;
}
