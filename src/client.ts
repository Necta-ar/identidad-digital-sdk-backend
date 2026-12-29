import { IdentityError } from "./errors";
import { HttpClient } from "./utils/http.client";
import { Sessions } from "./resources/sessions";
import { Users } from "./resources/users";
import { LevelUp } from "./resources/level-up";
import { API_PREFIX } from "./constants/constants";
import type { IdentityClientOptions } from "./options";
import type { PingResponse, RequestOptions } from "./types";
import { HttpHelper } from "./helpers/http.helper";

export class IdentityClient {
  public readonly sessions: Sessions;
  public readonly users: Users;
  public readonly levelUp: LevelUp;
  readonly #http: HttpClient;

  public constructor(options: IdentityClientOptions) {
    HttpHelper.assertServerRuntime();

    if (!options?.apiKey) {
      throw new IdentityError("Falta `apiKey` en IdentityClient");
    }
    if (!options.baseUrl) {
      throw new IdentityError("Falta `baseUrl` en IdentityClient");
    }

    const rootUrl = HttpHelper.resolveRootUrl(options.baseUrl);

    const fetchImpl = options.fetch ?? globalThis.fetch;
    if (typeof fetchImpl !== "function") {
      throw new IdentityError(
        "fetch no está disponible: se requiere Node.js >= 20",
      );
    }

    const http = new HttpClient({
      apiKey: options.apiKey,
      apiKeyHeader: options.apiKeyHeader ?? "x-idram-api-key",
      baseUrl: `${rootUrl}${API_PREFIX}`,
      rootUrl,
      timeoutMs: options.timeoutMs ?? 10_000,
      maxRetries: options.maxRetries ?? 2,
      fetch: fetchImpl.bind(globalThis),
    });

    this.#http = http;
    this.sessions = new Sessions(http);
    this.users = new Users(http);
    this.levelUp = new LevelUp(http);
  }

  /**
   * Checks that the identity server is reachable by calling its liveness
   * endpoint (`GET {baseUrl}/livez`). It does not validate the API key.
   *
   * Optional: the client never calls it on its own. Use it, for example, at
   * application startup or from your own health checks. It is not retried, so
   * the result reflects the server's current state.
   *
   * @throws {IdentityConnectionError} The server could not be reached.
   * @throws {IdentityTimeoutError} The server did not respond in time.
   * @throws {IdentityApiError} The server responded with an error status.
   */
  public async ping(options: RequestOptions = {}): Promise<PingResponse> {
    const startedAt = performance.now();
    const body = await this.#http.request<{
      status: string;
      timestamp: string;
    }>({
      ...options,
      method: "GET",
      path: "livez",
      scope: "root",
      retryable: false,
    });
    return {
      status: body.status,
      timestamp: body.timestamp,
      latencyMs: Math.round(performance.now() - startedAt),
    };
  }
}
