import type { HttpClient } from "../utils/http.client";
import type {
  CreateLevelUpLinkParams,
  LevelUpLink,
  RequestOptions,
} from "../types";

export class LevelUp {
  public constructor(private readonly http: HttpClient) {}

  /**
   * Genera el link para que el usuario suba de nivel validándose con un
   * proveedor externo (ANSES, Mi Argentina, ARCA, ATM, GEI).
   *
   * `redirect_url` tiene que estar entre las URLs de redirección permitidas de
   * la API key; si no, la API responde 403 (`IdentityPermissionError`). Generar
   * el link no crea estado en el backend, así que el request se puede reintentar.
   */
  public createLink(
    params: CreateLevelUpLinkParams,
    options: RequestOptions = {},
  ): Promise<LevelUpLink> {
    return this.http.request({
      ...options,
      method: "POST",
      path: "identity/level-up",
      body: params,
      retryable: true,
    });
  }
}
