import type { HttpClient } from "../utils/http.client";
import type {
  CreateSessionParams,
  CreateSessionResponse,
  IdentitySession,
  IdentitySessionEvent,
  RequestOptions,
} from "../types";

export class Sessions {
  public constructor(private readonly http: HttpClient) {}

  public create(
    params: CreateSessionParams,
    options: RequestOptions = {},
  ): Promise<CreateSessionResponse> {
    return this.http.request({
      ...options,
      method: "POST",
      path: "identity/sessions",
      body: params,
      retryable: false,
    });
  }

  public get(
    id: string,
    options: RequestOptions = {},
  ): Promise<IdentitySession> {
    return this.http.request({
      ...options,
      method: "GET",
      path: `identity/sessions/${encodeURIComponent(id)}`,
      retryable: true,
    });
  }

  public events(
    id: string,
    options: RequestOptions = {},
  ): Promise<IdentitySessionEvent[]> {
    return this.http.request({
      ...options,
      method: "GET",
      path: `identity/sessions/${encodeURIComponent(id)}/events`,
      retryable: true,
    });
  }
}
