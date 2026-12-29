# @necta-ar/identidad-digital-sdk-backend

SDK de servidor (Node.js) para consumir el servicio de identidad: sesiones de verificación, estado de usuarios y subida de nivel.

> Solo para servidor. Usa una API key secreta: no lo uses en el navegador.

## Requisitos

- Node.js &gt;= 20.19.0. Recomendamos Node.js 22 o superior: Node.js 20 ya no recibe parches de seguridad.
- Una API key y la URL del servicio de identidad

## Instalación

El paquete se publica en GitHub Packages. Creá un token clásico de GitHub con permiso `read:packages`, exponelo como `GITHUB_TOKEN` y agregá este `.npmrc` al proyecto:

```ini
@necta-ar:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}
```

No commitees el token.

```bash
npm install @necta-ar/identidad-digital-sdk-backend
```

## Uso

```ts
import {
  DocumentType,
  Gender,
  IdentityClient,
  IdentityOperation,
} from "@necta-ar/identidad-digital-sdk-backend";

const identity = new IdentityClient({
  apiKey: process.env.IDENTITY_API_KEY!,
  baseUrl: process.env.IDENTITY_BASE_URL!, // sin /api/v1
});

const { id, verification_url } = await identity.sessions.create({
  operation: IdentityOperation.IDENTIFY,
  document_number: "20123456786",
  document_type: DocumentType.CUIL,
  gender: Gender.MALE,
  redirect_url: "https://mi-app.example/callback",
});

// Redirigí al usuario a verification_url y luego consultá el resultado
const session = await identity.sessions.get(id);
console.log(session.status, session.failure_code);
```

## Métodos

| Método | Descripción |
| --- | --- |
| `sessions.create(params)` | Crea una sesión de verificación. |
| `sessions.get(id)` | Obtiene una sesión. |
| `sessions.events(id)` | Lista los eventos de una sesión. |
| `users.status(params)` | Consulta si un usuario está enrolado e identificado. |
| `levelUp.createLink(params)` | Genera el link para subir de nivel con un proveedor externo. |
| `ping()` | Comprueba que el servidor responda. No valida la API key. |

Todos aceptan un último argumento opcional con `signal` y `timeoutMs`.

## Opciones del cliente

| Opción | Por defecto | Descripción |
| --- | --- | --- |
| `apiKey` | obligatoria | API key secreta. |
| `baseUrl` | obligatoria | URL del servicio, sin la versión de la API. |
| `timeoutMs` | `10000` | Timeout de cada intento. |
| `maxRetries` | `2` | Reintentos ante errores de conexión y respuestas 429, 502, 503 o 504. |
| `apiKeyHeader` | `x-idram-api-key` | Header en el que se envía la API key. |
| `fetch` | `fetch` global | Implementación de `fetch` a usar. |

`sessions.create` y `ping` no se reintentan.

## Errores

Los errores del SDK extienden `IdentityError`.

```ts
import {
  IdentityApiError,
  IdentityTimeoutError,
} from "@necta-ar/identidad-digital-sdk-backend";

try {
  await identity.sessions.get(id);
} catch (error) {
  if (error instanceof IdentityApiError) {
    console.error(error.status, error.message, error.requestId);
  } else if (error instanceof IdentityTimeoutError) {
    console.error("El servicio no respondió a tiempo");
  } else {
    throw error;
  }
}
```

| Error | Causa |
| --- | --- |
| `IdentityValidationError` | 400 |
| `IdentityAuthenticationError` | 401 |
| `IdentityPermissionError` | 403 |
| `IdentityNotFoundError` | 404 |
| `IdentityConflictError` | 409 |
| `IdentityRateLimitError` | 429 |
| `IdentityServerError` | 500, 502, 503, 504 |
| `IdentityConnectionError` | No se pudo conectar |
| `IdentityTimeoutError` | Se agotó el timeout |
