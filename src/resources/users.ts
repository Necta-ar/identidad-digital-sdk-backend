import type { HttpClient } from "../utils/http.client";
import type { RequestOptions, UserStatus, UserStatusParams } from "../types";

export class Users {
  public constructor(private readonly http: HttpClient) {}

  public status(
    params: UserStatusParams,
    options: RequestOptions = {},
  ): Promise<UserStatus> {
    return this.http.request({
      ...options,
      method: "POST",
      path: "identity/users/status",
      body: params,
      retryable: true,
    });
  }
}
