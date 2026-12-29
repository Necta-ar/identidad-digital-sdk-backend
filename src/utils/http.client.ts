import {
  IdentityApiError,
  IdentityConnectionError,
  IdentityError,
  IdentityTimeoutError,
} from "../errors";
import type { RequestOptions } from "../types";
import { RETRYABLE_STATUS, VERSION } from "../constants/constants";
import { HttpHelper } from "../helpers/http.helper";

export interface HttpConfig {
  apiKey: string;
  apiKeyHeader: string;
  baseUrl: string;
  rootUrl: string;
  timeoutMs: number;
  maxRetries: number;
  fetch: typeof globalThis.fetch;
}

export interface HttpRequest extends RequestOptions {
  method: "GET" | "POST";
  path: string;
  body?: unknown;
  retryable: boolean;
  scope?: "api" | "root";
}

export class HttpClient {
  public constructor(private readonly config: HttpConfig) {}

  public async request<T>(req: HttpRequest): Promise<T> {
    const maxAttempts = req.retryable ? this.config.maxRetries + 1 : 1;
    let attempt = 0;

    for (;;) {
      attempt++;
      let res: Response;
      try {
        res = await this.send(req);
        // Dentro del try: el timeout o un corte también pueden ocurrir
        // mientras se lee el cuerpo.
        if (res.ok) {
          return (await HttpHelper.parseBody(res)) as T;
        }
      } catch (err) {
        const error = this.toNetworkError(err, req);
        if (error instanceof IdentityConnectionError && attempt < maxAttempts) {
          await HttpHelper.sleep(HttpHelper.backoff(attempt));
          continue;
        }
        throw error;
      }

      if (RETRYABLE_STATUS.has(res.status) && attempt < maxAttempts) {
        await res.body?.cancel().catch(() => undefined);
        await HttpHelper.sleep(
          HttpHelper.retryAfter(res) ?? HttpHelper.backoff(attempt),
        );
        continue;
      }

      throw await IdentityApiError.fromResponse(res);
    }
  }

  private send(req: HttpRequest): Promise<Response> {
    const isRoot = req.scope === "root";
    const base = isRoot ? this.config.rootUrl : this.config.baseUrl;
    const url = new URL(req.path.replace(/^\/+/, ""), base);
    const timeout = AbortSignal.timeout(req.timeoutMs ?? this.config.timeoutMs);
    const signal = req.signal
      ? AbortSignal.any([req.signal, timeout])
      : timeout;

    const headers: Record<string, string> = {
      accept: "application/json",
      "user-agent": `identidad-sdk-js/${VERSION} node/${process.version}`,
    };
    if (!isRoot) {
      headers[this.config.apiKeyHeader] = this.config.apiKey;
    }
    let body: string | undefined;
    if (req.body !== undefined) {
      headers["content-type"] = "application/json";
      body = JSON.stringify(req.body);
    }

    return this.config.fetch(url, {
      method: req.method,
      headers,
      body,
      signal,
    });
  }

  private toNetworkError(err: unknown, req: HttpRequest): IdentityError {
    if (err instanceof IdentityError) return err;
    // Cancelación explícita del usuario: se propaga tal cual.
    if (req.signal?.aborted) {
      return new IdentityError("Request cancelado", { cause: err });
    }
    if (err instanceof DOMException && err.name === "TimeoutError") {
      return new IdentityTimeoutError(
        `La API no respondió en ${req.timeoutMs ?? this.config.timeoutMs} ms`,
        { cause: err },
      );
    }
    return new IdentityConnectionError(
      "No se pudo conectar con la API de identidad",
      {
        cause: err,
      },
    );
  }
}
