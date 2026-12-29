import { API_PREFIX } from "../constants";
import { IdentityError } from "../errors";

export abstract class HttpHelper {
  /** Returns the server root URL with a trailing slash (no API version prefix). */
  static resolveRootUrl(raw: string): string {
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      throw new IdentityError(`\`baseUrl\` no es una URL válida: ${raw}`);
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new IdentityError("`baseUrl` debe ser http(s)");
    }
    const path = url.pathname.replace(/\/+$/, "");
    if (/\/api\/v\d+$/i.test(path)) {
      throw new IdentityError(
        `\`baseUrl\` no debe incluir la versión de la API (${path}); el SDK agrega /${API_PREFIX} solo. Usá: ${url.origin}${path.replace(/\/api\/v\d+$/i, "")}`,
      );
    }
    return `${url.origin}${path}/`;
  }

  /** El SDK usa una API key secreta: no se permite usarlo desde un navegador. */
  static assertServerRuntime(): void {
    const g = globalThis as { window?: unknown; document?: unknown };
    if (typeof g.window !== "undefined" && typeof g.document !== "undefined") {
      throw new IdentityError(
        "IdentityClient es solo para servidor: usarlo en el navegador expondría la API key.",
      );
    }
  }

  static async parseBody(res: Response): Promise<unknown> {
    if (res.status === 204) return undefined;
    const text = await res.text();
    if (!text) return undefined;
    try {
      return JSON.parse(text);
    } catch (err) {
      throw new IdentityError(
        `La API devolvió una respuesta que no es JSON (HTTP ${res.status})`,
        { cause: err },
      );
    }
  }

  static backoff(attempt: number): number {
    const base = Math.min(500 * 2 ** (attempt - 1), 4_000);
    return base / 2 + Math.random() * (base / 2); // jitter
  }

  static retryAfter(res: Response): number | null {
    const header = res.headers.get("retry-after");
    if (!header) return null;
    const seconds = Number(header);
    return Number.isFinite(seconds) ? Math.min(seconds * 1000, 10_000) : null;
  }

  static sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
